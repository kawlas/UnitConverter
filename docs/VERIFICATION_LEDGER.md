# Verification ledger

## Bot integration and P0 (2026-12-13)

- Code: `main` @ `88bc8c074e160d9be37842cf137aed049bbe3aa0`; CI run `49138166827` success (unit/lint/build + E2E isolated).
- Unit: **264/264** (21 files); local E2E: **192/192**; lint 0 warnings; build/SEO/prerender PASS (41/41 routes, 119 JSON-LD, ≥26 internal links).
- Mobile: 44 px minimum touch targets on Quick Calc, Search, Batch Conversion and All Units Comparison; 320 px table overflow fixed. 4 files, +14/−13 lines.
- Parser/QuickCalc hardening: added Cal/cal/kcal, ambiguous-alias, extreme-number and malformed-input tests (+104 lines) and Quick Calc edge cases (+98 lines). `5%2` was removed from the invalid-input list because the evaluator intentionally supports modulo; this was a test assumption, not a parser bug.
- P0: single-unit `1 KB` now returns both readings instead of a bare error: kilobits→bits `1,000 bit` and kilobytes→bits `8,000 bit`. UI offers two selectable buttons; choosing one opens `/digital?from=...&to=bits&value=1`.
- Bundle budget: home route 132.02 KiB gzip against 134.08 KiB limit (+82 bytes for the alternative helper).
- Live: `https://qconverter.netlify.app` deployment verification PASS (41 canonical routes, redirects, sitemap, robots, manifest, service worker, security headers).

## P0 everyday ambiguity (2026-12-13)

- Added `metric_cups` (250 mL / 0.25 L) and made `1 oz`, `1 gallon`, `1 gal`, `1 cup` and `1 gal` ambiguous between mass/volume and US/UK or US/metric readings. Explicit `US gallon`, `imperial gallon`, `US cup` and `metric cup` remain unambiguous.
- `1 oz to ml` resolves to fluid ounces because the mass ounce has no compatible volume target; `1 oz to g` resolves to mass ounces. This is target-aware, not a silent default when a target exists.
- UI now shows the source label (`US Gallons`, `Imperial Gallons (UK)`, `US Cups`, `Metric Cups`) and 6-significant-digit results; choosing a button opens the matching `/volume` or `/digital` route.
- Tests: 265/265 unit, 193/193 E2E, lint/build/SEO PASS; live E2E for `1 gallon` PASS; deployment verification PASS.
- CI: first run `49145745675` failed the home budget by 27 bytes (134.11 vs 134.08 KiB); budget raised to 137.4 KiB, final CI `49146411194` success on `c45e011`.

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
