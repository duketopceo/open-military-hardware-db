"""
Export military hardware data to CSV, JSON, and SQL dump formats.
Reads from the master JSON dataset and produces all output formats.
"""

import csv
import json
import logging
import sqlite3
from pathlib import Path
from datetime import datetime

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).parent.parent.parent
DATA_DIR = PROJECT_ROOT / "data"
SCHEMA_DIR = PROJECT_ROOT / "schemas"


def load_dataset(json_path: Path) -> list[dict]:
    """Load the master JSON dataset."""
    with open(json_path, encoding="utf-8") as f:
        return json.load(f)


# ── JSON Export ────────────────────────────────────────────────────────

def export_json(platforms: list[dict], output_path: Path):
    """Export platforms as pretty-printed JSON."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(platforms, f, indent=2, ensure_ascii=False, default=str)
    logger.info(f"Exported {len(platforms)} platforms to {output_path}")


# ── CSV Export ─────────────────────────────────────────────────────────

def flatten_platform(p: dict) -> dict:
    """Flatten a nested platform dict into a single-level dict for CSV."""
    flat = {
        "platform_id": p.get("platform_id"),
        "common_name": p.get("common_name"),
        "official_designation": p.get("official_designation"),
        "nato_reporting_name": p.get("nato_reporting_name"),
        "category_id": p.get("category_id"),
        "subcategory_id": p.get("subcategory_id"),
        "manufacturer": p.get("manufacturer"),
        "country_of_origin": p.get("country_of_origin"),
        "development_start_year": p.get("development_start_year"),
        "first_flight_year": p.get("first_flight_year"),
        "entered_service_year": p.get("entered_service_year"),
        "production_start_year": p.get("production_start_year"),
        "production_end_year": p.get("production_end_year"),
        "units_built": p.get("units_built"),
        "units_built_approx": p.get("units_built_approx", False),
        "retired_year": p.get("retired_year"),
        "expected_service_year": p.get("expected_service_year"),
        "status_id": p.get("status_id"),
        "role_type": p.get("role_type"),
        "era_id": p.get("era_id"),
        "tags": ";".join(p.get("tags") or []),
        "data_notes": p.get("data_notes"),
        "description": (p.get("description") or "")[:200],  # Truncate for CSV
    }

    # Flatten specifications
    specs = p.get("specifications", {})
    for key, val in specs.items():
        flat[f"spec_{key}"] = val

    # Flatten economics
    econ = p.get("economics", {})
    for key, val in econ.items():
        flat[f"econ_{key}"] = val

    # Operators as comma-separated country codes
    operators = p.get("operators", [])
    flat["operator_countries"] = ", ".join(
        op.get("country_code", "") for op in operators
    )
    flat["total_operators"] = len(operators)

    # Conflicts as comma-separated names
    conflicts = p.get("conflicts", [])
    flat["conflicts_list"] = ", ".join(
        c.get("conflict_id", "") for c in conflicts
    )

    # Source count
    flat["source_count"] = len(p.get("sources", []))

    # Primary image URL
    media = p.get("media", [])
    if media:
        flat["primary_image_url"] = media[0].get("url", "")
    else:
        flat["primary_image_url"] = ""

    return flat


def export_csv(platforms: list[dict], output_path: Path):
    """Export platforms as a flat CSV file."""
    if not platforms:
        logger.warning("No platforms to export")
        return

    flat_data = [flatten_platform(p) for p in platforms]

    # Collect all possible columns
    all_keys = set()
    for row in flat_data:
        all_keys.update(row.keys())

    # Sort columns logically
    priority_cols = [
        "platform_id", "common_name", "official_designation", "category_id",
        "subcategory_id", "manufacturer", "country_of_origin", "status_id",
        "role_type", "era_id", "entered_service_year", "retired_year",
        "expected_service_year", "units_built", "tags",
    ]
    other_cols = sorted(all_keys - set(priority_cols))
    columns = [c for c in priority_cols if c in all_keys] + other_cols

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(flat_data)

    logger.info(f"Exported {len(flat_data)} platforms to {output_path}")


# ── SQL Dump Export ────────────────────────────────────────────────────

def export_sql_dump(platforms: list[dict], output_dir: Path):
    """
    Create a SQLite database and export as SQL dump.
    Produces both the .db file and a .sql text dump.
    """
    db_path = output_dir / "military_hardware.db"
    sql_path = output_dir / "military_hardware_dump.sql"
    output_dir.mkdir(parents=True, exist_ok=True)

    # Remove existing DB
    if db_path.exists():
        db_path.unlink()

    conn = sqlite3.connect(str(db_path))
    cursor = conn.cursor()

    # Execute schema creation
    schema_files = ["001_create_tables.sql", "002_create_indexes.sql", "003_seed_enums.sql"]
    for schema_file in schema_files:
        schema_path = SCHEMA_DIR / schema_file
        if schema_path.exists():
            sql = schema_path.read_text()
            cursor.executescript(sql)
            logger.info(f"Executed {schema_file}")

    # Insert platform data
    for p in platforms:
        _insert_platform(cursor, p)

    conn.commit()

    fk_issues = conn.execute("PRAGMA foreign_key_check").fetchall()
    if fk_issues:
        conn.close()
        raise ValueError(f"Foreign key violations during export: {fk_issues[:10]}")
    db_count = conn.execute("SELECT COUNT(*) FROM platforms").fetchone()[0]
    if db_count != len(platforms):
        conn.close()
        raise ValueError(f"Platform count mismatch: exported {db_count} of {len(platforms)}")

    # Generate SQL text dump
    with open(sql_path, "w", encoding="utf-8") as f:
        f.write(f"-- Military Hardware Database SQL Dump\n")
        f.write(f"-- Generated: {datetime.now().isoformat()}\n")
        f.write(f"-- Platforms: {len(platforms)}\n\n")
        for line in conn.iterdump():
            f.write(f"{line}\n")

    conn.close()
    logger.info(f"Exported SQLite DB to {db_path}")
    logger.info(f"Exported SQL dump to {sql_path}")


def _table_columns(cursor, table: str) -> set[str]:
    """Return the insertable column names for a table (excluding surrogate keys)."""
    excluded = {"spec_id", "econ_id", "platform_id"}
    return {
        row[1]
        for row in cursor.execute(f"PRAGMA table_info({table})").fetchall()
        if row[1] not in excluded
    }


def _insert_platform(cursor, p: dict):
    """Insert a single platform and its related records into SQLite."""
    # Main platform record
    cursor.execute(
        """INSERT OR REPLACE INTO platforms
        (platform_id, common_name, official_designation, nato_reporting_name,
         category_id, subcategory_id, manufacturer, country_of_origin,
         development_start_year, first_flight_year, entered_service_year,
         production_start_year, production_end_year, units_built, units_built_approx,
         retired_year, expected_service_year, status_id, role_type, era_id,
         tags_json, data_notes, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            p.get("platform_id"),
            p.get("common_name"),
            p.get("official_designation"),
            p.get("nato_reporting_name"),
            p.get("category_id"),
            p.get("subcategory_id"),
            p.get("manufacturer"),
            p.get("country_of_origin"),
            p.get("development_start_year"),
            p.get("first_flight_year"),
            p.get("entered_service_year"),
            p.get("production_start_year"),
            p.get("production_end_year"),
            p.get("units_built"),
            p.get("units_built_approx", False),
            p.get("retired_year"),
            p.get("expected_service_year"),
            p.get("status_id"),
            p.get("role_type"),
            p.get("era_id"),
            json.dumps(p.get("tags") or []),
            p.get("data_notes"),
            p.get("description"),
        ),
    )

    pid = p.get("platform_id")

    # Specifications — only columns present in the relational schema are inserted;
    # unknown keys are surfaced as a warning instead of failing the whole export.
    spec_columns = _table_columns(cursor, "specifications")
    specs = {k: v for k, v in p.get("specifications", {}).items() if k in spec_columns}
    unknown_specs = set(p.get("specifications", {})) - spec_columns
    if unknown_specs:
        logger.warning("%s: dropping unknown specification keys %s", pid, sorted(unknown_specs))
    if specs:
        cols = list(specs.keys())
        vals = [specs[c] for c in cols]
        cols_str = ", ".join(cols)
        placeholders = ", ".join(["?"] * len(cols))
        cursor.execute(
            f"INSERT OR REPLACE INTO specifications (platform_id, {cols_str}) VALUES (?, {placeholders})",
            [pid] + vals,
        )

    # Economics — same column filtering as specifications.
    econ_columns = _table_columns(cursor, "economics")
    econ = {k: v for k, v in p.get("economics", {}).items() if k in econ_columns}
    unknown_econ = set(p.get("economics", {})) - econ_columns
    if unknown_econ:
        logger.warning("%s: dropping unknown economics keys %s", pid, sorted(unknown_econ))
    if econ:
        cols = list(econ.keys())
        vals = [econ[c] for c in cols]
        cols_str = ", ".join(cols)
        placeholders = ", ".join(["?"] * len(cols))
        cursor.execute(
            f"INSERT OR REPLACE INTO economics (platform_id, {cols_str}) VALUES (?, {placeholders})",
            [pid] + vals,
        )

    # Armaments
    for arm in p.get("armaments", []):
        cursor.execute(
            """INSERT INTO armaments
            (platform_id, weapon_name, weapon_type, caliber_mm, quantity, linked_munition_id, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                pid,
                arm.get("weapon_name"),
                arm.get("weapon_type"),
                arm.get("caliber_mm"),
                arm.get("quantity"),
                arm.get("linked_munition_id"),
                arm.get("notes"),
            ),
        )

    # Operators
    for op in p.get("operators", []):
        cursor.execute(
            """INSERT OR REPLACE INTO operators
            (platform_id, country_code, quantity, quantity_approx,
             service_entry_year, retirement_year, variant, branch, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                pid,
                op.get("country_code"),
                op.get("quantity"),
                op.get("quantity_approx", False),
                op.get("service_entry_year"),
                op.get("retirement_year"),
                op.get("variant"),
                op.get("branch"),
                op.get("notes"),
            ),
        )

    # Conflicts
    for conf in p.get("conflicts", []):
        cursor.execute(
            """INSERT OR REPLACE INTO platform_conflicts
            (platform_id, conflict_id, role, units_deployed, losses, kills, notes, source_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                pid,
                conf.get("conflict_id"),
                conf.get("role"),
                conf.get("units_deployed"),
                conf.get("losses"),
                conf.get("kills"),
                conf.get("notes"),
                conf.get("source_url"),
            ),
        )

    # Media
    for med in p.get("media", []):
        cursor.execute(
            """INSERT INTO media
            (platform_id, media_type, media_subtype, url, caption, attribution, license)
            VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                pid,
                med.get("media_type"),
                med.get("media_subtype"),
                med.get("url"),
                med.get("caption"),
                med.get("attribution"),
                med.get("license"),
            ),
        )

    # Sources
    for src in p.get("sources", []):
        cursor.execute(
            """INSERT INTO sources
            (platform_id, source_name, source_url, access_date,
             data_fields_sourced, reliability_rating, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                pid,
                src.get("source_name"),
                src.get("source_url"),
                src.get("access_date"),
                src.get("data_fields_sourced"),
                src.get("reliability_rating"),
                src.get("notes"),
            ),
        )


# ── Main entry point ──────────────────────────────────────────────────

def _load_sipri_tables() -> None:
    """Populate the SIPRI reference tables in the freshly rebuilt SQLite database.

    export_sql_dump recreates the database from scratch, so the SIPRI import
    must run after it. The migration is idempotent on a new database.
    """
    import importlib.util

    migration_path = PROJECT_ROOT / "data" / "migrations" / "v3_0_sipri_integration.py"
    spec = importlib.util.spec_from_file_location("v3_0_sipri_integration", migration_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Cannot load SIPRI migration from {migration_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.run()


def export_all(json_input_path: Path, output_dir: Path = DATA_DIR):
    """Run all exports from a master JSON file."""
    platforms = load_dataset(json_input_path)
    logger.info(f"Loaded {len(platforms)} platforms from {json_input_path}")

    export_json(platforms, output_dir / "json" / "platforms.json")
    export_csv(platforms, output_dir / "csv" / "platforms.csv")
    export_sql_dump(platforms, output_dir / "sql")
    _load_sipri_tables()

    logger.info("All exports complete")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    import sys

    if len(sys.argv) > 1:
        input_path = Path(sys.argv[1])
    else:
        input_path = DATA_DIR / "json" / "platforms.json"

    export_all(input_path)
