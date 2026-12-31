"""
V4.0 tests: historical dataset coverage, citation contract, taxonomy,
timeline, lenses, facets, and new query filters.
"""
import sqlite3
from pathlib import Path
from urllib.parse import urlparse

import pytest

DB_PATH = Path(__file__).parent.parent / "data" / "sql" / "military_hardware.db"


@pytest.fixture(scope="module")
def conn():
    connection = sqlite3.connect(str(DB_PATH))
    connection.row_factory = sqlite3.Row
    yield connection
    connection.close()


# ── Data contract ────────────────────────────────────────────────────────────

class TestV4DataContract:
    def test_minimum_dataset_size(self, conn):
        total = conn.execute("SELECT COUNT(*) FROM platforms").fetchone()[0]
        assert total >= 280

    def test_every_platform_has_valid_era(self, conn):
        invalid = conn.execute(
            """SELECT platform_id FROM platforms
               WHERE era_id IS NULL
                  OR era_id NOT IN (SELECT era_id FROM eras)"""
        ).fetchall()
        assert invalid == []

    def test_every_platform_has_valid_role_type(self, conn):
        invalid = conn.execute(
            """SELECT platform_id FROM platforms
               WHERE role_type IS NULL
                  OR role_type NOT IN (SELECT role_type_id FROM role_types)"""
        ).fetchall()
        assert invalid == []

    def test_every_platform_has_at_least_two_https_sources(self, conn):
        rows = conn.execute(
            """SELECT p.platform_id, COUNT(s.source_id) AS n,
                      SUM(CASE WHEN s.source_url LIKE 'https://%' THEN 1 ELSE 0 END) AS https_n
               FROM platforms p LEFT JOIN sources s ON s.platform_id = p.platform_id
               GROUP BY p.platform_id"""
        ).fetchall()
        assert len(rows) > 0
        for row in rows:
            assert row["n"] >= 2, f"{row['platform_id']} has {row['n']} sources"
            assert row["https_n"] == row["n"], f"{row['platform_id']} has non-https sources"

    def test_every_platform_has_tags(self, conn):
        for row in conn.execute("SELECT platform_id, tags_json FROM platforms").fetchall():
            assert row["tags_json"], row["platform_id"]
            assert row["tags_json"] != "[]", row["platform_id"]

    def test_source_urls_are_absolute_and_public(self, conn):
        for row in conn.execute("SELECT platform_id, source_url FROM sources").fetchall():
            url = row["source_url"] or ""
            parsed = urlparse(url)
            assert parsed.scheme in ("http", "https"), f"{row['platform_id']}: {url}"
            assert parsed.netloc, f"{row['platform_id']}: {url}"

    def test_historical_depth(self, conn):
        earliest = conn.execute("SELECT MIN(entered_service_year) FROM platforms").fetchone()[0]
        assert earliest is not None and earliest <= 1910
        pre_1946 = conn.execute(
            "SELECT COUNT(*) FROM platforms WHERE entered_service_year IS NOT NULL AND entered_service_year <= 1945"
        ).fetchone()[0]
        assert pre_1946 >= 50

    def test_no_impossible_service_years(self, conn):
        rows = conn.execute(
            "SELECT platform_id, entered_service_year, retired_year, expected_service_year FROM platforms"
        ).fetchall()
        for row in rows:
            if row["entered_service_year"] is not None:
                assert 1900 <= row["entered_service_year"] <= 2035, row["platform_id"]
            if row["entered_service_year"] is not None and row["retired_year"] is not None:
                assert row["retired_year"] >= row["entered_service_year"], row["platform_id"]
            if row["retired_year"] is not None:
                assert row["retired_year"] <= 2035, row["platform_id"]

    def test_retired_platforms_are_marked_retired(self, conn):
        bad = conn.execute(
            """SELECT platform_id FROM platforms
               WHERE retired_year IS NOT NULL AND status_id != 'retired'"""
        ).fetchall()
        assert bad == []

    def test_all_four_domains_and_seven_eras_populated(self, conn):
        for category in ("air", "land", "sea", "munition"):
            count = conn.execute(
                "SELECT COUNT(*) FROM platforms WHERE category_id = ?", (category,)
            ).fetchone()[0]
            assert count >= 20, f"domain {category} has only {count}"
        for era in ("pioneer", "wwi", "interwar", "wwii", "cold-war", "post-cold-war", "modern"):
            count = conn.execute(
                "SELECT COUNT(*) FROM platforms WHERE era_id = ?", (era,)
            ).fetchone()[0]
            assert count >= 5, f"era {era} has only {count}"

    def test_four_domains_span_four_distinct_eras(self, conn):
        rows = conn.execute(
            "SELECT category_id, COUNT(DISTINCT era_id) AS eras FROM platforms GROUP BY category_id"
        ).fetchall()
        by_cat = {r["category_id"]: r["eras"] for r in rows}
        for category in ("air", "land", "sea", "munition"):
            assert by_cat.get(category, 0) >= 4, f"{category} spans {by_cat.get(category)} eras"

    def test_tags_are_lowercase_tokens(self, conn):
        import json

        for row in conn.execute("SELECT platform_id, tags_json FROM platforms").fetchall():
            tags = json.loads(row["tags_json"])
            assert isinstance(tags, list)
            for tag in tags:
                assert tag == tag.lower().strip(), f"{row['platform_id']} tag {tag!r}"
                assert " " not in tag or "-" in tag, f"{row['platform_id']} tag {tag!r}"


