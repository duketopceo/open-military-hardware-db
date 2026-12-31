# Open Military Hardware Database

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![SQLite](https://img.shields.io/badge/database-SQLite-green.svg)](https://sqlite.org/)
[![FastAPI](https://img.shields.io/badge/api-FastAPI-009688.svg)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/frontend-React_19-61DAFB.svg)](https://react.dev/)
[![Platforms](https://img.shields.io/badge/platforms-292-orange.svg)](#dataset-coverage)
[![Citations](https://img.shields.io/badge/citations-906-blue.svg)](#dataset-coverage)
[![Version](https://img.shields.io/badge/version-4.0-brightgreen.svg)](CHANGELOG.md)

An open-source relational archive of military hardware — 292 cited platforms spanning air, land, sea, and munition domains from 1903 to the present, organized across seven historical eras. Ships with a FastAPI REST API, a React showcase frontend, and structured data in JSON/CSV/SQLite formats.

Built for game developers, historians, curious readers, and researchers. Every platform carries at least two public sources.

**Documented scope:** 292 curated platforms entering service between 1903 and the present, spanning air, land, sea, and munition domains across seven historical eras. This is a curated representative dataset, not a complete census of all military hardware. See [docs/COVERAGE.md](docs/COVERAGE.md).

**[Live → omhdb.luke-the-duke.com](https://omhdb.luke-the-duke.com)**

---

## What's In the Box

- **292 platforms** across 4 hardware domains (air 87, land 97, sea 54, munition 54) from 1903 to 2031 (projected)
- **906 source citations** — every platform has at least 2 public https sources; 157 have 3 or more
- **Seven-era taxonomy** — Pioneer, First World War, Interwar, Second World War, Cold War, Post-Cold War, Modern
- **Role + status** — offensive, dual, support, defensive, intelligence; seven status values including projected entries
- **SIPRI database** — 8,173 expenditure records (166 countries, 1949–2024), 271 arms companies, 2,219 revenue records, 3,006 US arms transfers — 4 dedicated API endpoints and analytics charts
- **REST API** with era, tag, role, country, status, conflict, and source filters; timeline, coverage, facets, lenses, compare, manufacturer, and SIPRI endpoints
- **Showcase UI** — dark blueprint + liquid glass. Pages: Overview, Explorer, Timeline, Coverage, Platform record, Analytics, Compare
- **Headless API contract** — `/api/v1/coverage` returns the computed scope contract, era × domain matrix, citation integrity, and data quality
- **Structured exports** — JSON, CSV, SQLite, SQL dump
- **Data pipeline** — `scripts/migrate_v4_dataset.py` merges legacy data with `data/curated/v4_historical_additions.py`; `scripts/exporters/export_all.py` rebuilds every export and reloads SIPRI
- **`backend/` (V2 service)** — FastAPI with SQLAlchemy, optional GraphQL, Postgres + Redis via Docker, JWT for admin writes — see **[backend/README.md](backend/README.md)**

---

## Screenshots

The frontend is a dark blueprint showcase with liquid-glass panels and monospace data readouts:

- **Overview (`/`)** — scope statement, headline stats, domain cards, era strip, four audience lenses with featured records and sample queries
- **Explorer (`/explorer`)** — dense sortable table with era pills, tag filter, and a detail panel that links to the full record
- **Timeline (`/timeline`)** — 287 dated service events from 1903 to 2031, with era, domain, and decade filters
- **Coverage (`/coverage`)** — computed scope contract, domain × era matrix, citation integrity, data quality, geographic spread
- **Platform record (`/platform/:id`)** — standalone blueprint page with service window, specifications, economics, armaments, operators, combat history, sources
- **Analytics (`/stats`)** — KPI cards, domain distribution, role classification, era and reference-decade charts, SIPRI charts
- **Compare (`/compare`)** — side-by-side spec comparison for up to 10 platforms

---

## Quick Start

```bash
# Clone
git clone https://github.com/duketopceo/open-military-hardware-db.git
cd open-military-hardware-db

# Start the API (root SQLite-backed service)
pip install -r requirements.txt
# Build SQLite/CSV from JSON (creates data/sql/military_hardware.db — not in git)
python scripts/exporters/export_all.py
uvicorn api.main:app --host 0.0.0.0 --port 8000

# Start the frontend
cd frontend
npm install
npm run dev
# → http://localhost:5000
```

### Direct database access

```bash
# SQLite
sqlite3 data/sql/military_hardware.db "SELECT common_name, category_id, role_type FROM platforms LIMIT 10;"

# JSON
python3 -c "import json; data=json.load(open('data/json/platforms.json', encoding='utf-8')); print(f'{len(data)} platforms loaded')"
```

For the **Docker / Postgres `backend/`** service, see **[backend/README.md](backend/README.md)** and **[docker/README.md](docker/README.md)**.

---

## REST API (v4.0)

Interactive docs at `http://localhost:8000/docs` (Swagger UI).

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/platforms` | List & filter platforms (era, tag, role, country, status, conflict, source filters; pagination, sorting) |
| `GET` | `/api/v1/platforms/{id}` | Full platform detail with specs, economics, armaments, operators, conflicts, sources |
| `GET` | `/api/v1/coverage` | Computed coverage contract: totals, era × domain matrix, geography, citation integrity, data quality, scope statement |
| `GET` | `/api/v1/timeline` | Date-sorted service events from 1903 to present/projected (filters: `era`, `category`, `role_type`) |
| `GET` | `/api/v1/lenses` | Four audience lenses (game developer, historian, curious reader, researcher) with featured records |
| `GET` | `/api/v1/facets` | Filter facets with counts: categories, subcategories, countries, statuses, conflicts, eras, role types, tags |
| `GET` | `/api/v1/eras` | Seven-era taxonomy with platform counts |
| `GET` | `/api/v1/stats` | Database statistics with category, status, role type, era, decade, tag, and source breakdowns |
| `GET` | `/api/v1/categories` | All categories with subcategories and counts |
| `GET` | `/api/v1/conflicts` | All tracked conflicts with platform counts |
| `GET` | `/api/v1/compare?ids=a,b,c` | Side-by-side comparison (max 10) |
| `GET` | `/api/v1/manufacturers` | All manufacturers with platform counts and categories |
| `GET` | `/api/v1/sipri/expenditure` | Military spending by country/year, filterable |
| `GET` | `/api/v1/sipri/companies` | Arms companies list with revenue data |
| `GET` | `/api/v1/sipri/transfers` | US arms transfers, filterable |
| `GET` | `/api/v1/sipri/stats` | SIPRI dataset statistics and KPIs |
| `GET` | `/health` | Health check |

### Query Parameters for `/api/v1/platforms`

| Parameter | Type | Description |
|-----------|------|-------------|
| `category` | string | Filter by domain: `air`, `land`, `sea`, `munition` |
| `subcategory` | string | Filter by subcategory: `fighter`, `tank`, `destroyer`, `sam`, etc. |
| `role_type` | string | Filter by role: `offensive`, `defensive`, `dual`, `support`, `intelligence` |
| `era` | string | Filter by era: `pioneer`, `wwi`, `interwar`, `wwii`, `cold-war`, `post-cold-war`, `modern` |
| `tag` | string | Filter by tag, e.g. `stealth`, `cold-war`, `mbt` |
| `has_sources` | bool | Only platforms with (or without) at least one citation |
| `country` | string | Filter by ISO country code: `US`, `SU`, `GB`, `DE`, `RU`, `JP`, etc. |
| `status` | string | Filter by status: `active_service`, `retired`, `in_production`, `limited_service`, `in_development`, `cancelled`, `prototype` |
| `manufacturer` | string | Partial match on manufacturer name |
| `min_cost` / `max_cost` | float | Unit cost range (USD) |
| `min_year` / `max_year` | int | Service entry year range |
| `search` | string | Full-text search across name, designation, description |
| `conflict` | string | Filter to platforms used in a specific conflict |
| `sort_by` | string | `common_name` (default), `entered_service_year`, `retired_year`, `expected_service_year`, `units_built`, `category_id`, `country_of_origin`, `manufacturer`, `role_type`, `era_id`, `status_id` |
| `sort_order` | string | `asc` or `desc` |
| `limit` | int | Results per page, 1–500 (default: 50) |
| `offset` | int | Pagination offset |

### Example API Calls

```bash
# Pre-1946 platforms
curl "http://localhost:8000/api/v1/platforms?era=wwii"

# Cold War stealth aircraft
curl "http://localhost:8000/api/v1/platforms?era=cold-war&category=air&tag=stealth"

# Published scope contract and era × domain matrix
curl "http://localhost:8000/api/v1/coverage"

# Timeline of Second World War entries
curl "http://localhost:8000/api/v1/timeline?era=wwii"

# Compare M1A1 and M1A2 Abrams
curl "http://localhost:8000/api/v1/compare?ids=m1a1-abrams-main-battle-tank,m1a2-system-enhancement-package-main-battle-tank"

# All manufacturers with counts
curl "http://localhost:8000/api/v1/manufacturers"
```

---

## Dataset Coverage

**V4.0 — 292 Platforms + SIPRI Database**

Scope: 292 curated platforms entering service between 1903 and the present, spanning air, land, sea, and munition domains across seven historical eras. This is a curated representative dataset, not a complete census of all military hardware. Full scope contract and limits: **[docs/COVERAGE.md](docs/COVERAGE.md)**.

| Domain | Count | Eras present |
|--------|-------|--------------|
| Air | 87 | 7 of 7 |
| Land | 97 | 7 of 7 |
| Sea | 54 | 7 of 7 |
| Munition | 54 | 5 of 7 (no pre-1919 entries) |

**Platforms by era:**

| Era | Years | Platforms |
|-----|-------|-----------|
| Pioneer Era | 1900–1913 | 10 |
| First World War | 1914–1918 | 9 |
| Interwar Period | 1919–1938 | 13 |
| Second World War | 1939–1945 | 29 |
| Cold War | 1946–1991 | 93 |
| Post-Cold War | 1992–2010 | 73 |
| Modern Era | 2011–present | 65 |

Platforms dated 1945 or earlier: 61. Origin countries: 18 (United States 158, non-US 134 — 45.9%).

**Role classification:**

| Role | Count | Description |
|------|-------|-------------|
| Offensive | 165 | Primary strike/attack platforms |
| Dual | 62 | Multi-role offensive + defensive capability |
| Support | 30 | Logistics, transport, C2, ISR support |
| Defensive | 26 | Air defense, counter-UAS, missile defense |
| Intelligence | 9 | ISR, surveillance, reconnaissance |

**Status distribution:** active service 149, retired 76, in production 39, limited service 16, in development 7, cancelled 3, prototype 2.

**Sources:**

| Metric | Value |
|--------|-------|
| Citations | 906 |
| Distinct URLs | 886 |
| Platforms with citations | 292 / 292 |
| Minimum per platform | 2 |
| Average per platform | 3.10 |
| Platforms with 3+ citations | 157 |
| Distinct source hosts | 105 |
| Reliability mix | secondary 779, tertiary 127 |

**SIPRI integrated data:**

| Dataset | Records | Coverage |
|---------|---------|----------|
| Military Expenditure | 8,173 | 166 countries, 1949–2024 |
| Arms Companies | 271 | SIPRI Top 100, 2002–2024 |
| Company Revenue | 2,219 | Annual arms revenue records |
| US Arms Transfers | 3,006 | 2000–2025 |

**Record completeness:**

- Specifications: 292 platforms
- Economics: 280 platforms (148 with unit cost)
- Armaments: 448 entries
- Operators: 631 entries
- Combat history: 401 conflict links
- Media references: 165
- Tags: 292 platforms (215 distinct tags, 3.97 average)

---

## Data Fields

Each platform entry includes:

| Field Group | Key Fields |
|-------------|-----------|
| **Identity** | platform_id, common_name, official_designation, NATO reporting name |
| **Classification** | category (air/land/sea/munition), subcategory, role_type (offensive/defensive/dual/support/intelligence), era_id, tags |
| **Origin** | manufacturer, country_of_origin (ISO 3166-1), development/service/production years |
| **Specifications** | length, width, height, weight, speed, range, ceiling, crew, powerplant, radar, armor |
| **Economics** | unit_cost_usd, unit_cost_adjusted_2024, program_cost, maintenance_cost_per_hour |
| **Operational** | operators (countries + quantities), conflicts (with roles and losses), status |
| **Media** | image URLs with attribution and licensing |
| **Sources** | Cited URLs with access dates and reliability ratings |

---

## Database Schema

```
┌─────────────┐     ┌──────────────┐     ┌───────────┐
│  platforms   │────▶│specifications│     │ categories│
│             │────▶│  economics   │     │subcategories│
│  (core)     │     └──────────────┘     │ statuses  │
│             │                          │ countries │
│             │     ┌──────────────┐     └───────────┘
│             │────▶│  armaments   │
│             │────▶│  operators   │
│             │────▶│platform_conflicts│──▶│conflicts│
│             │────▶│    media     │
│             │────▶│   sources    │
│             │────▶│  changelog   │
└─────────────┘     └──────────────┘
```

**11 core tables** + **4 SIPRI tables** (`country_military_expenditure`, `arms_companies`, `company_revenue_history`, `arms_transfers`) with full referential integrity. See `schemas/` for complete DDL.

---

## Project Structure

```
open-military-hardware-db/
├── api/
│   ├── main.py                    # FastAPI app (v4.0) with REST endpoints
│   ├── database.py                # SQLite query layer (era, role, tag, coverage, timeline, facets)
│   └── models.py                  # Pydantic response models
├── frontend/
│   ├── client/
│   │   └── src/
│   │       ├── components/
│   │       │   ├── AppShell.tsx       # 3-pane intelligence console layout
│   │       │   └── MilitaryIcons.tsx  # Custom SVG military icon system
│   │       ├── pages/
│   │       │   ├── overview.tsx       # Showcase home with audience lenses
│   │       │   ├── explorer.tsx       # Platform explorer with filters + detail pane
│   │       │   ├── timeline.tsx       # Service timeline (1903–present)
│   │       │   ├── coverage.tsx       # Computed scope contract
│   │       │   ├── platform-detail.tsx # Standalone platform record
│   │       │   ├── stats.tsx          # Analytics dashboard
│   │       │   └── compare.tsx        # Side-by-side comparison tool
│   │       └── lib/api.ts             # API client + category/status configs
│   └── server/index.ts            # Express proxy server
├── data/
│   ├── csv/platforms.csv          # Flat CSV export
│   ├── json/platforms.json        # Full nested JSON dataset (292 platforms)
│   ├── curated/                   # v4 curated additions + Wikidata cache
│   ├── sql/military_hardware.db   # SQLite (generated by export; use .gitkeep in repo)
│   ├── migrations/                # Version migration scripts
│   └── sipri/                     # SIPRI external data (expenditure, companies, transfers)
├── backend/                       # V2 FastAPI: Alembic/Postgres, GraphQL, Docker profile
│   ├── app/                       # Application package
│   ├── alembic/                   # Migrations
│   └── tests/                     # pytest (run from backend/)
├── schemas/                       # SQL DDL + JSON Schema
├── scripts/
│   ├── collectors/                # Pluggable data collection framework
│   ├── validators/                # Data cleaning + normalization
│   └── exporters/                 # Multi-format export pipeline
├── docs/
│   ├── VERSION_HISTORY.md         # Detailed version-by-version record
│   ├── ARCHITECTURE.md            # System architecture
│   ├── TECH_STACK.md              # Technology catalog
│   └── ROADMAP.md                 # Version roadmap
├── tests/                         # 51-test suite
├── docker/                        # Container setup
├── requirements.txt
└── README.md
```

---

## Technology Stack

```
┌──────────────────────────────────────────────────────────────┐
│                    100% OPEN SOURCE STACK                     │
├──────────────────────────────────────────────────────────────┤
│  Data:      SQLite • JSON • CSV • SQL                        │
│  API:       FastAPI • Pydantic • uvicorn                     │
│  Frontend:  React 19 • TypeScript • Vite • Tailwind CSS 3   │
│             shadcn/ui • Recharts • wouter • TanStack Query   │
│  Fonts:     Barlow Condensed • Share Tech Mono               │
│  Testing:   pytest (51 tests) • GitHub Actions CI            │
│  DevOps:    Docker • Docker Compose                          │
└──────────────────────────────────────────────────────────────┘
```

---

## Sample Queries

```sql
-- Most expensive platforms (inflation-adjusted)
SELECT p.common_name, p.category_id, e.unit_cost_adjusted_2024
FROM platforms p
JOIN economics e ON p.platform_id = e.platform_id
WHERE e.unit_cost_adjusted_2024 IS NOT NULL
ORDER BY e.unit_cost_adjusted_2024 DESC LIMIT 5;

-- All defensive systems
SELECT p.common_name, p.category_id, p.manufacturer
FROM platforms p
WHERE p.role_type = 'defensive'
ORDER BY p.entered_service_year DESC;

-- Platforms by era
SELECT p.common_name, p.category_id, p.entered_service_year, e.era_name
FROM platforms p
JOIN eras e ON e.era_id = p.era_id
WHERE p.era_id = 'wwii'
ORDER BY p.entered_service_year;

-- Platforms by origin country
SELECT p.common_name, p.category_id, p.role_type, p.entered_service_year
FROM platforms p
WHERE p.country_of_origin = 'SU'
ORDER BY p.entered_service_year;
```

See `docs/sample_queries.sql` for 20+ more analytical queries.

---

## Data Sources

All data is collected from publicly available, open-source information:

- [Wikipedia](https://en.wikipedia.org/) (CC-BY-SA) — Primary reference
- [SIPRI](https://www.sipri.org/) — Military expenditure, Top 100 arms companies, arms transfers (see `data/sipri/`)
- [GlobalSecurity.org](https://www.globalsecurity.org/) — Operational details
- [Military Factory](https://www.militaryfactory.com/) — Specifications
- Official defense ministry publications and press releases
- Congressional Research Service (CRS) reports
- Company investor presentations and product pages

---

## Documentation

| Document | Description |
|----------|-------------|
| **[COVERAGE.md](docs/COVERAGE.md)** | v4.0 scope contract, era × domain matrix, source integrity, known limits |
| **[V4_IMPLEMENTATION.md](docs/V4_IMPLEMENTATION.md)** | What shipped in v4.0: schema, curated pipeline, API, frontend, verification |
| **[CHANGELOG.md](CHANGELOG.md)** | Release notes, current release first |
| **[VERSION_HISTORY.md](docs/VERSION_HISTORY.md)** | Early version-by-version record (V0.0 → V2.5) |
| **[ARCHITECTURE.md](docs/ARCHITECTURE.md)** | System architecture and technical design |
| **[TECH_STACK.md](docs/TECH_STACK.md)** | Technology catalog |
| **[ROADMAP.md](ROADMAP.md)** | Version roadmap (current release and next) |
| **[V4 plan](docs/plans/2026-12-29-v4-historical-rewrite.md)** | Implementation plan for the v4.0 historical rewrite |
| **[V2 Research Outline](docs/V2_US_RESEARCH_OUTLINE.md)** | Methodology for V2 US systems research |
| **[UI_UX.md](docs/UI_UX.md)** | UI/UX framework spec (full implementation in V4.0) |
| **[CONTRIBUTING.md](CONTRIBUTING.md)** | Contribution workflow, validation, Docker, PR expectations |
| **[backend/README.md](backend/README.md)** | V2 FastAPI service (REST, GraphQL, Postgres, local dev) |
| **[V2_0_IMPLEMENTATION.md](docs/V2_0_IMPLEMENTATION.md)** | V2.0 phased delivery closure & deferred backlog |

---

## Contributing

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for setup, validation, and PR expectations.

To add a new platform:

1. Create a JSON entry matching `schemas/platform_schema.json`
2. Include at least 2 independent sources with URLs
3. Use metric units and USD for costs
4. Specify the year for all cost figures
5. Submit a PR with the platform added to `data/json/platforms.json`

---

## Version History

| Version | Name | Status |
|---------|------|--------|
| **V0.0–V0.2** | Scaffold → Toolchain | Complete |
| **V1.0** | Seed Dataset | Complete — 50 platforms, schema, toolchain |
| **V1.1** | Framework | Complete — Architecture docs, Docker, extended schema |
| **V2.0** | US Expansion | Complete — 165 platforms, FastAPI REST API |
| **V2.1** | Hardening | Complete — 51-test suite, data quality audit, CI |
| **V2.2** | Beta UI | Complete — React frontend, dark military theme |
| **V2.3** | Intel Console | Complete — Blueprint + liquid glass redesign, 3-pane layout |
| **V2.4** | Software & Roles | Complete — Palantir/Anduril platforms, role classification, contractor filters, military fonts/icons |
| **V2.5** | SIPRI Integration + Enterprise Hardening | Complete — SIPRI data staged, production deployment, enterprise standards |
| **V3.0** | SIPRI Database Integration | Complete — 4 SIPRI tables, 4 API endpoints, analytics charts (8,173 expenditure records, 271 companies, 3,006 transfers) |
| **V4.0** | Historical Archive Rewrite | Complete — 292 platforms from 1903, 7 eras, 4 domains, 906 citations, coverage/timeline/facets/lenses APIs, Overview/Explorer/Timeline/Coverage/Platform/Analytics/Compare UI |
| **V4.1** | Dataset Depth | Planned — expand curated coverage and legacy prose review |
| **V5.0** | Community | Planned — Auth, contributions, public API keys |

See [VERSION_HISTORY.md](docs/VERSION_HISTORY.md) for full details.

---

## License

MIT License. See [LICENSE](LICENSE) for details.

Data is sourced from public domain and CC-BY-SA licensed materials. Image attributions are tracked in the media table. SIPRI data is free for non-commercial research use with attribution (see `data/sipri/README.md`). When using this dataset, please cite the original sources listed in each platform's `sources` array.

## Disclaimer

This database is for educational and research purposes only. All information is derived from publicly available sources. Specifications may vary by variant, production block, and configuration. Cost figures are approximate and may reflect different contract terms or quantities. Combat data reflects open-source reporting and may be incomplete.

---

## AI-Assisted Development

This project uses AI-assisted development tools including [Cursor](https://cursor.com), [Claude Code](https://claude.ai), and [GitHub Copilot](https://github.com/features/copilot). All AI-generated code is reviewed by the maintainer before merge. See `AGENTS.md` for AI agent rules and constraints.
