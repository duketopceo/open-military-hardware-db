// API types matching FastAPI response models

export interface PlatformSummary {
  platform_id: string;
  common_name: string;
  official_designation?: string;
  nato_reporting_name?: string;
  category_id: string;
  subcategory_id?: string;
  country_of_origin: string;
  manufacturer: string;
  status_id?: string;
  role_type?: string;
  era_id?: string;
  entered_service_year?: number;
  expected_service_year?: number;
  retired_year?: number;
  units_built?: number;
  tags?: string[];
  description?: string;
  data_notes?: string;
}

export interface PlatformListResponse {
  platforms: PlatformSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface ArmamentRow {
  weapon_name?: string;
  armament_name?: string;
  weapon_type?: string;
  quantity?: number | string;
  caliber_mm?: number;
  description?: string;
  [key: string]: unknown;
}

export interface OperatorRow {
  country_code?: string;
  country_name?: string;
  operator_name?: string;
  quantity?: number | string;
  [key: string]: unknown;
}

export interface ConflictRow {
  conflict_id?: string;
  conflict_name?: string;
  start_year?: number;
  end_year?: number;
  [key: string]: unknown;
}

export interface SourceRow {
  source_name?: string;
  source_url?: string;
  reliability_rating?: string;
  access_date?: string;
  notes?: string;
  [key: string]: unknown;
}

export interface MediaRow {
  media_id?: number;
  url?: string;
  caption?: string;
  media_type?: string;
  [key: string]: unknown;
}

export interface PlatformDetail extends PlatformSummary {
  specifications: Record<string, unknown>;
  economics: Record<string, unknown>;
  armaments: ArmamentRow[];
  operators: OperatorRow[];
  conflicts: ConflictRow[];
  media: MediaRow[];
  sources: SourceRow[];
}

export interface StatsResponse {
  platforms_count: number;
  specifications_count: number;
  economics_count: number;
  armaments_count: number;
  operators_count: number;
  platform_conflicts_count: number;
  media_count: number;
  sources_count: number;
  categories: Record<string, number>;
  countries: Record<string, number>;
  statuses: Record<string, number>;
  eras: Record<string, number>;
  role_types?: Record<string, number>;
  subcategories?: Record<string, number>;
  decades?: Record<string, number>;
  tags?: Record<string, number>;
  sources_per_platform?: number;
}

// ─── V4: historical coverage, timeline, lenses, facets ─────────────────────

export interface EraInfo {
  era_id: string;
  era_name: string;
  start_year: number;
  end_year: number | null;
  description?: string | null;
  platform_count: number;
}

export interface RoleTypeInfo {
  role_type: string;
  role_name: string;
  description?: string | null;
  platform_count: number;
}

export interface FacetCount {
  platform_count: number;
}

export interface FacetsResponse {
  year_range: { earliest_entered: number | null; latest: number | null };
  categories: Array<{ category_id: string; category_name: string; platform_count: number }>;
  subcategories: Array<{ subcategory_id: string; subcategory_name: string; category_id: string; platform_count: number }>;
  countries: Array<{ country_code: string; country_name: string; platform_count: number }>;
  statuses: Array<{ status_id: string; status_name: string; platform_count: number }>;
  conflicts: Array<{ conflict_id: string; conflict_name: string; start_year?: number; end_year?: number; platform_count: number }>;
  eras: EraInfo[];
  role_types: RoleTypeInfo[];
  tags: Array<{ tag: string; platform_count: number }>;
}

export interface TimelineEvent {
  year: number;
  basis: "entered_service" | "expected_service" | "first_flight";
  platform_id: string;
  common_name: string;
  category_id: string;
  subcategory_id?: string;
  country_of_origin: string;
  manufacturer: string;
  status_id?: string;
  role_type?: string;
  era_id?: string;
  retired_year?: number;
  description?: string;
  tags: string[];
}

export interface TimelineResponse {
  count: number;
  undated_count: number;
  earliest_year: number | null;
  latest_year: number | null;
  events: TimelineEvent[];
}

export interface CoverageEra {
  era_id: string;
  era_name: string;
  start_year: number;
  end_year: number | null;
  platform_count: number;
  domains: Record<string, number>;
  domains_present: string[];
  meets_era_floor: boolean;
}

export interface CoverageResponse {
  total_platforms: number;
  date_range: {
    earliest_entered_service: { platform_id: string; common_name: string; entered_service_year: number } | null;
    latest_active_or_projected: { platform_id: string; common_name: string; year: number } | null;
  };
  domain_coverage: Array<{ category_id: string; category_name: string; platform_count: number; eras_present: string[] }>;
  era_coverage: CoverageEra[];
  pre_1946_platforms: number;
  era_counts: Record<string, number>;
  geography: { distinct_origin_countries: number; us_platforms: number; non_us_platforms: number; non_us_share: number };
  sources: {
    total_citations: number;
    distinct_urls: number;
    platforms_with_citations: number;
    platforms_without_citations: number;
    platforms_with_2plus: number;
    platforms_with_3plus: number;
    min_per_platform: number;
    average_per_platform: number;
    distinct_hosts: number;
    top_hosts: Array<{ host: string; count: number }>;
    by_reliability: Record<string, number>;
  };
  data_quality: {
    platforms_with_unit_cost: number;
    platforms_with_tags: number;
    average_tags: number;
    status_counts: Record<string, number>;
    platforms_with_future_expected_year: number;
  };
  scope_statement: string;
}

export interface LensStat {
  label: string;
  value: number | string;
}

export interface LensFeatured {
  platform_id: string;
  common_name: string;
  category_id: string;
  country_of_origin: string;
  entered_service_year?: number;
  expected_service_year?: number;
  description?: string;
}

export interface LensQuery {
  label: string;
  endpoint: string;
}

export interface Lens {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  stats: LensStat[];
  featured: LensFeatured[];
  queries: LensQuery[];
}

export interface LensesResponse {
  count: number;
  lenses: Lens[];
}

export interface Category {
  category_id: string;
  category_name: string;
  description?: string;
  subcategories: Subcategory[];
}

export interface Subcategory {
  subcategory_id: string;
  category_id: string;
  subcategory_name: string;
  description?: string;
}

export interface Conflict {
  conflict_id: string;
  conflict_name: string;
  start_year?: number;
  end_year?: number;
  region?: string;
  description?: string;
  platform_count: number;
}

export interface CompareResponse {
  count: number;
  platforms: PlatformDetail[];
}

// ─── SIPRI Types ───────────────────────────────────────────────────────

export interface MilexRecord {
  country_name: string;
  region?: string;
  year: number;
  spending_usd_m?: number;
}

export interface MilexResponse {
  records: MilexRecord[];
  total: number;
}

export interface CompanyRecord {
  company_id: number;
  company_name: string;
  country: string;
  year?: number;
  rank?: number;
  arms_revenue_usd_m?: number;
  total_revenue_usd_m?: number;
  arms_pct_of_total?: number;
}

export interface CompanyResponse {
  companies: CompanyRecord[];
  total: number;
}

export interface TransferRecord {
  transfer_id: number;
  supplier: string;
  recipient: string;
  weapon_designation?: string;
  weapon_description?: string;
  year_of_order?: number;
  number_ordered?: number;
  number_delivered?: number;
  delivery_years?: string;
  status?: string;
  comments?: string;
  sipri_tiv_per_unit?: number;
  sipri_tiv_total?: number;
  sipri_tiv_delivered?: number;
}

export interface TransferResponse {
  transfers: TransferRecord[];
  total: number;
}

export interface SipriStatsResponse {
  milex_records: number;
  countries_tracked: number;
  arms_companies: number;
  revenue_records: number;
  transfer_records: number;
}

// ─── Country flag emoji from 2-letter ISO code ───
const NON_ISO_ORIGIN_CODES = new Set(['SU', 'CS', 'YU', 'DD']);

const ORIGIN_LABELS: Record<string, string> = {
  SU: "Soviet Union",
};

export function countryLabel(code: string): string {
  return ORIGIN_LABELS[code] ?? code;
}

export function countryFlag(code: string): string {
  if (!code || code.length !== 2) return '';
  const upper = code.toUpperCase();
  if (NON_ISO_ORIGIN_CODES.has(upper)) return '';
  return String.fromCodePoint(
    ...upper.split('').map(c => c.charCodeAt(0) + 127397)
  );
}

// ─── Country → dominant flag color for charts ───
export const countryColors: Record<string, string> = {
  'US': '#3C3B6E',
  'United States': '#3C3B6E',
  'RU': '#D52B1E',
  'Russia': '#D52B1E',
  'CN': '#DE2910',
  'China': '#DE2910',
  'GB': '#012169',
  'United Kingdom': '#012169',
  'FR': '#002395',
  'France': '#002395',
  'DE': '#FFCE00',
  'Germany': '#FFCE00',
  'SE': '#006AA7',
  'Sweden': '#006AA7',
  'IL': '#0038B8',
  'Israel': '#0038B8',
  'IN': '#FF9933',
  'India': '#FF9933',
  'AU': '#002868',
  'Australia': '#002868',
  'KR': '#003478',
  'South Korea': '#003478',
  'JP': '#BC002D',
  'Japan': '#BC002D',
  'IT': '#009246',
  'Italy': '#009246',
  'Soviet Union': '#CC0000',
  'TR': '#E30A17',
  'Turkey': '#E30A17',
};

// Category icons/colors
export const categoryConfig: Record<string, { label: string; color: string; icon: string }> = {
  air: { label: "Air", color: "hsl(195, 25%, 58%)", icon: "Plane" },
  land: { label: "Land", color: "hsl(103, 22%, 56%)", icon: "Truck" },
  sea: { label: "Sea", color: "hsl(212, 28%, 58%)", icon: "Ship" },
  munition: { label: "Munition", color: "hsl(18, 58%, 55%)", icon: "Crosshair" },
};

export const statusConfig: Record<string, { label: string; color: string }> = {
  active_service: { label: "Active service", color: "hsl(var(--bp-green))" },
  in_production: { label: "In production", color: "hsl(var(--bp-green))" },
  limited_service: { label: "Limited service", color: "hsl(var(--bp-orange))" },
  prototype: { label: "Prototype", color: "hsl(var(--bp-text-muted))" },
  in_development: { label: "In development", color: "hsl(var(--bp-cyan))" },
  retired: { label: "Retired", color: "hsl(var(--bp-text-faint))" },
  cancelled: { label: "Cancelled", color: "hsl(var(--bp-red))" },
};

export const roleTypeConfig: Record<string, { label: string; color: string }> = {
  offensive: { label: "Offensive", color: "hsl(var(--bp-red))" },
  defensive: { label: "Defensive", color: "hsl(var(--bp-cyan))" },
  dual: { label: "Dual-purpose", color: "hsl(var(--bp-accent))" },
  support: { label: "Support", color: "hsl(var(--bp-green))" },
  intelligence: { label: "Intelligence and ISR", color: "hsl(var(--bp-orange))" },
};

export const DOMAIN_ORDER = ["air", "land", "sea", "munition"] as const;

export function formatYear(year?: number | null): string {
  return year ? String(year) : "—";
}
