# AGENTS.md

## What this is

A [Backstage](https://backstage.io) developer portal built on the new frontend
system. See `backstage.json` for the Backstage version.

- `packages/app`: the frontend
- `packages/backend`: the backend
- `plugins/`: local plugins

## Setup

1. Use the Node version in `.nvmrc` (`nvm use`).
2. Use the Yarn release committed in `.yarn/releases/`. Don't install or upgrade
   Yarn separately.
3. Install dependencies with `yarn install --immutable`.

## Definition of done

CI runs these commands. All of them must pass before the work is done:

```sh
yarn tsc
yarn lint:all
yarn prettier:check
CI=true yarn test:all
CI=true yarn test:e2e
```

Run each command on its own and report its own exit status, not the status of a
command it was piped into. If you can't run one (for example, there is no
Chrome, or ports 3000 and 7007 can't be opened), report the command and the
error. Never report it as passed.

## Shell

The local shell is zsh on macOS. Quote URLs and brackets, there is no GNU
`timeout`, and `sed -i` needs a suffix (`sed -i ''`).

## Frontend

Build with `@backstage/frontend-plugin-api`, not the legacy plugin APIs such as
`@backstage/core-plugin-api`. Scaffold new plugins with `yarn new`.

## Tests

- Unit and component tests: `*.test.tsx` (`*.test.ts` if there is no JSX), next
  to the source.
- Browser tests: the `e2e-tests/` folder of the package under test, such as
  `packages/app/e2e-tests/` or `plugins/<name>/e2e-tests/`.
- Before writing selectors for a browser test, open the real page and read the
  roles and names of its elements.
- When a new test fails on its first run, read each failure message. Check that
  it names the expected cause, not a missing selector. An unchanged failure
  count can hide wrong failures.
- Assert the specific error, not just any error.
- While iterating on browser tests, follow the `run-browser-tests` skill
  (`.agents/skills/run-browser-tests/SKILL.md`).

## Rules

- Every behaviour change comes with a test that fails without it.
- Keep to one change per PR, with no unrelated files.
- Don't edit these unless the issue asks for it:
  - `AGENTS.md` and `CLAUDE.md`
  - `.github/`
  - `.yarnrc.yml`, `.nvmrc` and `.pre-commit-config.yaml`
  - `playwright.config.ts`
  - lint or TypeScript config
  - `package.json` scripts
- Never skip or delete a test to get a passing run.
- Change files with the file tools (edit to change, write to create), not a
  Python, `sed` or `awk` script. If one can't be avoided, its search text must
  occur exactly once.
- Put no secrets in code or config. Reference them as `${ENV_VAR}`.
- When adding or changing a GitHub Action, pin it to a full commit SHA at its
  latest release, checked on GitHub, not from memory.

## When asked to implement an issue

1. Read the issue with `gh issue view N`, including its criteria.
2. Work to the end without waiting for a reply.
3. Check each criterion.
4. Run each command in "Definition of done" and note the result of each one.
5. Open a pull request that closes the issue (`Closes #N`). The branch name
   contains the issue number. Fill in `.github/pull_request_template.md` for the
   description, including the result of each command from step 4.
   Write it with the file-writing tool, not `cat`, `echo` or a heredoc, and pass
   it with `--body-file`. Run `git commit`, `git push` and `gh pr create` one at
   a time, never piped. Run `gh pr create` only if the file exists, is not empty
   and is not in the same call as, or right after, an unchecked command.
6. End the run. Don't wait for the pull request's checks. The required checks
   decide whether the pull request can merge.

Never report a criterion as done unless you checked it. If you cannot check
one, report it as "could not check" and give the reason. If only CI can check
it, report it as "could not check: left to CI".

List every choice the issue did not specify, such as a version, a name or a
tool, under "Not checked or unclear" in the pull request description.

## When asked to address the comments and failing checks on a pull request

1. Read all the comments and reviews: `gh pr view N --comments` for the
   conversation, `gh pr view N --json reviews` for the reviews and
   `gh api repos/{owner}/{repo}/pulls/N/comments` for the inline comments. See
   which checks failed with `gh pr checks N` and read the log of a failed run
   with `gh run view --log-failed`. Look up the exact option in `gh ... --help`,
   don't assume.
2. Make only the changes the comments ask for and those needed to make the
   failed checks pass.
3. Run each command in "Definition of done".
4. Push to the same branch.
5. Post one comment on the pull request saying what changed for each comment and
   for each failed check. Update the description so its checks section matches
   the latest run.
   Write it with the file-writing tool; run `gh pr edit` with `--body-file`
   only if the file exists, is not empty and follows no unchecked command.

If a comment is unclear or conflicts with the issue, don't guess: reply on the
pull request saying what is unclear and change nothing for that comment.

## When stuck

Don't guess. If an issue is unclear, open no pull request, comment on the issue
saying what is unclear, and end the run. For anything else that is unclear,
stop and end the run, then say what is unclear in your final answer, or in the
PR description if there is a PR. Wait for a reply mid-task only if the task asks
for a checkpoint, such as a plan to approve. If the task prompt conflicts with
these instructions, say so.
