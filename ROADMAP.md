# Open Military Hardware DB — Roadmap

## Current: v4.0.0 (Stable)
- [x] 292 platforms across 4 domains (air 87, land 97, sea 54, munition 54)
- [x] Historical coverage 1903–present across 7 eras (pioneer, wwi, interwar, wwii, cold-war, post-cold-war, modern)
- [x] 906 source citations, at least 2 per platform, all https (average 3.10, 105 hosts)
- [x] Coverage contract and computed scope endpoint (`/api/v1/coverage`), documented in `docs/COVERAGE.md`
- [x] Curated pipeline: `data/curated/v4_historical_additions.py` + `scripts/migrate_v4_dataset.py`
- [x] FastAPI REST API: platform filters (era, tag, role, country, status, conflict, sources), timeline, facets, lenses, eras, compare, manufacturers, SIPRI
- [x] Showcase frontend (React 19, dark blueprint + liquid glass): Overview, Explorer, Timeline, Coverage, Platform record, Analytics, Compare
- [x] Structured exports (JSON, CSV, SQLite, SQL dump) that preserve SIPRI tables
- [x] Role classification (offensive/defensive/dual/support/intelligence) and seven status values
- [x] Production Docker deployment with Cloudflare Tunnel (https://omhdb.luke-the-duke.com)
- [x] CI pipeline (GitHub Actions, Python 3.11/3.12 matrix)
- [x] Test suite (94 tests — API, data integrity, v4 contract)
- [x] SIPRI integrated: 8,173 expenditure records (166 countries tracked), 271 companies, 2,219 revenue records, 3,006 transfers, 4 endpoints, analytics charts
- [ ] Legacy prose review for the 165 inherited records (tracked in `docs/COVERAGE.md` known limits)
- [ ] Pre-1919 munition coverage (currently 5 of 7 eras)
- [ ] Browser-capable source URL health check (automated sweep blocked by bot protection on official hosts)
- [ ] 500+ platforms (extend curated set beyond representative coverage)

## V3.1 — Global Data + PostgreSQL Migration
- [~] Global coverage beyond US-centric catalog — v4.0 added 18 origin countries and 134 non-US platforms; still short of 500+
- [ ] PostgreSQL migration with Alembic (SQLite retained as fallback)
- [ ] SIPRI-informed prioritization for international platform research
- [ ] Conflict timeline visualization (interactive D3.js)
- [ ] Force composition analysis tool (compare countries side-by-side)
- [ ] Procurement cost trend charts (constant-dollar adjusted)
- [ ] GraphQL API alongside REST
- [ ] Expand test coverage (target: 80%+ coverage)

## V3.2 — Intelligence (RAG System)
- [ ] Vector embeddings with Sentence-Transformers
- [ ] Semantic search API (natural language queries)
- [ ] RAG pipeline with local LLM inference (Ollama)
- [ ] 30+ golden test queries for search accuracy

## V4.0 — Experience (Advanced Frontend)
- [x] SIPRI analytics charts (spending, companies, transfers, over time) — shipped in v3.0, verified in v4.0
- [x] Showcase overview with audience lenses (game developer, historian, curious reader, researcher)
- [x] Timeline, coverage, and standalone platform record pages
- [ ] SIPRI world map and transfer flow maps (Sankey)
- [ ] Enhanced explorer (year range slider, cost filter, map view)
- [ ] AI chat interface (post-RAG)
- [ ] PDF report generation for country/platform profiles

## V4.1 — Deployment & Monitoring
- [ ] Full Docker Compose production stack (Postgres, Redis, ChromaDB, Ollama, Traefik)
- [ ] Prometheus + Grafana monitoring dashboard
- [ ] Automated backup strategy (pg_dump, ChromaDB snapshots)

## V5.0 — Community
- [ ] User authentication (JWT + GitHub/Google OAuth)
- [ ] User-submitted platform data with moderation queue
- [ ] Contributor attribution system with citation credit
- [ ] Public API keys with rate limiting
- [ ] Embeddable widgets for defense blogs/publications

See [docs/VERSION_HISTORY.md](docs/VERSION_HISTORY.md) for detailed version-by-version record.
