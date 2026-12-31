import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { ArrowLeft, ExternalLink, Info } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MILITARY_ICONS, SUBCATEGORY_ICONS, MissileIcon } from "@/components/MilitaryIcons";
import type { PlatformDetail } from "@/lib/api";
import { countryFlag, countryLabel, statusConfig, roleTypeConfig, formatYear } from "@/lib/api";

const ERA_LABELS: Record<string, string> = {
  pioneer: "Pioneer era (1900–1913)",
  wwi: "First World War (1914–1918)",
  interwar: "Interwar period (1919–1938)",
  wwii: "Second World War (1939–1945)",
  "cold-war": "Cold War (1946–1991)",
  "post-cold-war": "Post-Cold War (1992–2010)",
  modern: "Modern era (2011–present)",
};

const SPAN_START = 1900;
const SPAN_END = 2035;

function pct(year: number): number {
  return Math.min(100, Math.max(0, ((year - SPAN_START) / (SPAN_END - SPAN_START)) * 100));
}

const SPEC_LABELS: Record<string, string> = {
  length_m: "Length (m)",
  width_m: "Width (m)",
  height_m: "Height (m)",
  weight_empty_kg: "Empty weight (kg)",
  weight_max_kg: "Maximum weight (kg)",
  speed_max_kmh: "Maximum speed (km/h)",
  speed_cruise_kmh: "Cruising speed (km/h)",
  range_km: "Range (km)",
  combat_radius_km: "Combat radius (km)",
  ceiling_m: "Service ceiling (m)",
  crew_min: "Minimum crew",
  crew_max: "Maximum crew",
  powerplant_count: "Number of powerplants",
  power_output_hp: "Power output (hp)",
  armor_thickness_mm: "Armor thickness (mm)",
};

const UNIT_SUFFIXES: Array<[string, string]> = [
  ["_kmh", " (km/h)"],
  ["_kg", " (kg)"],
  ["_km", " (km)"],
  ["_mm", " (mm)"],
  ["_m", " (m)"],
  ["_usd_m", " (US$ M)"],
  ["_m_usd", " (US$ M)"],
];

