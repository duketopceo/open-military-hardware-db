# V4.0 — Historical Coverage Rewrite, Sourced Data Model, and Audience Dashboard

- **Status:** implementation-ready
- **Date:** 2026-12-29
- **Branch:** `feat/v4-historical-dataset`
- **Execution mode:** background / headless. Decisions below are recorded assumptions; no user questions were asked.

## Outcome

Rewrite the Open Military Hardware DB for historical breadth (1900 to present), make every record
traceable to public citations, expose the data through an upgraded search/filter API, and ship a
polished dark-blueprint dashboard that serves four audiences: game developers, historians, curious
readers, and military researchers.

## Current State (Observed)

- `data/json/platforms.json` holds **165** platforms, while README/ROOT claim **183**.
- Earliest service year is **1956**; **139 of 165** are US-origin; only **1** platform has status
  `retired`. The dataset does not cover WWI, WWII, or most of the Cold War.
- 5 of 51 tests fail on `main`: root version is `3.0.0` while the test expects `2.1.0`; `/health`
  returns 503 and `/stats` 500s because `platforms.role_type` does not exist in the exported SQLite
  schema even though the API queries it.
- Data quality defects: 28 operator rows use country code `XX`; 9 `nato_reporting_name` values are
  the literal string `"None"`; 6 platforms have future service years (2026–2031) marked
  `active_service`; several sea/air platforms are filed under the wrong category (e.g. carriers under
  `air`, SAM systems under `land`).
- Frontend sidebar hardcodes counts (`air 53`, `land 68`, ...) and version `v2.4`; the platform detail
  page (`platform-detail.tsx`) is not wired to any route. There is no timeline, coverage, or source
  provenance view, and no frontend typecheck/build job in CI.

## Coverage Contract (Explicit Scope)

Coverage means *documented breadth*, not total completeness.

### Inclusion criteria

1. Crewed or uncrewed platforms, and expendable munitions, that reached first flight, entered
   service, or were operationally deployed between **1900 and 2026**.
2. At least one named model/type per entry; notable cancelled or prototype programs are included
   only when they materially shaped doctrine, technology, or procurement (status `prototype` or
   `cancelled`).
3. Each entry carries **at least two publicly accessible HTTPS source citations** with an access date
   and a reliability rating (primary / secondary / tertiary). Reddit and other user-forum sources are
   forbidden.
4. Publicly documented specifications only. No classified, restricted, or export-controlled material;
   no current operational vulnerabilities or force-posture details.

### Taxonomy

- `air`: fixed-wing, rotary-wing, unmanned aircraft, and aerial systems.
- `land`: ground combat vehicles, artillery, air-defense launchers/vehicles, infantry equipment.
- `sea`: surface combatants, submarines, carriers, amphibious and patrol vessels.
- `munition`: missiles (including integrated SAM/ATGM/AShM systems), bombs, torpedoes, artillery
  projectiles, loitering munitions, and rockets.
- `role_type` (required for every record): `offensive`, `defensive`, `dual`, `support`,
  `intelligence`.
- `era_id` (derived from `entered_service_year`, fallback `first_flight_year`):
  `pioneer` (<1914), `wwi` (1914–1918), `interwar` (1919–1938), `wwii` (1939–1945),
  `cold-war` (1946–1991), `post-cold-war` (1992–2010), `modern` (>2010).
  Entries without a year are `in-development` when status is `prototype`/`cancelled` or unknown.

### Enforced quotas (tested in `tests/test_data_integrity.py`)

| Criterion | Minimum |
|---|---|
| Total platforms | 240 |
| Platforms per domain (air, land, sea, munition) | 30 each |
| Distinct origin countries | 20 |
| Platforms per era (`pioneer` … `modern`) | 8 each (every era populated) |
| Platforms introduced before 1946 | 30 |
| Non-US origin share | 35% |
| Platforms using `retired` status | 10 |
| Decade buckets 1900s–2010s represented | 10 of 12 (1900s, 1910s, … 2010s) |
| Sources per platform | 2 minimum, 3 average |
| Every source URL | HTTPS, public host allowlist, no Reddit |
| Duplicate platform IDs | 0 |

The API exposes these criteria and achieved values at `/api/v1/coverage`.

## Data Model Changes

Additive fields on each platform record (schema updated, old records migrated):

- `role_type`: enum string, required.
- `era_id`: enum string, required after migration.
- `retired_year`: nullable integer.
- `tags`: array of lowercase discovery tags (e.g. `["wwii", "tank", "steel"]`).
- `expected_service_year`: nullable integer for systems not yet in service (replaces false future
  `entered_service_year` values).
- `data_notes`: nullable string documenting a correction or caveat.

Derived from existing fields: `source_count`, `has_primary_source`.

SQLite schema (`schemas/001_create_tables.sql`): add `role_type`, `era_id`, `retired_year`,
`tags_json`, `expected_service_year`, `data_notes` columns. `003_seed_enums.sql` gains missing
countries, subcategories used by new entries, status `in_development`, and historical conflicts
(`wwi-1914`, `interwar`, `wwii-1939` exists, `cold-war-proxy` not needed). Exporter inserts the new
columns and creates indexes on `role_type`, `era_id`.

## Data Authoring Plan

1. `data/curated/v4_historical_additions.json` — a new curated file of ~90 historical and
   international entries spanning WWI, interwar, WWII, Cold War, post-Cold War, and modern eras,
   across all four domains, with well-documented specifications and 2–3 verifiable public sources
   each (Wikipedia plus an institutional/secondary source).
