"""
Open Military Hardware Database — REST API
FastAPI application with read-only endpoints for querying the SQLite database.
V4.0: 292 platforms spanning 1903 to the present, historical eras, role types,
tags, coverage contract, timeline, audience lenses, and live facets.
"""

import logging
import time

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import database as db
from .models import (
    Category,
    CompanyResponse,
    CompareResponse,
    Conflict,
    CoverageResponse,
    FacetsResponse,
    HealthResponse,
    LensesResponse,
    MilexResponse,
    PlatformDetail,
    PlatformListResponse,
    RootResponse,
    SipriStatsResponse,
    StatsResponse,
    TimelineResponse,
    TransferResponse,
)

# ── Logging ──────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("mildb.api")

# ── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Open Military Hardware Database",
    description=(
        "Free, open-source REST API for military hardware data. "
        "Curated catalog spanning 1903 to the present across air, land, sea, and munition domains, "
        "organized by historical era, role type, and conflict. "
        "Every platform cites publicly available sources; SIPRI datasets included with attribution."
    ),
    version="4.0.0",
    license_info={"name": "MIT", "url": "https://opensource.org/licenses/MIT"},
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Middleware ────────────────────────────────────────────────────────────────

@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log request method, path, and response time."""
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({elapsed_ms:.1f}ms)")
    response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.1f}"
    return response


# ── Global Error Handler ────────────────────────────────────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "status_code": 500,
            "type": "about:blank",
        },
    )


# ── Health ───────────────────────────────────────────────────────────────────

@app.get("/", tags=["meta"], response_model=RootResponse)
def root():
    """API root — basic info and navigation."""
    try:
        platform_count = db.get_stats().get("platforms_count", 0)
    except Exception as e:  # noqa: BLE001 - root must stay up even if the database is unreachable
        logger.error(f"Root count failed: {e}")
        platform_count = 0
    return {
        "name": "Open Military Hardware Database",
        "version": "4.0.0",
        "platforms": platform_count,
        "docs": "/docs",
        "endpoints": {
            "platforms": "/api/v1/platforms",
            "platform_detail": "/api/v1/platforms/{platform_id}",
            "stats": "/api/v1/stats",
            "coverage": "/api/v1/coverage",
            "timeline": "/api/v1/timeline",
            "lenses": "/api/v1/lenses",
            "facets": "/api/v1/facets",
            "categories": "/api/v1/categories",
            "conflicts": "/api/v1/conflicts",
            "manufacturers": "/api/v1/manufacturers",
            "compare": "/api/v1/compare",
            "sipri_expenditure": "/api/v1/sipri/expenditure",
            "sipri_companies": "/api/v1/sipri/companies",
            "sipri_transfers": "/api/v1/sipri/transfers",
            "sipri_stats": "/api/v1/sipri/stats",
        },
    }


@app.get("/health", tags=["meta"], response_model=HealthResponse)
def health():
    """Health check for monitoring."""
    try:
        stats = db.get_stats()
        return {
            "status": "healthy",
            "database": "connected",
            "platforms_count": stats.get("platforms_count", 0),
        }
    except Exception as e:  # noqa: BLE001 - health must report unhealthy instead of crashing
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "database": "disconnected", "platforms_count": 0},
        )


# ── Platforms ────────────────────────────────────────────────────────────────

@app.get("/api/v1/platforms", tags=["platforms"], response_model=PlatformListResponse)
def list_platforms(
    category: str | None = Query(None, description="Filter by category ID (e.g., 'air', 'land', 'sea', 'munition')"),
    subcategory: str | None = Query(None, description="Filter by subcategory ID (e.g., 'fighter', 'tank')"),
    country: str | None = Query(None, description="Filter by country code (e.g., 'US', 'RU')"),
    status: str | None = Query(None, description="Filter by status ID (e.g., 'active', 'retired')"),
    manufacturer: str | None = Query(None, description="Partial match on manufacturer name"),
    role_type: str | None = Query(None, description="Filter by role type: offensive, defensive, dual, support, intelligence"),
    era: str | None = Query(None, description="Filter by historical era ID (e.g., 'wwii', 'cold-war')"),
    tag: str | None = Query(None, description="Filter by tag (e.g., 'stealth', 'nuclear')"),
    has_sources: bool | None = Query(None, description="When true, only platforms with at least one cited source; when false, only uncited platforms"),
    min_cost: float | None = Query(None, description="Minimum unit cost in USD"),
    max_cost: float | None = Query(None, description="Maximum unit cost in USD"),
    min_year: int | None = Query(None, description="Earliest service entry year"),
    max_year: int | None = Query(None, description="Latest service entry year"),
    search: str | None = Query(None, description="Full-text search across name, designation, description"),
    conflict: str | None = Query(None, description="Filter to platforms used in a specific conflict ID"),
    sort_by: str = Query("common_name", description="Sort field: common_name, entered_service_year, retired_year, expected_service_year, units_built, category_id, country_of_origin, manufacturer, role_type, era_id, status_id"),
    sort_order: str = Query("asc", description="Sort direction: asc or desc"),
    limit: int = Query(50, ge=1, le=500, description="Results per page (max 500)"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
):
    """
    List and filter military platforms.

    Supports pagination, sorting, and multi-field filtering.
    Combine any number of filters — they are applied with AND logic.
    """
    return db.query_platforms(
        category=category,
        subcategory=subcategory,
        country=country,
        status=status,
        manufacturer=manufacturer,
        role_type=role_type,
        era=era,
        tag=tag,
        has_sources=has_sources,
        min_cost=min_cost,
        max_cost=max_cost,
        min_year=min_year,
        max_year=max_year,
        search=search,
        conflict=conflict,
        sort_by=sort_by,
        sort_order=sort_order,
        limit=limit,
        offset=offset,
    )


@app.get("/api/v1/platforms/{platform_id}", tags=["platforms"], response_model=PlatformDetail)
def get_platform(platform_id: str):
    """
    Get full detail for a single platform.

    Returns the platform record with all related data:
    specifications, economics, armaments, operators, conflicts, media, and sources.
    """
    result = db.get_platform_detail(platform_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Platform '{platform_id}' not found")
    return result


# ── Stats ────────────────────────────────────────────────────────────────────

@app.get("/api/v1/stats", tags=["analytics"], response_model=StatsResponse)
def get_stats():
    """
    Database summary statistics.

    Returns record counts, category/country/status breakdowns, and era distribution.
    Includes SIPRI dataset counts.
    """
    stats = db.get_stats()
    sipri = db.get_sipri_stats()
    stats["sipri"] = sipri
    return stats


# ── Categories ───────────────────────────────────────────────────────────────

@app.get("/api/v1/categories", tags=["reference"], response_model=list[Category])
def get_categories():
    """
    List all platform categories with their subcategories.

    Useful for building filter UIs or understanding the taxonomy.
    """
    return db.list_categories()


# ── Conflicts ────────────────────────────────────────────────────────────────

@app.get("/api/v1/conflicts", tags=["reference"], response_model=list[Conflict])
def get_conflicts():
    """
    List all conflicts tracked in the database.

    Each conflict includes a count of associated platforms.
    """
    return db.list_conflicts()


# ── Manufacturers ────────────────────────────────────────────────────────────

@app.get("/api/v1/manufacturers", tags=["reference"])
def get_manufacturers():
    """
    List all manufacturers with platform counts and category coverage.

    Useful for contractor-focused filtering and analysis.
    """
    return db.list_manufacturers()


# ── Compare ──────────────────────────────────────────────────────────────────

@app.get("/api/v1/compare", tags=["platforms"], response_model=CompareResponse)
def compare_platforms(
    ids: str = Query(
        ...,
        description="Comma-separated platform IDs to compare (max 10). Example: ids=f-15e-strike-eagle,f-16-fighting-falcon",
    ),
):
    """
    Side-by-side comparison of multiple platforms.

    Pass comma-separated platform IDs. Returns full detail for each (max 10).
    """
    platform_ids = [pid.strip() for pid in ids.split(",") if pid.strip()]
    if not platform_ids:
        raise HTTPException(status_code=400, detail="Provide at least one platform ID")
    if len(platform_ids) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 platforms per comparison")

    results = db.compare_platforms(platform_ids)
    if not results:
        raise HTTPException(status_code=404, detail="No matching platforms found")

    return {
        "count": len(results),
        "platforms": results,
    }


# ── Coverage ─────────────────────────────────────────────────────────────────

@app.get("/api/v1/coverage", tags=["analytics"], response_model=CoverageResponse)
def get_coverage():
    """
    Measured coverage against the documented scope contract.

    Reports domain-by-era coverage, date range, geography, citation metrics,
    and data-quality counts. Every value is computed live from the database.
    """
    return db.get_coverage()


# ── Timeline ─────────────────────────────────────────────────────────────────

@app.get("/api/v1/timeline", tags=["analytics"], response_model=TimelineResponse)
def get_timeline(
    category: str | None = Query(None, description="Restrict timeline to a category ID"),
    era: str | None = Query(None, description="Restrict timeline to an era ID"),
    role_type: str | None = Query(None, description="Restrict timeline to a role type"),
):
    """
    Chronological platform events.

    Each event is dated by service entry when known, otherwise by projected
    service entry, otherwise by first flight/launch year.
    """
    return db.get_timeline(category=category, era=era, role_type=role_type)


# ── Lenses ───────────────────────────────────────────────────────────────────

@app.get("/api/v1/lenses", tags=["analytics"], response_model=LensesResponse)
def get_lenses():
    """
    Audience-oriented entry points: game developer, historian, curious reader,
    and military researcher.

    Each lens carries live counts, featured platforms, and example API queries.
    """
    return db.get_lenses()


# ── Facets ───────────────────────────────────────────────────────────────────

@app.get("/api/v1/facets", tags=["reference"], response_model=FacetsResponse)
def get_facets():
    """
    All filter facets with live counts: categories, subcategories, countries,
    statuses, conflicts, eras, role types, and tags.
    """
    return db.get_facets()


# ── Reference: eras ──────────────────────────────────────────────────────────

@app.get("/api/v1/eras", tags=["reference"])
def get_eras():
    """Historical eras with start/end years and platform counts."""
    return db.list_eras()


# ── SIPRI Endpoints ────────────────────────────────────────────────────

@app.get("/api/v1/sipri/expenditure", tags=["sipri"], response_model=MilexResponse)
def sipri_expenditure(
    country: str | None = Query(None, description="Filter by country name (partial match)"),
    year_from: int | None = Query(None, description="Start year"),
    year_to: int | None = Query(None, description="End year"),
):
    """
    Military expenditure data from SIPRI.

    Returns spending in constant 2023 USD millions. Filter by country and/or year range.
    """
    records = db.get_sipri_milex(country=country, year_from=year_from, year_to=year_to)
    return {"records": records, "total": len(records)}


@app.get("/api/v1/sipri/companies", tags=["sipri"], response_model=CompanyResponse)
def sipri_companies(
    year: int | None = Query(None, description="Filter by year"),
    country: str | None = Query(None, description="Filter by country (partial match)"),
    limit: int = Query(25, ge=1, le=100, description="Max results"),
):
    """
    Top arms companies from SIPRI Top 100 dataset.

    Returns companies with arms and total revenue data.
    """
    records = db.get_sipri_companies(year=year, country=country, limit=limit)
    return {"companies": records, "total": len(records)}


@app.get("/api/v1/sipri/transfers", tags=["sipri"], response_model=TransferResponse)
def sipri_transfers(
    recipient: str | None = Query(None, description="Filter by recipient country (partial match)"),
    weapon: str | None = Query(None, description="Search weapon designation or description"),
    year_from: int | None = Query(None, description="Start year of order"),
    year_to: int | None = Query(None, description="End year of order"),
    limit: int = Query(50, ge=1, le=500, description="Max results"),
):
    """
    US arms transfer records from SIPRI.

    Includes weapon details, quantities, and SIPRI Trend Indicator Values (TIV).
    """
    records = db.get_sipri_transfers(
        recipient=recipient, weapon=weapon, year_from=year_from, year_to=year_to, limit=limit
    )
    return {"transfers": records, "total": len(records)}


@app.get("/api/v1/sipri/stats", tags=["sipri"], response_model=SipriStatsResponse)
def sipri_stats():
    """SIPRI dataset summary statistics."""
    return db.get_sipri_stats()
