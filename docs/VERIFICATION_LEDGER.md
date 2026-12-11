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