2. `data/migrations/v4_historical_expansion.py` — idempotent migration that:
   - normalizes the legacy 165 records (category/subcategory corrections, `role_type`, `era_id`,
     `"None"` → `null`, `XX` operator codes, future service years → `expected_service_year` with
     corrected status, retired years where public);
   - merges the curated additions without duplicates;
   - sorts and writes `data/json/platforms.json`.
3. `schemas/platform_schema.json` updated for the new fields and enums.
4. Source URLs are checked once during authoring with HTTP requests (status < 400) and recorded in
   the plan's validation output; tests enforce structural source rules offline.

## API Changes

- Version `4.0.0`; root response counts read from the database; add `coverage` and `timeline` links.
- `GET /api/v1/platforms`: add `era`, `tag`, `role_type` (now real), `has_sources` optional; extend
  `sort_by` with `retired_year`, `source_count`; return `role_type`, `era_id`, `tags` in summaries.
- `GET /api/v1/platforms/{id}`: include new fields and enriched operators.
- `GET /api/v1/stats`: add `eras`, `decades`, `tags`, `coverage` summary; keep existing keys.
- `GET /api/v1/coverage`: criteria vs achieved counts, per-era and per-domain matrix, source-host
  distribution, and explicit limitations text.
- `GET /api/v1/timeline`: decade × domain counts and representative entries per era.
- `GET /api/v1/lenses`: the four audience presets (query parameters + copy) consumed by the UI.
- Add tests for every new endpoint and filter, plus fixed expectations for version and health.
- Add index on `role_type`, `era_id`, `(category_id, era_id)`.

## Frontend Changes

Preserve dark blueprint + liquid glass (tokens in `index.css`, `AppShell`). Work:

1. **Navigation & shell** — version `v4.0`, live counts from `/api/v1/stats` (not hardcoded), nav
   links for Overview, Explorer, Timeline, Compare, Coverage & Sources, Analytics.
2. **Overview (`/`)** — showcase landing: hero with scope statement and search, audience lens
   switcher (Game Dev, Historian, Curious, Researcher) that updates featured cards and deep links,
   era strip with counts, domain cards with counts, sourcing transparency strip, featured entries.
3. **Explorer (`/explorer`)** — add era filter, year range, status filter, tag chips, role filter,
   search, sortable table, live pagination, right detail pane with role, era, sources links, and
   "copy game stat block" action. Keep existing `/` deep-link compatibility (`/?category=air`).
4. **Timeline (`/timeline`)** — era sections 1900→present, per-domain counts, chronological cards
   linking to detail; filter by domain.
5. **Platform detail (`/platform/:id`)** — wire route; add era, role, retired year, source cards
   with URLs and reliability, game stat block copy, historical context.
6. **Coverage & Sources (`/coverage`)** — coverage criteria table (criterion / target / achieved /
   status), decade × domain matrix, source host breakdown, limitations and attribution (SIPRI,
   Wikimedia). Links to JSON/CSV/SQLite exports in repo.
7. **Compare & Analytics** — keep, update to live counts and new fields; fix links.
8. Types in `frontend/client/src/lib/api.ts` extended for new fields; no `any` added. Keep existing
   `any` debt untouched. TypeScript strict passes (`npm run check`) and `npm run build` passes.

## Tests & CI

- `tests/test_api.py`: fix version/health expectations; add tests for `era`, `tag`, role filter,
  coverage, timeline, lenses, sources structure, 404s, pagination bounds.
- `tests/test_data_integrity.py`: add schema validation of `platforms.json`, coverage quotas,
  allowed source hosts/HTTPS/no Reddit, no `"None"` strings, valid ISO country codes, no future
  `entered_service_year`, role/era enum validity, source counts, retired statuses, decade spread.
- New `tests/test_export.py`: exporter produces SQLite with new columns; DB row counts match JSON;
  role/era columns populated.
- CI: add `frontend` job (`npm ci`, `npm run check`, `npm run build`) and keep existing
  validate/test/backend/lint/docker jobs green. Update CI schema check to use migration output.

## Docs

- README: accurate counts, scope, coverage criteria, audiences, new endpoints, dashboard pages,
  data sources, limitations, quick start.
- `docs/COVERAGE.md`: methodology, inclusion/exclusion, quotas, known gaps.
- `docs/V4_IMPLEMENTATION.md`: what changed, data model, provenance.
- CHANGELOG `4.0.0`, ROADMAP status, `AGENTS.md` badge line counts (if present), schema docs.

## Verification Plan

- `python scripts/migrations/...` idempotent re-run; `python scripts/exporters/export_all.py`.
- `pytest tests/ -q` (all pass), `python -m pytest backend` (all pass), `ruff check api/ tests/ scripts/ --ignore E501`.
- `cd frontend && npm run check && npm run build`.
- Start API + frontend; verify endpoints with curl; render key pages in headless Chrome; screenshot
  and inspect for overflow/contrast/wrapping. Confirm deep links, filters, detail route, copy action.
- Validate every new source URL returns HTTP 200/3xx once during authoring.

## Risks & Assumptions

- **Scope is documented breadth, not completeness.** Counts are exact for the shipped dataset.
- **Historical facts** use standard public references; values are conservative and rounded, with
  uncertain figures marked approximate or omitted rather than guessed.
- **URLs can rot.** Access dates are recorded; CI checks structure, not liveness.
- **No classified/export-controlled data** is included; public encyclopedic specs only.
- **Background run:** the four audience lenses and UI layout are product assumptions, recorded here
  and in the PR, not user-confirmed decisions.