# ── API: filters ─────────────────────────────────────────────────────────────

class TestV4Filters:
    def test_filter_by_era(self, client):
        data = client.get("/api/v1/platforms?era=wwii&limit=500").json()
        assert data["total"] >= 20
        assert all(p["era_id"] == "wwii" for p in data["platforms"])

    def test_filter_by_tag(self, client):
        data = client.get("/api/v1/platforms?tag=stealth&limit=500").json()
        assert data["total"] > 0
        assert all("stealth" in p["tags"] for p in data["platforms"])

    def test_combined_filters(self, client):
        data = client.get("/api/v1/platforms?category=air&era=cold-war&role_type=offensive&limit=500").json()
        for p in data["platforms"]:
            assert p["category_id"] == "air"
            assert p["era_id"] == "cold-war"
            assert p["role_type"] == "offensive"

    def test_has_sources_true_returns_all_cited(self, client):
        data = client.get("/api/v1/platforms?has_sources=true&limit=500").json()
        stats = client.get("/api/v1/stats").json()
        assert data["total"] == stats["platforms_count"]

    def test_has_sources_false_empty(self, client):
        data = client.get("/api/v1/platforms?has_sources=false&limit=5").json()
        assert data["total"] == 0

    def test_sort_by_retired_year(self, client):
        data = client.get("/api/v1/platforms?sort_by=retired_year&sort_order=desc&limit=5").json()
        years = [p["retired_year"] for p in data["platforms"] if p["retired_year"] is not None]
        assert years == sorted(years, reverse=True)

    def test_invalid_sort_falls_back(self, client):
        resp = client.get("/api/v1/platforms?sort_by=drop_table;--")
        assert resp.status_code == 200

    def test_limit_over_500_rejected(self, client):
        assert client.get("/api/v1/platforms?limit=501").status_code == 422

    def test_tag_injection_is_parameterized(self, client):
        resp = client.get("/api/v1/platforms?tag=%22%20OR%201%3D1--")
        assert resp.status_code == 200
        assert resp.json()["total"] == 0

    def test_platform_detail_exposes_v4_fields(self, client):
        data = client.get("/api/v1/platforms/m1903-springfield").json()
        assert data["role_type"] in ("offensive", "defensive", "dual", "support", "intelligence")
        assert data["era_id"] == "pioneer"
        assert isinstance(data["tags"], list) and data["tags"]
        assert len(data["sources"]) >= 2

    def test_every_platform_list_has_tags_list(self, client):
        data = client.get("/api/v1/platforms?limit=500").json()
        assert data["total"] == len(data["platforms"])
        assert all(isinstance(p["tags"], list) and p["tags"] for p in data["platforms"])


# ── API: coverage ────────────────────────────────────────────────────────────

class TestCoverage:
    def test_coverage_totals_match_stats(self, client):
        coverage = client.get("/api/v1/coverage").json()
        stats = client.get("/api/v1/stats").json()
        assert coverage["total_platforms"] == stats["platforms_count"]

    def test_coverage_source_contract(self, client):
        sources = client.get("/api/v1/coverage").json()["sources"]
        assert sources["platforms_without_citations"] == 0
        assert sources["min_per_platform"] >= 2
        assert sources["platforms_with_2plus"] == client.get("/api/v1/coverage").json()["total_platforms"]

    def test_coverage_eras_all_meet_floor(self, client):
        eras = client.get("/api/v1/coverage").json()["era_coverage"]
        assert len(eras) == 7
        assert all(e["meets_era_floor"] for e in eras)

    def test_coverage_scope_statement_is_live(self, client):
        coverage = client.get("/api/v1/coverage").json()
        assert str(coverage["total_platforms"]) in coverage["scope_statement"]
        assert "not a complete census" in coverage["scope_statement"]

    def test_coverage_era_counts_sum_to_total(self, client):
        coverage = client.get("/api/v1/coverage").json()
        assert sum(coverage["era_counts"].values()) == coverage["total_platforms"]


