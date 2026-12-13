# Sprint 45 — GSC readiness packet and 0–N decision

**Status:** `BLOCKED` — no Search Console property access, no 90-day export.
**Approved page count:** **0** (N = 0 until a GSC baseline exists).
**Scope:** measurement and decision preparation only. No page created, no source or config changed, no merge, no deploy.

**Reviewed:** repository read-only review 2026-12-11; packet updated 2026-12-12.
**Canonical artifact:** this file. Owner-facing request is section 2.

## 1. Source inventory (what the repository can and cannot prove)

| Source | Finding |
| --- | --- |
| GSC/Search Console exports | None. No CSV, TSV, XLSX, no GSC-named file, no importer script |
| `public/sitemap.xml` | 41 canonical URLs |
| `public/robots.txt` | Allows crawling, declares `https://qconverter.netlify.app/sitemap.xml` |
| `src/lib/canonical-routes.ts` | Route registry (home, calculator, 17 tool routes, pair routes) |
| `src/lib/pair-pages.ts` | 22 curated pair-page definitions |
| `scripts/generate-sitemap.mjs`, `scripts/check-sitemap-routes.mjs` | Sitemap generated from the route registry and checked against built routes |
| `src/lib/analytics.ts` | GA4 `G-DW273J3JPK`; gtag.js is injected **only after** analytics consent |
| `docs/DEMAND_EVIDENCE_SPRINT_2026-08-29.md` | Autocomplete/SERP observations only — explicitly not Search Console evidence |
| `docs/CURRENT_STATUS_2026-08-29.md` | Records the open need for a Search Console baseline |
| `docs/PRODUCT_GROWTH_BRIEF.md` | 28–56-day GSC review gate, 8–12-week per-cluster gate |

Sitemap breakdown: `1 home + 1 calculator + 17 tool routes + 22 pair routes = 41`.
Route depth check: 19 entries at depth 1, 22 at depth 2; no `noindex` or alias routes in the sitemap.

Consequence: route completeness is verifiable from the repository. Organic demand, impressions, CTR, average position, country/device splits and cannibalization are **not** derivable from repository evidence.

## 2. Exact Search Console request (owner action)

### 2.1 Property

- Create a **URL-prefix** property: `https://qconverter.netlify.app/` (with trailing slash; it covers all subpaths).
- Do **not** create a Domain property: `qconverter.netlify.app` is a Netlify-owned subdomain, and Domain properties require DNS control that we do not have.
- Confirm the long-term host before creating the property. If a custom domain is planned, GSC data does not transfer between properties; in that case the baseline should start on the final host instead. This is an owner decision, not an SEO assumption.

### 2.2 Verification method

| Method | Usable now? | Note |
| --- | --- | --- |
| HTML file upload (`public/google<hash>.html`) | **Yes — recommended** | File must be deployed and return 200 at `https://qconverter.netlify.app/google<hash>.html`. Requires a production deploy, which needs explicit owner consent |
| HTML meta tag in `index.html` `<head>` | Yes — fallback | Also needs a deploy; the prerender pipeline copies the head into each route |
| DNS TXT record | **No** | No DNS control over `netlify.app`. Only possible after a custom domain exists |
| Google Analytics | Not reliable here | `src/lib/analytics.ts` injects gtag.js only after consent is granted, so an unconsented verification visit would see no tag. Do not depend on it |
| Google Tag Manager | No | No GTM container in the repository |

Verification is therefore a two-part owner action: provide/approve the Google verification artifact, then approve one production deploy carrying it.

### 2.3 Sitemap submission

- In **Indexing → Sitemaps**, submit `https://qconverter.netlify.app/sitemap.xml`.
- Record: submission date, reported status (`Success` / `Couldn't fetch`), discovered URL count, any per-sitemap errors.
- Do not submit individual pair-page URLs separately; the single canonical sitemap is the source of truth.
- The sitemap currently declares no `<lastmod>`. That is acceptable and does not block submission.

### 2.4 90-day exports (the actual blocking input)