function humanize(key: string): string {
  if (SPEC_LABELS[key]) return SPEC_LABELS[key];
  for (const [suffix, unit] of UNIT_SUFFIXES) {
    if (key.endsWith(suffix)) {
      const base = key.slice(0, -suffix.length).replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
      return base + unit;
    }
  }
  return key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? value.toLocaleString()
      : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isDisplayKey(key: string): boolean {
  return !key.endsWith("_id") && key !== "platform_id" && !key.includes("created_at") && !key.includes("updated_at");
}

function Section({ title, children, className = "" }: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`border-t border-[hsl(var(--bp-line))] pt-4 ${className}`}>
      <h2 className="font-serif text-[22px] text-[hsl(var(--bp-text))]">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function KeyValue({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[hsl(var(--bp-line-faint))] py-2">
      <span className="text-xs text-[hsl(var(--bp-text-muted))]">{label}</span>
      <span className="text-right font-mono text-xs text-[hsl(var(--bp-text))]">{formatValue(value)}</span>
    </div>
  );
}

export default function PlatformDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: platform, isLoading, error } = useQuery<PlatformDetail>({
    queryKey: ["/api/v1/platforms", id],
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-4 p-6 lg:p-10">
          <div className="h-10 w-72 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !platform) {
    return (
      <AppShell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[hsl(var(--bp-text-muted))]">
          <p className="font-serif text-[24px] text-[hsl(var(--bp-text))]">Platform not found</p>
          <Link href="/explorer">
            <span className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to explorer
            </span>
          </Link>
        </div>
      </AppShell>
    );
  }

  const CatIcon =
    (platform.subcategory_id ? SUBCATEGORY_ICONS[platform.subcategory_id] : null) ||
    MILITARY_ICONS[platform.category_id] || MissileIcon;
  const statusCfg = statusConfig[platform.status_id || ""];
  const roleCfg = roleTypeConfig[platform.role_type || ""];
  const specs = platform.specifications || {};
  const econ = platform.economics || {};
  const specEntries = Object.entries(specs).filter(([k, v]) => isDisplayKey(k) && v !== null && v !== undefined && v !== "");
  const econEntries = Object.entries(econ).filter(([k, v]) => isDisplayKey(k) && v !== null && v !== undefined && v !== "");

  const startYear = platform.entered_service_year ?? platform.expected_service_year;
  const projected = !platform.entered_service_year && !!platform.expected_service_year;

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[1180px] space-y-9 px-5 py-7 lg:px-10 lg:py-10">
          <Link href="/explorer">
            <span
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[hsl(var(--bp-text-muted))] underline-offset-4 hover:text-[hsl(var(--bp-text))] hover:underline"
              data-testid="button-back"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Explorer
            </span>
          </Link>

          <header>
            <div className="flex items-start gap-3">
              <CatIcon className="mt-2 h-5 w-5 flex-shrink-0 text-[hsl(var(--bp-text-muted))]" />
              <div className="min-w-0">
                <h1
                  className="font-serif text-[36px] leading-[1.08] text-[hsl(var(--bp-text))] sm:text-[44px]"
                  data-testid="text-platform-name"
                >
                  {platform.common_name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[hsl(var(--bp-text-muted))]">
                  {platform.official_designation && (
                    <span className="font-mono text-[hsl(var(--bp-text))]">{platform.official_designation}</span>
                  )}
                  {platform.nato_reporting_name && <span>NATO {platform.nato_reporting_name}</span>}
                  <span>{platform.manufacturer}</span>
                  <span>{countryFlag(platform.country_of_origin)} {countryLabel(platform.country_of_origin)}</span>
                  {statusCfg && <span style={{ color: statusCfg.color }}>{statusCfg.label}</span>}
                  {roleCfg && <span style={{ color: roleCfg.color }}>{roleCfg.label}</span>}
                </div>
              </div>
            </div>

            {platform.description && (
              <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[hsl(var(--bp-text-muted))]">
                {platform.description}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[hsl(var(--bp-text-faint))]">
              {platform.era_id && (
                <span>{ERA_LABELS[platform.era_id] ?? platform.era_id}</span>
              )}
              <span className="capitalize">
                {platform.category_id}{platform.subcategory_id ? ` / ${platform.subcategory_id.replace(/_/g, " ")}` : ""}
              </span>
              {(platform.tags ?? []).map((t) => (
                <span key={t}>#{t}</span>
              ))}
            </div>
          </header>

          {startYear && (
            <section className="border-t border-[hsl(var(--bp-line))] pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-xs text-[hsl(var(--bp-text-faint))]">Service window</h2>
                <p className="font-mono text-xs text-[hsl(var(--bp-text-muted))]">
                  {projected ? "Projected entry" : "Entered service"}{" "}
                  <span className="text-[hsl(var(--bp-accent-text))]">{startYear}</span>
                  {platform.retired_year && (
                    <> · Retired <span className="text-[hsl(var(--bp-text))]">{platform.retired_year}</span></>
                  )}
                </p>
              </div>
              <div className="relative mt-4 h-5">
                <div className="absolute left-0 right-0 top-2 h-1 rounded-sm bg-[hsl(var(--bp-surface-2))]" />
                <div
                  className="absolute top-2 h-1 rounded-sm"
                  style={{
                    left: `${pct(startYear)}%`,
                    width: `${Math.max(1, (platform.retired_year ? pct(platform.retired_year) : 100) - pct(startYear))}%`,
                    background: projected ? "hsl(var(--bp-cyan))" : "hsl(var(--bp-accent))",
                  }}
                />
                <div
                  className="absolute top-0 h-5 w-0.5"
                  style={{ left: `${pct(startYear)}%`, background: "hsl(var(--bp-accent))" }}
                  title={`Service entry ${startYear}`}
                />
                {platform.retired_year && (
                  <div
                    className="absolute top-0 h-5 w-0.5"
                    style={{ left: `${pct(platform.retired_year)}%`, background: "hsl(var(--bp-text-muted))" }}
                    title={`Retired ${platform.retired_year}`}
                  />
                )}
              </div>
              <div className="mt-0.5 flex justify-between font-mono text-[11px] text-[hsl(var(--bp-text-faint))]">
                <span>1900</span><span>1935</span><span>1970</span><span>2005</span><span>2035</span>
              </div>
            </section>
          )}

          {platform.data_notes && (
            <aside className="flex items-start gap-2.5 border-t border-[hsl(var(--bp-line-faint))] pt-3">
              <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[hsl(var(--bp-text-faint))]" />
              <p className="text-xs leading-relaxed text-[hsl(var(--bp-text-muted))]">{platform.data_notes}</p>
            </aside>
          )}

          <div className="grid grid-cols-1 gap-x-10 gap-y-10 lg:grid-cols-2">
            {specEntries.length > 0 && (
              <Section title="Specifications">
                {specEntries.map(([k, v]) => (
                  <KeyValue key={k} label={humanize(k)} value={v} />
                ))}
              </Section>
            )}

            {econEntries.length > 0 && (
              <Section title="Economics">
                {econEntries.map(([k, v]) => {
                  const isCost = typeof v === "number" && (k.includes("cost") || k.includes("price") || k.includes("budget"));
                  return (
                    <KeyValue
                      key={k}
                      label={humanize(k)}
                      value={isCost ? `$${(v as number).toLocaleString()}` : v}
                    />
                  );
                })}
              </Section>
            )}

            {platform.armaments.length > 0 && (
              <Section title={`Armament (${platform.armaments.length})`}>
                <div className="border-t border-[hsl(var(--bp-line-faint))]">
                  {platform.armaments.map((a, i) => (
                    <div key={i} className="border-b border-[hsl(var(--bp-line-faint))] py-2.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-[13px] text-[hsl(var(--bp-text))]">
                          {a.weapon_name || a.armament_name || `Armament ${i + 1}`}
                        </p>
                        {a.quantity !== undefined && a.quantity !== null && a.quantity !== "" && (
                          <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-accent-text))]">
                            ×{String(a.quantity)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[hsl(var(--bp-text-faint))]">
                        {[a.weapon_type, a.caliber_mm ? `${a.caliber_mm} mm` : null].filter(Boolean).join(" · ")}
                      </p>
                      {a.description && (
                        <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--bp-text-muted))]">{a.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {platform.operators.length > 0 && (
              <Section title={`Operators (${platform.operators.length})`}>
                <div className="flex flex-wrap gap-1.5">
                  {platform.operators.map((op, i) => (
                    <span key={i} className="tag-chip">
                      {op.country_code ? `${countryFlag(op.country_code)} ` : ""}
                      {op.country_name || op.operator_name || (op.country_code ? countryLabel(op.country_code) : `Operator ${i + 1}`)}
                      {op.quantity ? ` (${String(op.quantity)})` : ""}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {platform.conflicts.length > 0 && (
              <Section title={`Combat history (${platform.conflicts.length})`}>
                <div className="border-t border-[hsl(var(--bp-line-faint))]">
                  {platform.conflicts.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 border-b border-[hsl(var(--bp-line-faint))] py-2"
                    >
                      <span className="text-[13px] text-[hsl(var(--bp-text))]">{c.conflict_name}</span>
                      {(c.start_year || c.end_year) && (
                        <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                          {formatYear(c.start_year)}{c.end_year ? `–${c.end_year}` : ""}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {platform.sources.length > 0 && (
              <Section title={`Sources (${platform.sources.length})`} className={platform.conflicts.length === 0 ? "lg:col-span-2" : ""}>
                <div className="border-t border-[hsl(var(--bp-line-faint))]">
                  {platform.sources.map((s, i) => (
                    <div key={i} className="border-b border-[hsl(var(--bp-line-faint))] py-3">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="text-[13px] font-medium text-[hsl(var(--bp-text))]">
                          {s.source_name || "Source"}
                        </span>
                        {s.reliability_rating && (
                          <span className="text-xs text-[hsl(var(--bp-text-faint))]">{s.reliability_rating}</span>
                        )}
                        {s.access_date && (
                          <span className="text-xs text-[hsl(var(--bp-text-faint))]">accessed {s.access_date}</span>
                        )}
                        {s.source_url && (
                          <a
                            href={s.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-auto inline-flex items-center gap-1 text-xs text-[hsl(var(--bp-accent-text))] hover:underline"
                          >
                            Open source <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {s.notes && (
                        <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--bp-text-muted))]">{s.notes}</p>
                      )}
                      {s.source_url && (
                        <p className="mt-1 break-all font-mono text-[11px] text-[hsl(var(--bp-text-faint))]">
                          {s.source_url}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[hsl(var(--bp-line-faint))] pb-2 pt-4 text-xs text-[hsl(var(--bp-text-faint))]">
            <span className="font-mono">Record {platform.platform_id}</span>
            <span>{(platform.tags ?? []).length} tags</span>
            <span>{platform.sources.length} citations</span>
            <Link href="/compare">
              <span className="cursor-pointer text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
                Compare platforms
              </span>
            </Link>
          </footer>
        </div>
      </div>
    </AppShell>
  );
}
