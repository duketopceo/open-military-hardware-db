"""
Database connection and query layer for the Open Military Hardware Database API (V4.0).
Uses a read-only SQLite database built by scripts/exporters/export_all.py.
"""

import json
import sqlite3
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

DB_PATH = Path(__file__).parent.parent / "data" / "sql" / "military_hardware.db"


def get_connection() -> sqlite3.Connection:
    """Get a database connection with row factory."""
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def dict_from_row(row: sqlite3.Row) -> dict:
    """Convert a sqlite3.Row to a plain dict."""
    return dict(row) if row else {}


ROLE_TYPE_NAMES = {
    "offensive": "Offensive",
    "defensive": "Defensive",
    "dual": "Dual-Purpose",
    "support": "Support",
    "intelligence": "Intelligence/ISR",
}


def serialize_platform(row: sqlite3.Row) -> dict:
    """Convert a platform row to an API dict, decoding the tags_json column."""
    record = dict_from_row(row)
    raw_tags = record.pop("tags_json", None)
    try:
        record["tags"] = json.loads(raw_tags) if raw_tags else []
    except (TypeError, ValueError):
        record["tags"] = []
    return record


def query_platforms(
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    country: Optional[str] = None,
    status: Optional[str] = None,
    manufacturer: Optional[str] = None,
    role_type: Optional[str] = None,
    era: Optional[str] = None,
    tag: Optional[str] = None,
    has_sources: Optional[bool] = None,
    min_cost: Optional[float] = None,
    max_cost: Optional[float] = None,
    min_year: Optional[int] = None,
    max_year: Optional[int] = None,
    search: Optional[str] = None,
    conflict: Optional[str] = None,
    sort_by: str = "common_name",
    sort_order: str = "asc",
    limit: int = 50,
    offset: int = 0,
) -> dict:
    """
    Query platforms with flexible filters.
    Returns {platforms: [...], total: int, limit: int, offset: int}.
    All user input is bound through SQL parameters.
    """
    conn = get_connection()
    conditions: list[str] = []
    params: list[Any] = []

    if category:
        conditions.append("p.category_id = ?")
        params.append(category)
    if subcategory:
        conditions.append("p.subcategory_id = ?")
        params.append(subcategory)
    if country:
        conditions.append("p.country_of_origin = ?")
        params.append(country.upper())
    if status:
        conditions.append("p.status_id = ?")
        params.append(status)
    if manufacturer:
        conditions.append("p.manufacturer LIKE ?")
        params.append(f"%{manufacturer}%")
    if role_type:
        conditions.append("p.role_type = ?")
        params.append(role_type)
    if era:
        conditions.append("p.era_id = ?")
        params.append(era)
    if tag:
        conditions.append("p.tags_json LIKE ?")
        params.append(f'%"{tag.lower()}"%')
    if has_sources is not None:
        exists = "EXISTS (SELECT 1 FROM sources s WHERE s.platform_id = p.platform_id)"
        conditions.append(exists if has_sources else f"NOT {exists}")
    if min_year:
        conditions.append("p.entered_service_year >= ?")
        params.append(min_year)
    if max_year:
        conditions.append("p.entered_service_year <= ?")
        params.append(max_year)
    if search:
        conditions.append(
            "(p.common_name LIKE ? OR p.official_designation LIKE ? OR p.description LIKE ? "
            "OR p.manufacturer LIKE ? OR p.tags_json LIKE ?)"
        )
        params.extend([f"%{search}%"] * 5)
    if conflict:
        conditions.append(
            "p.platform_id IN (SELECT platform_id FROM platform_conflicts WHERE conflict_id = ?)"
        )
        params.append(conflict)

    # Cost filter requires join
    cost_join = ""
    if min_cost is not None or max_cost is not None:
        cost_join = "LEFT JOIN economics e ON p.platform_id = e.platform_id"
        if min_cost is not None:
            conditions.append("e.unit_cost_usd >= ?")
            params.append(min_cost)
        if max_cost is not None:
            conditions.append("e.unit_cost_usd <= ?")
            params.append(max_cost)

    where_clause = " AND ".join(conditions) if conditions else "1=1"

    # Validate sort against a whitelist; never interpolate user input.
    valid_sorts = {
        "common_name", "entered_service_year", "retired_year", "expected_service_year",
        "units_built", "category_id", "country_of_origin", "manufacturer", "role_type",
        "era_id", "status_id",
    }
    if sort_by not in valid_sorts:
        sort_by = "common_name"
    order = "DESC" if sort_order.lower() == "desc" else "ASC"

    # Count total
    count_sql = f"SELECT COUNT(*) FROM platforms p {cost_join} WHERE {where_clause}"
    total = conn.execute(count_sql, params).fetchone()[0]

    # Fetch page
    query_sql = f"""
        SELECT p.* FROM platforms p {cost_join}
        WHERE {where_clause}
        ORDER BY p.{sort_by} {order}, p.common_name ASC
        LIMIT ? OFFSET ?
    """
    rows = conn.execute(query_sql, params + [limit, offset]).fetchall()

    platforms = [serialize_platform(r) for r in rows]
    conn.close()

    return {
        "platforms": platforms,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


def get_platform_detail(platform_id: str) -> Optional[dict]:
    """Get a single platform with all related data."""
    conn = get_connection()

    # Core platform
    row = conn.execute(
        "SELECT * FROM platforms WHERE platform_id = ?", (platform_id,)
    ).fetchone()
    if not row:
        conn.close()
        return None

    platform = serialize_platform(row)

    # Specifications
    spec_row = conn.execute(
        "SELECT * FROM specifications WHERE platform_id = ?", (platform_id,)
    ).fetchone()
    platform["specifications"] = dict_from_row(spec_row) if spec_row else {}

    # Economics
    econ_row = conn.execute(
        "SELECT * FROM economics WHERE platform_id = ?", (platform_id,)
    ).fetchone()
    platform["economics"] = dict_from_row(econ_row) if econ_row else {}

    # Armaments
    arm_rows = conn.execute(
        "SELECT * FROM armaments WHERE platform_id = ?", (platform_id,)
    ).fetchall()
    platform["armaments"] = [dict_from_row(r) for r in arm_rows]

    # Operators
    op_rows = conn.execute(
        "SELECT * FROM operators WHERE platform_id = ?", (platform_id,)
    ).fetchall()
    platform["operators"] = [dict_from_row(r) for r in op_rows]

    # Conflicts
    conf_rows = conn.execute(
        """SELECT pc.*, c.conflict_name, c.start_year, c.end_year
           FROM platform_conflicts pc
           JOIN conflicts c ON pc.conflict_id = c.conflict_id
           WHERE pc.platform_id = ?""",
        (platform_id,),
    ).fetchall()
    platform["conflicts"] = [dict_from_row(r) for r in conf_rows]

    # Media
    media_rows = conn.execute(
        "SELECT * FROM media WHERE platform_id = ?", (platform_id,)
    ).fetchall()
    platform["media"] = [dict_from_row(r) for r in media_rows]

    # Sources
    src_rows = conn.execute(
        "SELECT * FROM sources WHERE platform_id = ?", (platform_id,)
    ).fetchall()
    platform["sources"] = [dict_from_row(r) for r in src_rows]

    conn.close()
    return platform


def get_stats() -> dict:
    """Get database summary statistics."""
    conn = get_connection()

    stats: dict[str, Any] = {}

    # Total counts
    for table in ["platforms", "specifications", "economics", "armaments", "operators", "platform_conflicts", "media", "sources"]:
        stats[f"{table}_count"] = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

    # Category breakdown
    rows = conn.execute(
        "SELECT c.category_name, COUNT(*) as cnt FROM platforms p "
        "JOIN categories c ON p.category_id = c.category_id "
        "GROUP BY p.category_id ORDER BY c.category_name"
    ).fetchall()
    stats["categories"] = {r["category_name"]: r["cnt"] for r in rows}

    # Subcategory breakdown
    rows = conn.execute(
        "SELECT sc.subcategory_name, COUNT(*) as cnt FROM platforms p "
        "JOIN subcategories sc ON p.subcategory_id = sc.subcategory_id "
        "GROUP BY p.subcategory_id ORDER BY cnt DESC, sc.subcategory_name"
    ).fetchall()
    stats["subcategories"] = {r["subcategory_name"]: r["cnt"] for r in rows}

    # Country breakdown (top 15)
    rows = conn.execute(
        "SELECT co.country_name, COUNT(*) as cnt FROM platforms p "
        "JOIN countries co ON p.country_of_origin = co.country_code "
        "GROUP BY p.country_of_origin ORDER BY cnt DESC, co.country_name LIMIT 15"
    ).fetchall()
    stats["countries"] = {r["country_name"]: r["cnt"] for r in rows}

    # Status breakdown
    rows = conn.execute(
        "SELECT ps.status_name, COUNT(*) as cnt FROM platforms p "
        "JOIN platform_statuses ps ON p.status_id = ps.status_id "
        "GROUP BY p.status_id ORDER BY cnt DESC"
    ).fetchall()
    stats["statuses"] = {r["status_name"]: r["cnt"] for r in rows}

    # Era breakdown by named historical era
    rows = conn.execute(
        "SELECT COALESCE(e.era_name, 'Unclassified') as era, COUNT(*) as cnt FROM platforms p "
        "LEFT JOIN eras e ON p.era_id = e.era_id "
        "GROUP BY p.era_id ORDER BY MIN(e.start_year)"
    ).fetchall()
    stats["eras"] = {r["era"]: r["cnt"] for r in rows}

    # Role type breakdown
    rows = conn.execute(
        "SELECT role_type, COUNT(*) as cnt FROM platforms "
        "WHERE role_type IS NOT NULL GROUP BY role_type ORDER BY cnt DESC"
    ).fetchall()
    stats["role_types"] = {r["role_type"]: r["cnt"] for r in rows}

    # Decades by reference year (service entry, else projected entry, else first flight/launch)
    rows = conn.execute(
        """SELECT CAST(COALESCE(entered_service_year, expected_service_year, first_flight_year) / 10 AS INTEGER) * 10 AS decade,
                  COUNT(*) AS cnt
           FROM platforms
           WHERE COALESCE(entered_service_year, expected_service_year, first_flight_year) IS NOT NULL
           GROUP BY decade ORDER BY decade"""
    ).fetchall()
    stats["decades"] = {str(r["decade"]): r["cnt"] for r in rows}

    # Tag frequencies (decoded from tags_json)
    tag_counter: dict[str, int] = {}
    for row in conn.execute("SELECT tags_json FROM platforms").fetchall():
        try:
            tags = json.loads(row["tags_json"]) if row["tags_json"] else []
        except (TypeError, ValueError):
            tags = []
        for tag in tags if isinstance(tags, list) else []:
            tag_counter[str(tag)] = tag_counter.get(str(tag), 0) + 1
    stats["tags"] = dict(sorted(tag_counter.items(), key=lambda kv: (-kv[1], kv[0]))[:40])

    stats["sources_per_platform"] = round(
        stats["sources_count"] / stats["platforms_count"], 2
    ) if stats["platforms_count"] else 0.0

    conn.close()
    return stats


def list_categories() -> list[dict]:
    """List all categories with subcategories."""
    conn = get_connection()
    cats = conn.execute("SELECT * FROM categories ORDER BY category_name").fetchall()
    result = []
    for cat in cats:
        subs = conn.execute(
            """SELECT sc.*, COUNT(p.platform_id) AS platform_count
               FROM subcategories sc
               LEFT JOIN platforms p ON p.subcategory_id = sc.subcategory_id
               WHERE sc.category_id = ?
               GROUP BY sc.subcategory_id
               ORDER BY sc.subcategory_name""",
            (cat["category_id"],),
        ).fetchall()
        result.append({
            **dict_from_row(cat),
            "subcategories": [dict_from_row(s) for s in subs],
        })
    conn.close()
    return result


def list_conflicts() -> list[dict]:
    """List all conflicts with platform counts."""
    conn = get_connection()
    rows = conn.execute(
        """SELECT c.*, COUNT(pc.platform_id) as platform_count
           FROM conflicts c
           LEFT JOIN platform_conflicts pc ON c.conflict_id = pc.conflict_id
           GROUP BY c.conflict_id
           ORDER BY c.start_year DESC"""
    ).fetchall()
    conn.close()
    return [dict_from_row(r) for r in rows]


def list_manufacturers() -> list[dict]:
    """List all manufacturers with platform counts."""
    conn = get_connection()
    rows = conn.execute(
        """SELECT manufacturer, COUNT(*) as platform_count,
               GROUP_CONCAT(DISTINCT category_id) as categories
           FROM platforms
           GROUP BY manufacturer
           ORDER BY platform_count DESC, manufacturer ASC"""
    ).fetchall()
    conn.close()
    return [
        {
            "manufacturer": r["manufacturer"],
            "platform_count": r["platform_count"],
            "categories": r["categories"].split(",") if r["categories"] else [],
        }
        for r in rows
    ]


def compare_platforms(platform_ids: list[str]) -> list[dict]:
    """Get multiple platforms for side-by-side comparison."""
    results = []
    for pid in platform_ids[:10]:  # Max 10 comparisons
        detail = get_platform_detail(pid)
        if detail:
            results.append(detail)
    return results


# ── SIPRI Data Queries ──────────────────────────────────────────────────


def get_sipri_milex(
    country: Optional[str] = None,
    year_from: Optional[int] = None,
    year_to: Optional[int] = None,
) -> list[dict]:
    """Query military expenditure data with optional filters."""
    conn = get_connection()
    conditions = []
    params = []

    if country:
        conditions.append("country_name LIKE ?")
        params.append(f"%{country}%")
    if year_from:
        conditions.append("year >= ?")
        params.append(year_from)
    if year_to:
        conditions.append("year <= ?")
        params.append(year_to)

    where = " AND ".join(conditions) if conditions else "1=1"
    rows = conn.execute(
        f"SELECT country_name, region, year, spending_usd_m "
        f"FROM country_military_expenditure WHERE {where} "
        f"ORDER BY spending_usd_m DESC",
        params,
    ).fetchall()
    conn.close()
    return [dict_from_row(r) for r in rows]


def get_sipri_companies(
    year: Optional[int] = None,
    country: Optional[str] = None,
    limit: int = 25,
) -> list[dict]:
    """Query arms companies with revenue data."""
    conn = get_connection()
    conditions = []
    params = []

    if year:
        conditions.append("crh.year = ?")
        params.append(year)
    if country:
        conditions.append("ac.country LIKE ?")
        params.append(f"%{country}%")

    where = " AND ".join(conditions) if conditions else "1=1"
    rows = conn.execute(
        f"SELECT ac.company_id, ac.company_name, ac.country, "
        f"crh.year, crh.rank, crh.arms_revenue_usd_m, "
        f"crh.total_revenue_usd_m, crh.arms_pct_of_total "
        f"FROM arms_companies ac "
        f"JOIN company_revenue_history crh ON ac.company_id = crh.company_id "
        f"WHERE {where} "
        f"ORDER BY crh.rank ASC "
        f"LIMIT ?",
        params + [limit],
    ).fetchall()
    conn.close()
    return [dict_from_row(r) for r in rows]


def get_sipri_transfers(
    recipient: Optional[str] = None,
    weapon: Optional[str] = None,
    year_from: Optional[int] = None,
    year_to: Optional[int] = None,
    limit: int = 50,
) -> list[dict]:
    """Query US arms transfers."""
    conn = get_connection()
    conditions = []
    params = []

    if recipient:
        conditions.append("recipient LIKE ?")
        params.append(f"%{recipient}%")
    if weapon:
        conditions.append("(weapon_designation LIKE ? OR weapon_description LIKE ?)")
        params.extend([f"%{weapon}%", f"%{weapon}%"])
    if year_from:
        conditions.append("year_of_order >= ?")
        params.append(year_from)
    if year_to:
        conditions.append("year_of_order <= ?")
        params.append(year_to)

    where = " AND ".join(conditions) if conditions else "1=1"
    rows = conn.execute(
        f"SELECT * FROM arms_transfers WHERE {where} "
        f"ORDER BY year_of_order DESC "
        f"LIMIT ?",
        params + [limit],
    ).fetchall()
    conn.close()
    return [dict_from_row(r) for r in rows]


def get_sipri_stats() -> dict:
    """Summary statistics for SIPRI tables."""
    conn = get_connection()

    milex_count = conn.execute(
        "SELECT COUNT(*) FROM country_military_expenditure"
    ).fetchone()[0]
    countries_count = conn.execute(
        "SELECT COUNT(DISTINCT country_name) FROM country_military_expenditure"
    ).fetchone()[0]
    companies_count = conn.execute(
        "SELECT COUNT(*) FROM arms_companies"
    ).fetchone()[0]
    revenue_count = conn.execute(
        "SELECT COUNT(*) FROM company_revenue_history"
    ).fetchone()[0]
    transfers_count = conn.execute(
        "SELECT COUNT(*) FROM arms_transfers"
    ).fetchone()[0]

    conn.close()
    return {
        "milex_records": milex_count,
        "countries_tracked": countries_count,
        "arms_companies": companies_count,
        "revenue_records": revenue_count,
        "transfer_records": transfers_count,
    }


# ── V4: Reference taxonomy, facets, timeline, coverage, lenses ────────────────

def list_eras() -> list[dict]:
    """Historical eras with start/end years and platform counts."""
    conn = get_connection()
    rows = conn.execute(
        """SELECT e.era_id, e.era_name, e.start_year, e.end_year, e.description,
                  COUNT(p.platform_id) AS platform_count
           FROM eras e LEFT JOIN platforms p ON p.era_id = e.era_id
           GROUP BY e.era_id ORDER BY e.start_year"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def list_role_types() -> list[dict]:
    """Role types with descriptions and platform counts."""
    conn = get_connection()
    rows = conn.execute(
        """SELECT rt.role_type_id AS role_type, rt.role_type_name AS role_name, rt.description,
                  COUNT(p.platform_id) AS platform_count
           FROM role_types rt LEFT JOIN platforms p ON p.role_type = rt.role_type_id
           GROUP BY rt.role_type_id ORDER BY rt.role_type_id"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_facets() -> dict:
    """All filter facets with counts, for building data-driven filter UIs."""
    conn = get_connection()

    year_range = conn.execute(
        "SELECT MIN(entered_service_year) AS earliest, MAX(COALESCE(entered_service_year, expected_service_year)) AS latest FROM platforms"
    ).fetchone()

    categories = [
        dict(r) for r in conn.execute(
            """SELECT c.category_id, c.category_name, COUNT(p.platform_id) AS platform_count
               FROM categories c LEFT JOIN platforms p ON p.category_id = c.category_id
               GROUP BY c.category_id ORDER BY c.category_id"""
        ).fetchall()
    ]

    subcategories = [
        dict(r) for r in conn.execute(
            """SELECT sc.subcategory_id, sc.subcategory_name, sc.category_id,
                      COUNT(p.platform_id) AS platform_count
               FROM subcategories sc LEFT JOIN platforms p ON p.subcategory_id = sc.subcategory_id
               GROUP BY sc.subcategory_id ORDER BY sc.category_id, sc.subcategory_name"""
        ).fetchall()
    ]

    countries = [
        dict(r) for r in conn.execute(
            """SELECT p.country_of_origin AS country_code, COALESCE(c.country_name, p.country_of_origin) AS country_name,
                      COUNT(*) AS platform_count
               FROM platforms p LEFT JOIN countries c ON p.country_of_origin = c.country_code
               GROUP BY p.country_of_origin ORDER BY platform_count DESC, country_name"""
        ).fetchall()
    ]

    statuses = [
        dict(r) for r in conn.execute(
            """SELECT ps.status_id, ps.status_name, COUNT(p.platform_id) AS platform_count
               FROM platform_statuses ps LEFT JOIN platforms p ON p.status_id = ps.status_id
               GROUP BY ps.status_id ORDER BY platform_count DESC"""
        ).fetchall()
    ]

    conflicts = [
        dict(r) for r in conn.execute(
            """SELECT cf.conflict_id, cf.conflict_name, cf.start_year, cf.end_year,
                      COUNT(pc.platform_id) AS platform_count
               FROM conflicts cf LEFT JOIN platform_conflicts pc ON pc.conflict_id = cf.conflict_id
               GROUP BY cf.conflict_id ORDER BY cf.start_year"""
        ).fetchall()
    ]

    eras = list_eras()
    role_types = list_role_types()

    tag_counter: dict[str, int] = {}
    for row in conn.execute("SELECT tags_json FROM platforms").fetchall():
        try:
            tags = json.loads(row["tags_json"]) if row["tags_json"] else []
        except (TypeError, ValueError):
            tags = []
        for tag in tags if isinstance(tags, list) else []:
            tag_counter[str(tag)] = tag_counter.get(str(tag), 0) + 1
    tags = [
        {"tag": tag, "platform_count": count}
        for tag, count in sorted(tag_counter.items(), key=lambda kv: (-kv[1], kv[0]))
    ]

    conn.close()
    return {
        "year_range": {
            "earliest_entered": year_range["earliest"],
            "latest": year_range["latest"],
        },
        "categories": categories,
        "subcategories": subcategories,
        "countries": countries,
        "statuses": statuses,
        "conflicts": conflicts,
        "eras": eras,
        "role_types": role_types,
        "tags": tags,
    }


def get_timeline(
    category: Optional[str] = None,
    era: Optional[str] = None,
    role_type: Optional[str] = None,
) -> dict:
    """Dated platform events for the historical timeline.

    Each platform is dated by service entry when known, otherwise by its
    projected service entry, otherwise by first flight/launch year.
    """
    conn = get_connection()
    conditions: list[str] = []
    params: list[Any] = []
    if category:
        conditions.append("p.category_id = ?")
        params.append(category)
    if era:
        conditions.append("p.era_id = ?")
        params.append(era)
    if role_type:
        conditions.append("p.role_type = ?")
        params.append(role_type)
    where_clause = " AND ".join(conditions) if conditions else "1=1"

    rows = conn.execute(
        f"""SELECT p.platform_id, p.common_name, p.official_designation, p.category_id, p.subcategory_id,
                   p.country_of_origin, p.manufacturer, p.status_id, p.role_type, p.era_id,
                   p.entered_service_year, p.expected_service_year, p.retired_year, p.first_flight_year,
                   p.description, p.tags_json
            FROM platforms p
            WHERE {where_clause}
            ORDER BY COALESCE(p.entered_service_year, p.expected_service_year, p.first_flight_year) ASC,
                     p.common_name ASC""",
        params,
    ).fetchall()

    events: list[dict] = []
    undated = 0
    for row in rows:
        record = serialize_platform(row)
        if record["entered_service_year"] is not None:
            year, basis = record["entered_service_year"], "entered_service"
        elif record["expected_service_year"] is not None:
            year, basis = record["expected_service_year"], "expected_service"
        elif record["first_flight_year"] is not None:
            year, basis = record["first_flight_year"], "first_flight"
        else:
            undated += 1
            continue
        events.append({
            "year": year,
            "basis": basis,
            "platform_id": record["platform_id"],
            "common_name": record["common_name"],
            "category_id": record["category_id"],
            "subcategory_id": record["subcategory_id"],
            "country_of_origin": record["country_of_origin"],
            "manufacturer": record["manufacturer"],
            "status_id": record["status_id"],
            "role_type": record["role_type"],
            "era_id": record["era_id"],
            "retired_year": record["retired_year"],
            "description": record["description"],
            "tags": record["tags"],
        })

    conn.close()
    return {
        "count": len(events),
        "undated_count": undated,
        "earliest_year": events[0]["year"] if events else None,
        "latest_year": events[-1]["year"] if events else None,
        "events": events,
    }


def get_coverage() -> dict:
    """Measured coverage against the documented scope contract.

    Every value is computed from the database so published scope claims match
    the shipped dataset exactly.
    """
    conn = get_connection()

    total = conn.execute("SELECT COUNT(*) FROM platforms").fetchone()[0]

    earliest_row = conn.execute(
        """SELECT platform_id, common_name, entered_service_year FROM platforms
           WHERE entered_service_year IS NOT NULL
           ORDER BY entered_service_year ASC, common_name ASC LIMIT 1"""
    ).fetchone()
    latest_row = conn.execute(
        """SELECT platform_id, common_name,
                  COALESCE(entered_service_year, expected_service_year) AS year
           FROM platforms WHERE COALESCE(entered_service_year, expected_service_year) IS NOT NULL
           ORDER BY year DESC, common_name ASC LIMIT 1"""
    ).fetchone()

    # Domain x era matrix
    eras = conn.execute("SELECT era_id, era_name, start_year, end_year FROM eras ORDER BY start_year").fetchall()
    categories = conn.execute("SELECT category_id, category_name FROM categories ORDER BY category_id").fetchall()
    matrix_rows = conn.execute(
        "SELECT category_id, era_id, COUNT(*) AS cnt FROM platforms GROUP BY category_id, era_id"
    ).fetchall()
    matrix: dict[str, dict[str, int]] = {c["category_id"]: {} for c in categories}
    for r in matrix_rows:
        matrix.setdefault(r["category_id"], {})[r["era_id"]] = r["cnt"]

    era_coverage = []
    for era in eras:
        counts = {c["category_id"]: matrix.get(c["category_id"], {}).get(era["era_id"], 0) for c in categories}
        era_total = sum(counts.values())
        era_coverage.append({
            "era_id": era["era_id"],
            "era_name": era["era_name"],
            "start_year": era["start_year"],
            "end_year": era["end_year"],
            "platform_count": era_total,
            "domains": counts,
            "domains_present": [d for d, n in counts.items() if n > 0],
            "meets_era_floor": era_total > 0,
        })

    domain_coverage = []
    for c in categories:
        d_counts = matrix.get(c["category_id"], {})
        domain_coverage.append({
            "category_id": c["category_id"],
            "category_name": c["category_name"],
            "platform_count": sum(d_counts.values()),
            "eras_present": [e["era_id"] for e in eras if d_counts.get(e["era_id"], 0) > 0],
        })

    era_counts = {e["era_id"]: e["platform_count"] for e in era_coverage}
    pre_1946 = sum(
        e["platform_count"] for e in era_coverage
        if e["end_year"] is not None and e["end_year"] <= 1945
    )

    country_rows = conn.execute(
        "SELECT country_of_origin, COUNT(*) AS cnt FROM platforms GROUP BY country_of_origin"
    ).fetchall()
    total_countries = len(country_rows)
    non_us = sum(r["cnt"] for r in country_rows if r["country_of_origin"] != "US")

    # Source metrics
    sources_total = conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0]
    distinct_urls = conn.execute("SELECT COUNT(DISTINCT source_url) FROM sources").fetchone()[0]
    hosts: dict[str, int] = {}
    for row in conn.execute("SELECT source_url FROM sources").fetchall():
        host = urlparse(row["source_url"] or "").netloc.lower().removeprefix("www.")
        if host:
            hosts[host] = hosts.get(host, 0) + 1
    reliability = {
        r["reliability_rating"] or "unspecified": r["cnt"]
        for r in conn.execute("SELECT reliability_rating, COUNT(*) AS cnt FROM sources GROUP BY reliability_rating").fetchall()
    }
    source_dist = [
        dict(r) for r in conn.execute(
            """SELECT s.platform_id, COUNT(*) AS cnt FROM sources s
               GROUP BY s.platform_id ORDER BY cnt DESC, s.platform_id"""
        ).fetchall()
    ]
    min_sources = min((r["cnt"] for r in source_dist), default=0)
    platforms_2plus = sum(1 for r in source_dist if r["cnt"] >= 2)
    platforms_3plus = sum(1 for r in source_dist if r["cnt"] >= 3)
    platforms_without_sources = total - len(source_dist)

    cost_count = conn.execute(
        "SELECT COUNT(*) FROM economics WHERE unit_cost_usd IS NOT NULL"
    ).fetchone()[0]

    tags_rows = conn.execute("SELECT tags_json FROM platforms").fetchall()
    tagged = 0
    for row in tags_rows:
        try:
            tags = json.loads(row["tags_json"]) if row["tags_json"] else []
        except (TypeError, ValueError):
            tags = []
        if isinstance(tags, list) and tags:
            tagged += 1

    status_counts = {
        r["status_id"]: r["cnt"]
        for r in conn.execute("SELECT status_id, COUNT(*) AS cnt FROM platforms GROUP BY status_id").fetchall()
    }
    future_expected = conn.execute(
        "SELECT COUNT(*) FROM platforms WHERE expected_service_year IS NOT NULL "
        "AND expected_service_year > CAST(strftime('%Y', 'now') AS INTEGER)"
    ).fetchone()[0]

    conn.close()

    return {
        "total_platforms": total,
        "date_range": {
            "earliest_entered_service": (
                dict(earliest_row) if earliest_row else None
            ),
            "latest_active_or_projected": (
                {"platform_id": latest_row["platform_id"], "common_name": latest_row["common_name"], "year": latest_row["year"]}
                if latest_row else None
            ),
        },
        "domain_coverage": domain_coverage,
        "era_coverage": era_coverage,
        "pre_1946_platforms": pre_1946,
        "era_counts": era_counts,
        "geography": {
            "distinct_origin_countries": total_countries,
            "us_platforms": total - non_us,
            "non_us_platforms": non_us,
            "non_us_share": round(non_us / total, 3) if total else 0.0,
        },
        "sources": {
            "total_citations": sources_total,
            "distinct_urls": distinct_urls,
            "platforms_with_citations": len(source_dist),
            "platforms_without_citations": platforms_without_sources,
            "platforms_with_2plus": platforms_2plus,
            "platforms_with_3plus": platforms_3plus,
            "min_per_platform": min_sources,
            "average_per_platform": round(sources_total / total, 2) if total else 0.0,
            "distinct_hosts": len(hosts),
            "top_hosts": [
                {"host": h, "count": n}
                for h, n in sorted(hosts.items(), key=lambda kv: (-kv[1], kv[0]))[:15]
            ],
            "by_reliability": reliability,
        },
        "data_quality": {
            "platforms_with_unit_cost": cost_count,
            "platforms_with_tags": tagged,
            "average_tags": round(
                sum(len(json.loads(r["tags_json"])) if r["tags_json"] else 0 for r in tags_rows) / total, 2
            ) if total else 0.0,
            "status_counts": status_counts,
            "platforms_with_future_expected_year": future_expected,
        },
        "scope_statement": (
            f"Documented scope: {total} curated platforms entering service between "
            f"{earliest_row['entered_service_year'] if earliest_row else 'n/a'} and the present, "
            "spanning air, land, sea, and munition domains across seven historical eras. "
            "This is a curated representative dataset, not a complete census of all military hardware."
        ),
    }


def get_lenses() -> dict:
    """Curated entry points for each audience: game dev, historian, curious, researcher."""
    conn = get_connection()

    def names_for(ids: list[str]) -> list[dict]:
        if not ids:
            return []
        placeholders = ",".join("?" for _ in ids)
        rows = conn.execute(
            f"""SELECT platform_id, common_name, category_id, country_of_origin,
                       entered_service_year, expected_service_year, description
                FROM platforms WHERE platform_id IN ({placeholders})""",
            ids,
        ).fetchall()
        by_id = {r["platform_id"]: dict(r) for r in rows}
        return [by_id[i] for i in ids if i in by_id]

    def ids_matching(clause: str, params: list[Any], limit: int = 6) -> list[str]:
        rows = conn.execute(
            f"SELECT platform_id FROM platforms p WHERE {clause} ORDER BY p.common_name LIMIT ?",
            params + [limit],
        ).fetchall()
        return [r["platform_id"] for r in rows]

    total = conn.execute("SELECT COUNT(*) FROM platforms").fetchone()[0]
    sources_total = conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0]

    # Game dev: two recognizable, well-documented systems per domain
    icon_tags = {
        "air": ["fifth-generation", "stealth", "strategic-bomber"],
        "land": ["main-battle-tank", "mbt", "ifv"],
        "sea": ["carrier", "aircraft-carrier", "destroyer"],
        "munition": ["cruise-missile", "ballistic-missile", "sam-missile"],
    }
    game_dev_ids: list[str] = []
    for category, tags in icon_tags.items():
        tag_clause = " OR ".join("p.tags_json LIKE ?" for _ in tags)
        rows = conn.execute(
            f"""SELECT p.platform_id FROM platforms p
                WHERE p.category_id = ? AND p.entered_service_year IS NOT NULL
                ORDER BY (CASE WHEN ({tag_clause}) THEN 0 ELSE 1 END),
                         (SELECT COUNT(*) FROM sources s WHERE s.platform_id = p.platform_id) DESC,
                         COALESCE(p.units_built, 0) DESC, p.common_name ASC
                LIMIT 2""",
            [category] + [f'%"{t}"%' for t in tags],
        ).fetchall()
        game_dev_ids.extend(r["platform_id"] for r in rows)

    # Historian: earliest systems plus one anchor from each early era
    historian_ids: list[str] = []
    for era in ["pioneer", "wwi", "interwar", "wwii"]:
        historian_ids.extend(ids_matching("p.era_id = ?", [era], 2))
    historian_ids = historian_ids[:8]

    # Curious: superlatives computed from data
    oldest_rows = conn.execute(
        "SELECT platform_id FROM platforms WHERE entered_service_year IS NOT NULL ORDER BY entered_service_year ASC, common_name LIMIT 3"
    ).fetchall()
    most_built = conn.execute(
        "SELECT platform_id FROM platforms WHERE units_built IS NOT NULL ORDER BY units_built DESC, common_name LIMIT 3"
    ).fetchall()
    newest = conn.execute(
        "SELECT platform_id FROM platforms WHERE entered_service_year IS NOT NULL ORDER BY entered_service_year DESC, common_name LIMIT 2"
    ).fetchall()
    curious_ids = list(dict.fromkeys(
        [r["platform_id"] for r in oldest_rows]
        + [r["platform_id"] for r in most_built]
        + [r["platform_id"] for r in newest]
    ))[:8]

    # Researcher: most-cited platforms + multi-source exemplars
    cited = conn.execute(
        """SELECT platform_id FROM sources GROUP BY platform_id
           ORDER BY COUNT(*) DESC, platform_id LIMIT 6"""
    ).fetchall()
    research_ids = [r["platform_id"] for r in cited]

    era_count = conn.execute("SELECT COUNT(*) FROM eras").fetchone()[0]
    conflict_count = conn.execute("SELECT COUNT(*) FROM conflicts").fetchone()[0]
    country_count = conn.execute("SELECT COUNT(DISTINCT country_of_origin) FROM platforms").fetchone()[0]
    min_year = conn.execute("SELECT MIN(entered_service_year) FROM platforms").fetchone()[0]

    result = {
        "count": 4,
        "lenses": [
            {
                "id": "game-dev",
                "title": "Game Developer",
                "subtitle": "Balanced rosters with structured specs",
                "description": (
                    "Use category, era, and role filters to assemble unit rosters. Every entry carries "
                    "structured specifications, armaments, operators, and status data ready for import."
                ),
                "stats": [
                    {"label": "Indexed platforms", "value": total},
                    {"label": "Categories", "value": 4},
                    {"label": "Historical eras", "value": era_count},
                ],
                "featured": names_for(game_dev_ids),
                "queries": [
                    {"label": "All air platforms", "endpoint": "/api/v1/platforms?category=air&limit=100"},
                    {"label": "Cold War systems", "endpoint": "/api/v1/platforms?era=cold-war&limit=100"},
                    {"label": "Full dataset export", "endpoint": "/api/v1/platforms?limit=500"},
                ],
            },
            {
                "id": "historian",
                "title": "Historian",
                "subtitle": "Dated lineage from 1903 to today",
                "description": (
                    "Trace service-entry dates, retirements, conflicts, and operators across seven eras. "
                    "Each era is anchored by cited systems from the air, land, sea, and munition domains."
                ),
                "stats": [
                    {"label": "Earliest service entry", "value": min_year},
                    {"label": "Historical eras", "value": era_count},
                    {"label": "Tracked conflicts", "value": conflict_count},
                ],
                "featured": names_for(historian_ids),
                "queries": [
                    {"label": "Timeline (all dates)", "endpoint": "/api/v1/timeline"},
                    {"label": "World War II systems", "endpoint": "/api/v1/platforms?era=wwii&limit=100"},
                    {"label": "Coverage contract", "endpoint": "/api/v1/coverage"},
                ],
            },
            {
                "id": "curious",
                "title": "Curious Reader",
                "subtitle": "Plain-language stories behind the hardware",
                "description": (
                    "Start from the oldest, newest, and most-produced systems, then browse by era, "
                    "country, or tag. Every platform cites at least two public sources."
                ),
                "stats": [
                    {"label": "Platforms to explore", "value": total},
                    {"label": "Origin countries", "value": country_count},
                    {"label": "Source citations", "value": sources_total},
                ],
                "featured": names_for(curious_ids),
                "queries": [
                    {"label": "Browse everything", "endpoint": "/api/v1/platforms?limit=50"},
                    {"label": "Stealth aircraft", "endpoint": "/api/v1/platforms?tag=stealth&limit=50"},
                    {"label": "Facets and tags", "endpoint": "/api/v1/facets"},
                ],
            },
            {
                "id": "researcher",
                "title": "Military Researcher",
                "subtitle": "Cited records and reproducible exports",
                "description": (
                    "Audit every claim against its sources, filter by conflict or manufacturer, compare "
                    "platforms side by side, and pull the same data from SQL, CSV, or JSON."
                ),
                "stats": [
                    {"label": "Source citations", "value": sources_total},
                    {"label": "Citations per platform", "value": round(sources_total / total, 2) if total else 0.0},
                    {"label": "Origin countries", "value": country_count},
                ],
                "featured": names_for(research_ids),
                "queries": [
                    {"label": "Coverage and data quality", "endpoint": "/api/v1/coverage"},
                    {"label": "Manufacturers", "endpoint": "/api/v1/manufacturers"},
                    {"label": "Conflicts", "endpoint": "/api/v1/conflicts"},
                ],
            },
        ],
    }
    conn.close()
    return result
