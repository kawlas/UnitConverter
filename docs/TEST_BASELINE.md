# Verification ledger (item #40)

Measured on 2026-12-11 at checkout `3036fabc473cddd1756d789af5d748df2630e2ad`
(`kawlas/sprint3-ci-correctness`). The counts below were re-run from this checkout;
the worktree contained this task's local changes.

- Unit tests (Vitest): **208 passed in 18 files** — `npm test`
- E2E tests (Playwright): **119 tests in 25 files** — `npx playwright test --list`

The CI workflow runs for pull requests, pushes to `main`, and `workflow_dispatch`.
Playwright uses one retry in CI and none locally (`retries: process.env.CI ? 1 : 0`).
The conversion correctness evaluation is gated in CI by `npm run eval:conversions`;
its per-case results and source-specific tolerances are recorded in
[`evidence/conversion-correctness.json`](evidence/conversion-correctness.json).

Reproduce the recorded counts from the repository root with the exact commands above.
The CI unit count guard requires at least 208 listed tests; the CI E2E count
guard requires at least 119 listed tests. If tests are removed, review and update
this ledger and guard together. Counts in later reviews must come from the exact
checkout being reviewed, not copied from this record.

Additional local verification on this checkout: `npm run eval:conversions` — 9/9
cases passed; `npm run lint` — passed; `npm run build` — passed; `npm run test:e2e`
— 119/119 passed. These checks were run before committing the task changes.
