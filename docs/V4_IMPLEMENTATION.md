# V4.0 — Historical Archive Rewrite

V4.0 extends the database from a modern US-centric catalog to a cited historical archive spanning 1903 to the present across air, land, sea, and munition domains, and rebuilds the API and frontend around that dataset. This document records what shipped and where the moving parts live.

## What changed

### Data model

- **Eras.** Seven-era taxonomy (`pioneer`, `wwi`, `interwar`, `wwii`, `cold-war`, `post-cold-war`, `modern`) seeded in `schemas/003_seed_enums.sql`, stored on `platforms.era_id`, exposed through `GET /api/v1/eras`.
- **Role types.** `role_types` lookup table (`offensive`, `defensive`, `dual`, `support`, `intelligence`) with human names and descriptions.
- **New platform columns.** `retired_year`, `expected_service_year` (projected service entry), `role_type`, `era_id`, `tags_json`, `data_notes`.
- **Indexes.** Added in `schemas/002_create_indexes.sql` for era, role type, status, service years, category, country, and manufacturer.
- **Curated additions.** `data/curated/v4_historical_additions.py` defines 127 curated platforms (pre-1946 systems plus non-US and modern coverage) with Wikipedia and Wikidata citations. `data/curated/wikidata_cache.json` stores the resolved Wikidata IDs.
- **Migration.** `scripts/migrate_v4_dataset.py` merges the 165 legacy platforms in `data/json/platforms.json` with the 127 curated entries, normalizes statuses, taxonomy, tags, and dates, and rewrites the JSON/CSV/SQLite exports. It is idempotent and supports `--check` for validation only.
- **Export pipeline.** `scripts/exporters/export_all.py` now reloads the V3.0 SIPRI tables after rebuilding the SQLite database, so a data refresh no longer wipes the SIPRI dataset.

### Dataset

| Metric | Value |
|--------|-------|
| Platforms | 292 (165 legacy + 127 curated) |
| Service span | 1903–2031 (2031 projected) |
| Domains | Air 87, Land 97, Sea 54, Munition 54 |
| Eras | 7, each with 5+ platforms |
| Pre-1946 platforms | 61 |
| Origin countries | 18 (US 158, non-US 134) |
| Citations | 906 (min 2 per platform, average 3.10) |
| Tags | 215 distinct, 3.97 average per platform |

See [COVERAGE.md](COVERAGE.md) for the scope contract, matrix, and limits.

### API (v4.0.0)

New endpoints:

| Endpoint | Purpose |
|----------|---------|
| `GET /api/v1/coverage` | Computed coverage contract: totals, era × domain matrix, geography, citation integrity, data quality, scope statement |
| `GET /api/v1/timeline` | Date-sorted service events (`category`, `era`, `role_type` filters), with earliest/latest year and undated count |
| `GET /api/v1/lenses` | Four audience lenses (game developer, historian, curious reader, researcher) with stats, featured platforms, and sample queries |
| `GET /api/v1/facets` | Filter facets with counts: categories, subcategories, countries, statuses, conflicts, eras, role types, tags |
| `GET /api/v1/eras` | Era taxonomy with platform counts |

Extended endpoints:

- `/api/v1/platforms` adds `era`, `tag`, and `has_sources` filters, and sorts on `common_name`, `entered_service_year`, `retired_year`, `expected_service_year`, `units_built`, `category_id`, `country_of_origin`, `manufacturer`, `role_type`, `era_id`, `status_id`. Limit ceiling raised to 500. Responses include `role_type`, `era_id`, service years, `tags`, and `data_notes`.
- `/api/v1/stats` adds `subcategories`, `decades`, `tags`, `role_types`, named `eras`, and `sources_per_platform`.
- `/api/v1/categories` subcategories include `platform_count`.

### Frontend

- **Overview** (`/`) — showcase home: live scope statement, headline stats, domain cards, seven-era strip with domain pips, four audience lens cards with featured records and copyable sample queries, provenance band.
- **Platform Explorer** (`/explorer`) — existing dense table extended with era pills, tag filter support from URL params, real status labels, full-record links, and a right-hand detail panel that reads `source_url`.
- **Timeline** (`/timeline`) — decade histogram, era/domain/decade filters, grouped event cards linking to records. Reads `?era=` from the overview era strip.
- **Coverage** (`/coverage`) — computed scope contract with domain × era matrix, citation integrity, reliability mix, top hosts, data quality, geographic spread, and export formats.
- **Platform record** (`/platform/:id`) — standalone blueprint record page with service window bar, specifications, economics, armaments, operators, combat history, sources, tags, and data notes.
- **Analytics** (`/stats`) — added reference-decade chart, shortened era labels, real SIPRI data.
- **Compare** (`/compare`) — adds era, role, and retirement rows; status chip fix; platform links.

Design direction is unchanged: dark blueprint grid, liquid glass panels, monospace data readouts, amber accent. Route structure moves to `/`, `/explorer`, `/timeline`, `/coverage`, `/platform/:id`, `/stats`, `/compare`.

## Verification

- `python -m pytest tests/ -q` → 94 passed (API, data integrity, and new `tests/test_v4.py` contract suite).
- `npm run check` (tsc) → clean.
- `npm run build` → production bundle built.
- Headless Chromium (Playwright core against the built app with a local API proxy) exercised every route and interaction: overview, explorer era filter, row selection and detail panel, full-record navigation, timeline, coverage matrix, analytics, compare with two platforms, and search. Zero console errors, page errors, or failed requests. Screenshots reviewed for layout issues and fixed (era axis labels, status legends, unit labels).
- Local browser on the maintainer's machine was not available for this run; verification used the Playwright Chromium build already cached on the machine.

## Not shipped / follow-ups

- The dataset is curated, not a complete census. Expanding coverage further is additive work in `data/curated/`.
- Legacy prose descriptions were not rewritten. `data_notes` flags entries where v4 added context.
- Legacy V2.4 software entries (Palantir, Anduril software) are not in the exported JSON and are not part of v4 scope.
- Source URL health should be re-checked with a browser-capable tool; see the URL verification note in [COVERAGE.md](COVERAGE.md).
