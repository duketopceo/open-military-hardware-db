"""
Pydantic response models for the military hardware API.
Provides structured, documented responses for all endpoints.
"""

from pydantic import BaseModel, ConfigDict, Field

# ── Shared ───────────────────────────────────────────────────────────────────

class ErrorResponse(BaseModel):
    """Standard error response (RFC 7807 inspired)."""
    detail: str = Field(..., description="Human-readable error description")
    status_code: int = Field(..., description="HTTP status code")
    type: str = Field(default="about:blank", description="Error type URI")


# ── Platform Models ──────────────────────────────────────────────────────────

class PlatformSummary(BaseModel):
    """Platform summary for list views."""
    platform_id: str
    common_name: str
    official_designation: str | None = None
    nato_reporting_name: str | None = None
    category_id: str
    subcategory_id: str | None = None
    country_of_origin: str
    manufacturer: str
    status_id: str | None = None
    role_type: str | None = None
    era_id: str | None = None
    entered_service_year: int | None = None
    expected_service_year: int | None = None
    retired_year: int | None = None
    units_built: int | None = None
    tags: list[str] = Field(default_factory=list)
    description: str | None = None
    data_notes: str | None = None

    model_config = ConfigDict(from_attributes=True)


class PlatformListResponse(BaseModel):
    """Paginated platform list response."""
    platforms: list[dict] = Field(..., description="List of platform records")
    total: int = Field(..., description="Total matching records")
    limit: int = Field(..., description="Page size")
    offset: int = Field(..., description="Current offset")


class Specification(BaseModel):
    """Platform technical specifications."""
    model_config = ConfigDict(extra="allow", from_attributes=True)


class Economics(BaseModel):
    """Platform cost and economic data."""
    model_config = ConfigDict(extra="allow", from_attributes=True)


class PlatformDetail(BaseModel):
    """Full platform detail with all related data."""
    platform_id: str
    common_name: str
    official_designation: str | None = None
    category_id: str
    subcategory_id: str | None = None
    country_of_origin: str
    manufacturer: str
    status_id: str | None = None
    role_type: str | None = None
    era_id: str | None = None
    entered_service_year: int | None = None
    expected_service_year: int | None = None
    retired_year: int | None = None
    tags: list[str] = Field(default_factory=list)
    data_notes: str | None = None
    specifications: dict = Field(default_factory=dict)
    economics: dict = Field(default_factory=dict)
    armaments: list[dict] = Field(default_factory=list)
    operators: list[dict] = Field(default_factory=list)
    conflicts: list[dict] = Field(default_factory=list)
    media: list[dict] = Field(default_factory=list)
    sources: list[dict] = Field(default_factory=list)

    model_config = ConfigDict(extra="allow", from_attributes=True)


# ── Stats ────────────────────────────────────────────────────────────────────

class StatsResponse(BaseModel):
    """Database summary statistics."""
    platforms_count: int
    specifications_count: int
    economics_count: int
    armaments_count: int
    operators_count: int
    platform_conflicts_count: int
    media_count: int
    sources_count: int
    categories: dict[str, int]
    countries: dict[str, int]
    statuses: dict[str, int]
    eras: dict[str, int]
    role_types: dict[str, int] = {}
    subcategories: dict[str, int] = {}
    decades: dict[str, int] = {}
    tags: dict[str, int] = {}
    sources_per_platform: float = 0.0
    sipri: dict | None = None


# ── Categories ───────────────────────────────────────────────────────────────

class Subcategory(BaseModel):
    subcategory_id: str
    category_id: str
    subcategory_name: str
    description: str | None = None
    platform_count: int = 0


class Category(BaseModel):
    category_id: str
    category_name: str
    description: str | None = None
    subcategories: list[Subcategory] = Field(default_factory=list)


# ── Conflicts ────────────────────────────────────────────────────────────────

class Conflict(BaseModel):
    conflict_id: str
    conflict_name: str
    start_year: int | None = None
    end_year: int | None = None
    region: str | None = None
    description: str | None = None
    platform_count: int = 0


# ── Compare ──────────────────────────────────────────────────────────────────

class CompareResponse(BaseModel):
    """Side-by-side platform comparison."""
    count: int
    platforms: list[dict]


# ── Health ───────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    database: str
    platforms_count: int


class RootResponse(BaseModel):
    name: str
    version: str
    platforms: int
    docs: str
    endpoints: dict[str, str]


# ── SIPRI Models ────────────────────────────────────────────────────────

class MilexRecord(BaseModel):
    """Military expenditure record."""
    country_name: str
    region: str | None = None
    year: int
    spending_usd_m: float | None = None


class MilexResponse(BaseModel):
    """Military expenditure query response."""
    records: list[MilexRecord]
    total: int


class CompanyRecord(BaseModel):
    """Arms company with revenue data."""
    company_id: int
    company_name: str
    country: str
    year: int | None = None
    rank: int | None = None
    arms_revenue_usd_m: float | None = None
    total_revenue_usd_m: float | None = None
    arms_pct_of_total: float | None = None


class CompanyResponse(BaseModel):
    """Arms companies query response."""
    companies: list[CompanyRecord]
    total: int


class TransferRecord(BaseModel):
    """Arms transfer record."""
    transfer_id: int
    supplier: str
    recipient: str
    weapon_designation: str | None = None
    weapon_description: str | None = None
    year_of_order: int | None = None
    number_ordered: int | None = None
    number_delivered: int | None = None
    delivery_years: str | None = None
    status: str | None = None
    comments: str | None = None
    sipri_tiv_per_unit: float | None = None
    sipri_tiv_total: float | None = None
    sipri_tiv_delivered: float | None = None


class TransferResponse(BaseModel):
    """Arms transfers query response."""
    transfers: list[TransferRecord]
    total: int


class SipriStatsResponse(BaseModel):
    """SIPRI data summary statistics."""
    milex_records: int
    countries_tracked: int
    arms_companies: int
    revenue_records: int
    transfer_records: int


# ── V4: Coverage, Timeline, Lenses, Facets ───────────────────────────────────

class CoverageResponse(BaseModel):
    """Measured coverage against the documented scope contract."""
    total_platforms: int
    date_range: dict
    domain_coverage: list[dict]
    era_coverage: list[dict]
    pre_1946_platforms: int
    era_counts: dict[str, int]
    geography: dict
    sources: dict
    data_quality: dict
    scope_statement: str


class TimelineResponse(BaseModel):
    """Dated platform events ordered chronologically."""
    count: int
    undated_count: int
    earliest_year: int | None = None
    latest_year: int | None = None
    events: list[dict]


class LensResponse(BaseModel):
    """Audience-oriented entry point with featured platforms and example queries."""
    id: str
    title: str
    subtitle: str
    description: str
    stats: list[dict]
    featured: list[dict]
    queries: list[dict]


class LensesResponse(BaseModel):
    count: int
    lenses: list[LensResponse]


class FacetsResponse(BaseModel):
    """Filter facets with live counts."""
    year_range: dict
    categories: list[dict]
    subcategories: list[dict]
    countries: list[dict]
    statuses: list[dict]
    conflicts: list[dict]
    eras: list[dict]
    role_types: list[dict]
    tags: list[dict]
