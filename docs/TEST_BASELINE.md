# Test baseline (item #32/#1)

Counts measured on `main` at `fa35ade` (2026-12-11):

- Unit tests (vitest): **208 tests in 18 files** — `npm test`
- E2E tests (playwright): **119 tests in 25 files** — `npx playwright test --list`

CI fails if either count drops below baseline. Raise the baseline in the
same PR that adds tests; never lower it without an owner-approved removal.
Reported counts in reviews/docs must be taken from the exact SHA being
reviewed (`--list` output), not copied from older reports.