Report: **Performance → Search results**, search type **Web**, date range **last 90 full days** (state the exact `from`/`to` dates, ending yesterday).

Required files (CSV preferred; Google Sheets link acceptable if shared read-only):

1. **Queries** tab, exported with these columns: `Top queries`, `Clicks`, `Impressions`, `CTR`, `Position`.
2. **Pages** tab, same date range and property: `Top pages`, `Clicks`, `Impressions`, `CTR`, `Position`.
3. **Optional but needed for the country/device analysis:** `Countries` and `Devices` tabs, same range.
4. **Indexing context:** Indexing → Pages report export, plus the sitemap status from 2.3.

Export mechanics to watch:

- The UI export is capped at 1,000 rows. If the Queries report hits the cap, export twice: top 1,000 sorted by **Clicks**, then top 1,000 sorted by **Impressions**, and name the files accordingly. Rows beyond that are not required for the gate in section 3.
- Keep every file unfiltered except for search type Web. Do not pre-filter to branded or non-branded queries; brand separation happens during analysis.
- Do not substitute site logs, GA4 data, autocomplete observations, rank trackers or keyword-volume estimates for these exports.

### 2.5 Where to put the files and what to declare

- Target folder: `docs/evidence/gsc/` (create on delivery). Files stay **untracked** unless the owner explicitly approves committing query data to the repository — queries can contain personal or sensitive phrasing.
- With the exports, state in one short message:
  1. property used (`https://qconverter.netlify.app/`) and verification date;
  2. exact export date range (from/to);
  3. search type and whether any filter was applied;
  4. whether the baseline covers all pages/countries or a selection;
  5. sitemap submission date and status.

### 2.6 Owner checklist

- [ ] Decide the long-term host (Netlify subdomain vs custom domain) — gates the property choice.
- [ ] Provide or approve the HTML verification file (or meta tag).
- [ ] Approve one production deploy that publishes the verification artifact.
- [ ] Submit `https://qconverter.netlify.app/sitemap.xml`.
- [ ] Export Queries + Pages (required) and Countries + Devices (optional), 90 days.
- [ ] Export the Pages indexing report.
- [ ] Deliver files to `docs/evidence/gsc/` with the declaration in 2.5.
- [ ] Give explicit consent before any page is created or deployed.

## 3. The 0–N decision

### 3.1 Rule

`N = 0` unless a GSC baseline validates a cluster. With no export present, **0 pages are approved**, and no numeric N is inferred from sitemap size, autocomplete noise or the existing 22 pair pages.

### 3.2 Criteria a candidate cluster must meet (all of them)

1. **Demand:** at least 100 impressions over the 90-day window for the query family, or at least 10 clicks. Below that, the signal is noise.
2. **Position band:** the query's average position is between 5 and 20, i.e. it is visible and improvable. Positions 1–3 need no new page; positions worse than 20 lack traction.
3. **Mismatch evidence:** the landing page in the Pages export is a broad category page or an unrelated pair page whose title/H1/formula does not answer the query intent — verified by opening the page, not inferred.
4. **No cannibalization:** no existing URL already targets the intent. If two URLs alternate for one query, fix intent/canonical/title on the existing pair, do not add a third page.
5. **Catalog support:** both units exist in the typed catalog with a sourced factor; no new factor, no currency, no medical claim.
6. **Quality gate:** unique title, description, intro, formula, at least five computed examples, canonical URL, internal links, and real 404 boundary outside the route set.
7. **Measurement gate:** pre/post 28–56-day comparison of impressions, CTR at comparable position, and conversion completion; rollback if no movement at 56 days.

### 3.3 Rejected or deferred clusters, with reasons

