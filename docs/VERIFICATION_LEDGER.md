# Verification ledger

## Canonical main verification

- Repository: `kawlas/UnitConverter`
- Main SHA: `d8462dd8f5a0e83c70450a881b860f2600247873`
- Verification date: 2026-12-11
- Working branch: `kawlas/infrastructure-verification-ledger`

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm run test` | PASS — 18 files, 208 tests |
| Local E2E | `npm run test:e2e` | PASS — 119 tests |
| Infrastructure gate | `npm run test:infrastructure` | PASS |
| Lint | `npm run lint` | PASS |
| Build | `npm run build` | PASS |
| Diff check | `git diff --check` | PASS |

## Infrastructure correction

The tracked `.netlify/netlify.toml` now uses `publish = "dist"` instead of the
machine-specific `/Users/oldspice/Documents/PROJEKTY/UNI CONVERTER/UnitConverter/dist`
value. The build command remains `npm run build`.

## E2E port isolation (2026-12-13)

Root cause: `npm run test:e2e` hard-coded `127.0.0.1:4173`. A leftover dev server
on that port made Playwright fail with “port already used”, and reusing a stale
server could hide regressions.

Fix: `scripts/run-e2e.mjs` picks a free loopback port, exports `BASE_URL`/`PORT`,
and Playwright serves the production build there. The remaining hardcoded
`4173` assertions in `smart-query` and `pwa` now derive their origin from
`BASE_URL`. The config starts the web server only for local targets and uses the
configured port for external live runs.

Verification:

- Full E2E **191/191** with a deliberate stale server occupying 4173.
- Full E2E **191/191** on a clean ephemeral port.
- Unit **225/225**, lint **0 warnings**, build PASS.
