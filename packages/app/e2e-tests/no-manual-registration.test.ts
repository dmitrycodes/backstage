import { test, expect, APIRequestContext, Page } from '@playwright/test';

const BACKEND = 'http://localhost:7007';
const NIL_ID = '00000000-0000-0000-0000-000000000000';
const LOCATION = {
  type: 'url',
  target:
    'https://github.com/backstage/backstage/blob/master/catalog-info.yaml',
};

async function guestAuth(request: APIRequestContext) {
  const res = await request.get(`${BACKEND}/api/auth/guest/refresh`);
  expect(res.ok()).toBe(true);
  const body = await res.json();
  return { Authorization: `Bearer ${body.backstageIdentity.token}` };
}

async function mcp(
  request: APIRequestContext,
  id: number,
  method: string,
  params?: unknown,
) {
  const res = await request.post(`${BACKEND}/api/mcp-actions/v1`, {
    headers: {
      ...(await guestAuth(request)),
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    data: { jsonrpc: '2.0', id, method, params },
  });
  const text = await res.text();
  const data = text
    .split('\n')
    .filter(line => line.startsWith('data: '))
    .map(line => line.slice('data: '.length))[0];
  return JSON.parse(data ?? text);
}

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole('button', { name: 'Enter' }).click();
}

test.describe('catalog is read-only', () => {
  test('AC1: creating a location is refused', async ({ request }) => {
    const res = await request.post(`${BACKEND}/api/catalog/locations`, {
      headers: await guestAuth(request),
      data: LOCATION,
    });
    expect(res.status()).toBe(403);
    expect(await res.text()).toMatch(/read-?only/i);
  });

  test('AC2: updating a location is refused', async ({ request }) => {
    const res = await request.put(
      `${BACKEND}/api/catalog/locations/${NIL_ID}`,
      { headers: await guestAuth(request), data: LOCATION },
    );
    expect(res.status()).toBe(403);
  });

  test('AC3: unregistering a location is refused', async ({ request }) => {
    const res = await request.delete(
      `${BACKEND}/api/catalog/locations/${NIL_ID}`,
      { headers: await guestAuth(request) },
    );
    expect(res.status()).toBe(403);
  });
});

test.describe('declared entities', () => {
  test('AC4: the repository component is in the catalog', async ({
    request,
  }) => {
    const headers = await guestAuth(request);
    const url = `${BACKEND}/api/catalog/entities/by-name/component/default/backstage`;
    await expect
      .poll(async () => (await request.get(url, { headers })).status())
      .toBe(200);
    const entity = await (await request.get(url, { headers })).json();
    expect(entity.spec.owner).toBe('guests');
    expect(entity.relations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'ownedBy',
          targetRef: 'group:default/guests',
        }),
      ]),
    );
  });

  for (const ref of [
    'component/default/example-website',
    'api/default/example-grpc-api',
    'system/default/examples',
    'group/default/guests',
    'user/default/guest',
    'template/default/example-nodejs-template',
  ]) {
    test(`AC5: example ${ref} is still there`, async ({ request }) => {
      const headers = await guestAuth(request);
      await expect
        .poll(async () =>
          (
            await request.get(
              `${BACKEND}/api/catalog/entities/by-name/${ref}`,
              { headers },
            )
          ).status(),
        )
        .toBe(200);
    });
  }
});

test.describe('registration UI is gone', () => {
  test('AC7: /catalog-import shows the not-found page', async ({ page }) => {
    await signIn(page, '/catalog-import');
    await expect(page.getByText(/page not found/i)).toBeVisible();
  });

  test('AC8: no "Register Existing Component" entry points', async ({
    page,
  }) => {
    await signIn(page, '/create');
    // Wait for the templates so the register button would have rendered.
    await expect(page.getByText('Example Node.js Template')).toBeVisible();
    await expect(page.getByText(/register existing component/i)).toHaveCount(0);
    await expect(
      page
        .getByRole('navigation', { name: 'sidebar nav' })
        .getByText(/register existing component/i),
    ).toHaveCount(0);
  });

  test('AC9: no "Unregister entity" menu item', async ({ page, request }) => {
    const headers = await guestAuth(request);
    await expect
      .poll(async () =>
        (
          await request.get(
            `${BACKEND}/api/catalog/entities/by-name/component/default/backstage`,
            { headers },
          )
        ).status(),
      )
      .toBe(200);

    await signIn(page, '/catalog/default/component/backstage');
    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(
      page.getByRole('menuitem', { name: /inspect entity/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('menuitem', { name: /copy entity url/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('menuitem', { name: /unregister entity/i }),
    ).toHaveCount(0);
  });
});

test.describe('MCP actions', () => {
  test('AC10: write actions are not offered, read actions are', async ({
    request,
  }) => {
    const res = await mcp(request, 1, 'tools/list');
    const names: string[] = res.result.tools.map(
      (t: { name: string }) => t.name,
    );
    expect(names).toContain('catalog.query-catalog-entities');
    expect(names).not.toContain('catalog.register-entity');
    expect(names).not.toContain('catalog.unregister-entity');
  });

  test('AC11: write actions cannot be called by name', async ({ request }) => {
    const res = await mcp(request, 2, 'tools/call', {
      name: 'catalog.register-entity',
      arguments: { locationUrl: LOCATION.target },
    });
    expect(res.result.isError).toBe(true);
    const text = (res.result.content as { text: string }[])
      .map(part => part.text)
      .join('\n');
    expect(text).toContain(
      'NotFoundError: Action "catalog.register-entity" not found',
    );
  });
});

test.describe('network exposure', () => {
  test('AC12: the backend does not answer on IPv6 loopback', async ({
    request,
  }) => {
    await expect(
      request.get('http://[::1]:7007/api/auth/guest/refresh'),
    ).rejects.toThrow(/ECONNREFUSED|ECONNRESET|connect|refused/i);
  });
});
