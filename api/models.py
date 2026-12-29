"""
Pydantic response models for the military hardware API.
Provides structured, documented responses for all endpoints.
"""
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional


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
    official_designation: Optional[str] = None
    nato_reporting_name: Optional[str] = None
    category_id: str
    subcategory_id: Optional[str] = None
    country_of_origin: str
    manufacturer: str
    status_id: Optional[str] = None
    role_type: Optional[str] = None
    era_id: Optional[str] = None
    entered_service_year: Optional[int] = None
    expected_service_year: Optional[int] = None
    retired_year: Optional[int] = None
    units_built: Optional[int] = None
    tags: list[str] = Field(default_factory=list)
    description: Optional[str] = None
    data_notes: Optional[str] = None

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
    official_designation: Optional[str] = None
    category_id: str
    subcategory_id: Optional[str] = None
    country_of_origin: str
    manufacturer: str
    status_id: Optional[str] = None
    role_type: Optional[str] = None
    era_id: Optional[str] = None
    entered_service_year: Optional[int] = None
    expected_service_year: Optional[int] = None
    retired_year: Optional[int] = None
    tags: list[str] = Field(default_factory=list)
    data_notes: Optional[str] = None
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
    sipri: Optional[dict] = None


# ── Categories ───────────────────────────────────────────────────────────────

class Subcategory(BaseModel):
    subcategory_id: str
    category_id: str
    subcategory_name: str
    description: Optional[str] = None
    platform_count: int = 0


class Category(BaseModel):
    category_id: str
    category_name: str
    description: Optional[str] = None
    subcategories: list[Subcategory] = Field(default_factory=list)


# ── Conflicts ────────────────────────────────────────────────────────────────

class Conflict(BaseModel):
    conflict_id: str
    conflict_name: str
    start_year: Optional[int] = None
    end_year: Optional[int] = None
    region: Optional[str] = None
    description: Optional[str] = None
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
    region: Optional[str] = None
    year: int
    spending_usd_m: Optional[float] = None


class MilexResponse(BaseModel):
    """Military expenditure query response."""
    records: list[MilexRecord]
    total: int


class CompanyRecord(BaseModel):
    """Arms company with revenue data."""
    company_id: int
    company_name: str
    country: str
    year: Optional[int] = None
    rank: Optional[int] = None
    arms_revenue_usd_m: Optional[float] = None
    total_revenue_usd_m: Optional[float] = None
    arms_pct_of_total: Optional[float] = None


class CompanyResponse(BaseModel):
    """Arms companies query response."""
    companies: list[CompanyRecord]
    total: int


class TransferRecord(BaseModel):
    """Arms transfer record."""
    transfer_id: int
    supplier: str
    recipient: str
    weapon_designation: Optional[str] = None
    weapon_description: Optional[str] = None
    year_of_order: Optional[int] = None
    number_ordered: Optional[int] = None
    number_delivered: Optional[int] = None
    delivery_years: Optional[str] = None
    status: Optional[str] = None
    comments: Optional[str] = None
    sipri_tiv_per_unit: Optional[float] = None
    sipri_tiv_total: Optional[float] = None
    sipri_tiv_delivered: Optional[float] = None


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
    earliest_year: Optional[int] = None
    latest_year: Optional[int] = None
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
