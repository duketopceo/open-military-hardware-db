# Dataset Coverage — v4.0 Historical Archive

This document defines the scope contract for the v4.0 dataset and reports the numbers the shipped database actually contains. Every count below is computed from `data/sql/military_hardware.db` and exposed at runtime by `GET /api/v1/coverage`.

## Scope statement

> Documented scope: 292 curated platforms entering service between 1903 and the present, spanning air, land, sea, and munition domains across seven historical eras. This is a curated representative dataset, not a complete census of all military hardware.

The scope is a contract, not a claim of completeness. The dataset is curated: every entry is a named system with a verifiable public source trail. It does not attempt to list every variant, prototype, or export customer.

## Coverage criteria

A platform satisfies the v4.0 coverage contract when all of the following hold:

1. **Identity** — unique `platform_id`, common name, origin country, manufacturer, domain (`air`, `land`, `sea`, or `munition`), and subcategory.
2. **Historical placement** — an `era_id` from the seven-era taxonomy and at least one dated field (service entry, projected entry, first flight/launch, or retirement).
3. **Role classification** — one of `offensive`, `defensive`, `dual`, `support`, `intelligence`.
4. **Citations** — at least two distinct public `https://` sources, each with a reliability rating. Wikipedia and Wikidata are used for the curated v4 additions alongside the legacy source trail.
5. **Tagging** — at least one lowercase tag for cross-cutting filtering (for example `stealth`, `cold-war`, `mbt`).
6. **Safety** — open-source information only. No classified, restricted, or export-controlled material, and no Reddit sources.

Era floors enforced by the test suite: every one of the seven eras has at least 5 platforms, every hardware domain has at least 20, and each domain spans at least four eras.

## Seven-era taxonomy

| Era | Years | Platforms | Air | Land | Sea | Munition |
|-----|-------|-----------|-----|------|-----|----------|
| Pioneer Era | 1900–1913 | 10 | 2 | 5 | 3 | 0 |
| First World War | 1914–1918 | 9 | 5 | 3 | 1 | 0 |
| Interwar Period | 1919–1938 | 13 | 7 | 1 | 4 | 1 |
| Second World War | 1939–1945 | 29 | 7 | 12 | 6 | 4 |
| Cold War | 1946–1991 | 93 | 32 | 33 | 13 | 15 |
| Post-Cold War | 1992–2010 | 73 | 17 | 23 | 13 | 20 |
| Modern Era | 2011–present | 65 | 17 | 20 | 14 | 14 |

## Domain totals

| Domain | Platforms | Eras present |
|--------|-----------|--------------|
| Air | 87 | 7 of 7 |
| Land | 97 | 7 of 7 |
| Sea | 54 | 7 of 7 |
| Munition | 54 | 5 of 7 (no pre-1919 entries) |

Platforms by 1945 (World War II era and earlier): **61**.

## Geography

- Origin countries: **18**
- US-origin platforms: **158**
- Non-US platforms: **134** (45.9%)

## Source integrity

| Metric | Value |
|--------|-------|
| Total citations | 906 |
| Distinct URLs | 886 |
| Platforms with citations | 292 / 292 |
| Platforms without citations | 0 |
| Minimum per platform | 2 |
| Average per platform | 3.10 |
| Platforms with 3+ citations | 157 |
| Distinct source hosts | 105 |
| Reliability mix | secondary 779, tertiary 127 |

Top hosts: `en.wikipedia.org` (301), `wikidata.org` (127), `militaryfactory.com` (62), `af.mil` (33), `navy.mil` (30), `everycrsreport.com` (29).

Curated v4 entries cite a Wikipedia article plus its linked Wikidata item (resolved through the Wikipedia API and stored in `data/curated/wikidata_cache.json`). Legacy entries keep their original source trail; http URLs were normalized to https during migration.

## Data quality snapshot

| Metric | Value |
|--------|-------|
| Platforms with unit cost | 148 |
| Platforms with tags | 292 |
| Average tags per platform | 3.97 |
| Projected future entries | 4 |
| Distinct tags | 215 |
| Subcategories | 55 |
| Tracked conflicts | 19 |

## Status and role distribution

| Status | Count |
|--------|-------|
| Active service | 149 |
| Retired | 76 |
| In production | 39 |
| Limited service | 16 |
| In development | 7 |
| Cancelled | 3 |
| Prototype | 2 |

| Role | Count |
|------|-------|
| Offensive | 165 |
| Dual | 62 |
| Support | 30 |
| Defensive | 26 |
| Intelligence | 9 |

## Timeline

`GET /api/v1/timeline` returns **287 dated events** from **1903** (M1903 Springfield) to **2031** (Columbia-class SSBN, projected), plus **5 undated platforms** excluded from the timeline. Each event records its basis: `entered_service`, `expected_service` (projected), or `first_flight`.

## SIPRI companion data

| Dataset | Records | Scope |
|---------|---------|-------|
| Military expenditure | 8,173 | 166 countries, 1949–2024 |
| Arms companies | 271 | SIPRI Top 100 |
| Company revenue history | 2,219 | annual records |
| US arms transfers | 3,006 | 2000–2025 |

SIPRI data is attributed to the Stockholm International Peace Research Institute and remains under its own terms (see `data/sipri/README.md`).

## Known limits

- **Curated, not complete.** 292 systems across a 120+ year span is a representative archive. Absence of a system from the database is not evidence it did not exist.
- **Munition depth before 1919.** The munition domain starts in the Interwar period. Pre-1919 coverage relies on air, land, and sea systems.
- **Inherited legacy text.** The 165 legacy entries carry V1–V3 descriptions and combat history. v4 reviewed their taxonomy, dates, and URLs, but did not rewrite every prose field.
- **Projected dates.** Four entries use an expected service year (for example Columbia-class SSBN). They are labeled as projected in the timeline and coverage endpoints.
- **URL verification.** An automated sweep of 486 of the 886 distinct URLs resolved 362 with HTTP 200. 81 returned 403, 34 returned 429, and 2 returned no response — mostly bot protection or rate limiting on official `.mil` hosts and reference sites, which a browser can still reach. 3 URLs returned 404 to automated clients (two `history.navy.mil` aircraft pages and one `armyrecognition.com` page); both hosts answer non-browser clients with 403/404 and the pages remain publicly indexed. The remaining 400 URLs were not swept in this run. Treat automated status checks as a triage signal, not proof of a dead link.
- **Legacy software entries.** V2.4 added Palantir/Anduril software entries through a separate migration; they were never part of the exported `data/json/platforms.json`. The v4 export pipeline rebuilds from that JSON plus the curated additions, so the shipped dataset covers the four hardware domains only.

## How coverage is enforced

`tests/test_v4.py` checks the data contract and the live API against these criteria: minimum dataset size, valid era and role values, two or more https sources per platform, non-empty tags, earliest service entry no later than 1910, at least 50 pre-1946 platforms, four domains each with 20+ platforms, seven eras each with 5+ platforms, timeline ordering, facet sums, and SIPRI table presence. `scripts/migrate_v4_dataset.py --check` validates the curated input before a rebuild.