# ── API: timeline ────────────────────────────────────────────────────────────

class TestTimeline:
    def test_timeline_ordered_ascending(self, client):
        data = client.get("/api/v1/timeline").json()
        years = [e["year"] for e in data["events"]]
        assert years == sorted(years)
        assert data["count"] == len(data["events"])

    def test_timeline_starts_in_early_1900s(self, client):
        data = client.get("/api/v1/timeline").json()
        assert data["earliest_year"] <= 1910
        assert data["latest_year"] >= 2025

    def test_timeline_filter_by_category(self, client):
        data = client.get("/api/v1/timeline?category=air").json()
        assert data["count"] > 0
        assert all(e["category_id"] == "air" for e in data["events"])

    def test_timeline_filter_by_era(self, client):
        data = client.get("/api/v1/timeline?era=wwi").json()
        assert data["count"] > 0
        assert all(e["era_id"] == "wwi" for e in data["events"])


# ── API: lenses ──────────────────────────────────────────────────────────────

class TestLenses:
    def test_four_audience_lenses(self, client):
        data = client.get("/api/v1/lenses").json()
        assert [lens["id"] for lens in data["lenses"]] == ["game-dev", "historian", "curious", "researcher"]

    def test_lens_featured_ids_are_real(self, client):
        data = client.get("/api/v1/lenses").json()
        for lens in data["lenses"]:
            assert lens["featured"], lens["id"]
            for item in lens["featured"]:
                detail = client.get(f"/api/v1/platforms/{item['platform_id']}")
                assert detail.status_code == 200

    def test_lens_queries_resolve(self, client):
        data = client.get("/api/v1/lenses").json()
        for lens in data["lenses"]:
            assert lens["queries"]
            for query in lens["queries"]:
                resp = client.get(query["endpoint"])
                assert resp.status_code == 200, f"{lens['id']} -> {query['endpoint']}"


# ── API: facets and reference ────────────────────────────────────────────────

class TestFacets:
    def test_facets_counts_match_totals(self, client):
        facets = client.get("/api/v1/facets").json()
        total = client.get("/api/v1/stats").json()["platforms_count"]
        assert sum(c["platform_count"] for c in facets["categories"]) == total
        assert sum(s["platform_count"] for s in facets["statuses"]) == total
        assert sum(e["platform_count"] for e in facets["eras"]) == total
        assert sum(r["platform_count"] for r in facets["role_types"]) == total

    def test_facets_domains_and_tags(self, client):
        facets = client.get("/api/v1/facets").json()
        assert len(facets["categories"]) == 4
        assert len(facets["eras"]) == 7
        assert len(facets["tags"]) > 50
        assert facets["year_range"]["earliest_entered"] <= 1910

    def test_eras_endpoint_matches_facets(self, client):
        eras = client.get("/api/v1/eras").json()
        assert len(eras) == 7
        assert eras[0]["start_year"] == 1900

    def test_categories_include_platform_counts(self, client):
        cats = client.get("/api/v1/categories").json()
        for cat in cats:
            for sub in cat["subcategories"]:
                assert "platform_count" in sub
                assert sub["platform_count"] >= 0


# ── Stats ────────────────────────────────────────────────────────────────────

class TestV4Stats:
    def test_stats_include_v4_breakdowns(self, client):
        stats = client.get("/api/v1/stats").json()
        assert stats["platforms_count"] >= 280
        assert len(stats["eras"]) == 7
        assert "offensive" in stats["role_types"]
        assert stats["decades"]
        assert len(stats["tags"]) >= 20
        assert stats["sources_per_platform"] >= 2.0

    def test_stats_decade_counts_sum_to_dated_platforms(self, client):
        stats = client.get("/api/v1/stats").json()
        timeline = client.get("/api/v1/timeline").json()
        assert sum(stats["decades"].values()) == timeline["count"]

    def test_sipri_tables_present(self, client):
        stats = client.get("/api/v1/sipri/stats").json()
        assert stats["milex_records"] > 0
        assert stats["arms_companies"] > 0
        assert stats["transfer_records"] > 0

    def test_root_lists_v4_endpoints(self, client):
        data = client.get("/").json()
        for key in ("coverage", "timeline", "lenses", "facets"):
            assert key in data["endpoints"]
        assert data["platforms"] == client.get("/api/v1/stats").json()["platforms_count"]