| Cluster | Status | Reason |
| --- | --- | --- |
| Non-English intents (`hektar na m2`, `cm in zoll`, `kg en livres`, `mpg in l/100km` in DE/PL/FR) | **Rejected** | The UI and all copy are English; `pl-PL`/`de-DE`/`fr-FR` only format numbers. Such pages would be language-mismatched and would fail the intent gate. Requires a localization decision (architecture, copy, hreflang), not an SEO page sprint |
| Currency conversion | **Rejected** | Needs live rates and a backend; the guardrails forbid incidental architecture, and stale rates break the accuracy promise |
| Auto-generated combinatorial pair pages (every catalog pair) | **Rejected** | Thin, duplicated content; fails the uniqueness gate and risks diluting the 22 curated pages |
| Additional unit categories with no GSC evidence | **Rejected** | No demand evidence; adds surface area without a measurement reason |
| Health/BMI variants (body fat, ideal weight, etc.) | **Deferred** | YMYL-adjacent claims need sources and conservative wording; no demand evidence yet |
| Content upgrades to the existing 22 pair pages (tables, variants, examples) | **Deferred, not new pages** | Valid work, but prioritization needs CTR/position data per page; blocked by the same export |
| Monetization/ad landing pages | **Out of scope** | Ad slots are layout-stable placeholders only; requires publisher approval, consent configuration and performance review |
| Indexable `/convert/:categoryId` aliases or extra canonical aliases | **Rejected** | The alias is intentionally non-canonical; making it indexable would create duplicate URLs |
| Localized number-format pages (same English content, different locale) | **Rejected** | Duplicate content with no user-visible language difference |

### 3.4 Limit N

- **N = 3 new pages per 28-day review cycle**, hard cap **6 per quarter**.
- At most **1 page per intent family** per cycle, so each page's effect stays attributable.
- New pages come only from a cluster validated after the exports land; each new page links to its category and to at most three related pairs.
- Any cycle that produces no impression movement at 56 days stops further expansion until the cause is understood.

### 3.5 Cannibalization and mismatch posture

- Not measurable without both Queries and Pages exports joined by landing page.
- No query is currently known to land on the wrong page. That is a statement about missing evidence, not a clean bill of health.
- Country clusters: not measurable without the Countries dimension.

## 4. Data gaps

| Gap | Blocks | Owner or system |
| --- | --- | --- |
| GSC property + verification | Everything downstream | Owner (verification artifact + deploy consent) |
| Sitemap submission status | Indexing coverage read | Owner |
| 90-day Queries export | Demand ranking, 0–N gate | Owner |
| 90-day Pages export | Mismatch and cannibalization analysis | Owner |
| Countries/Devices exports | Market and device split | Owner (optional) |
| Page indexing report | Index/canonical health | Owner |
| Decision on final host | Property choice, baseline continuity | Owner |

## 5. Blockers

- **BLOCKED-1 — GSC ownership.** No property is verified and no verification artifact exists in the repository (branch `kawlas/gsc-verification-tag` contains no verification change relative to `main`). DNS verification is impossible on `netlify.app`. Unblocks with the artifact plus one consented deploy.
- **BLOCKED-2 — No baseline data.** Without the 90-day Queries and Pages exports, the 0–N gate cannot be evaluated; the approved count stays 0.
- **BLOCKED-3 — No creation consent.** Page creation, code changes, merge and deploy require explicit owner approval; this packet authorizes none of them.
- **WATCH — Host decision.** Verifying `qconverter.netlify.app` now and moving to a custom domain later discards the baseline. Decide before verification.

## 6. Measurement gates once data exists

1. Reconcile property, date range, search type, host variants and any filters.
2. Baseline clicks, impressions, CTR and average position by query and by page.
3. Split by country and device where exports permit.
4. Join query → landing page; classify each family as *served well*, *mismatched*, *cannibalized* or *no coverage*.
5. Exclude branded and irrelevant queries from the non-brand view.
6. Rank candidates by impressions together with the CTR gap at comparable position — never by autocomplete mention or page count.
7. Apply the section 3.2 criteria, then cap the cycle at N.
8. Set the pre/post 28–56-day gate and the 8–12-week cluster gate before publishing.

No page creation, code change, merge or deploy is approved by this packet. The only immediate dependency is the owner-provided Search Console access and exports.
