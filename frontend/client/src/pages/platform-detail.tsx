import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import {
  ArrowLeft, ExternalLink, Shield, DollarSign, Swords, Globe, BookOpen,
  AlertTriangle, Clock, Crosshair, Tag, Info,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MILITARY_ICONS, SUBCATEGORY_ICONS, MissileIcon } from "@/components/MilitaryIcons";
import type { PlatformDetail } from "@/lib/api";
import { countryFlag, statusConfig, roleTypeConfig, formatYear } from "@/lib/api";

const ERA_LABELS: Record<string, string> = {
  pioneer: "Pioneer Era (1900–1913)",
  wwi: "First World War (1914–1918)",
  interwar: "Interwar Period (1919–1938)",
  wwii: "Second World War (1939–1945)",
  "cold-war": "Cold War (1946–1991)",
  "post-cold-war": "Post-Cold War (1992–2010)",
  modern: "Modern Era (2011–present)",
};

const SPAN_START = 1900;
const SPAN_END = 2035;

function pct(year: number): number {
  return Math.min(100, Math.max(0, ((year - SPAN_START) / (SPAN_END - SPAN_START)) * 100));
}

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
  for (const [suffix, unit] of UNIT_SUFFIXES) {
    if (key.endsWith(suffix)) {
      const base = key.slice(0, -suffix.length).replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
      return base + unit;
    }
  }
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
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

function Section({ title, icon: Icon, children, className = "" }: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass rounded p-4 ${className}`}>
      <h2 className="label-caps flex items-center gap-1.5 mb-3">
        <Icon className="w-3 h-3 opacity-60" /> {title}
      </h2>
      {children}
    </section>
  );
}

function KeyValue({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="flex justify-between items-baseline py-1.5 border-b border-[hsl(var(--bp-line-faint)/0.35)] last:border-b-0 gap-4">
      <span className="text-[10px] text-[hsl(var(--bp-text-muted))]">{label}</span>
      <span className="data-mono text-[10px] text-[hsl(var(--bp-text))] text-right break-words">{formatValue(value)}</span>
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
        <div className="p-5 space-y-3">
          <div className="h-10 w-72 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-48 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !platform) {
    return (
      <AppShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[hsl(var(--bp-text-muted))]">
          <AlertTriangle className="w-8 h-8 opacity-50" />
          <p className="text-[12px] font-mono">Platform not found</p>
          <Link href="/explorer">
            <span className="tag-chip active inline-flex items-center gap-1 cursor-pointer">
              <ArrowLeft className="w-3 h-3" /> BACK TO EXPLORER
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
        <div className="p-5 lg:p-6 space-y-4 max-w-[1200px] animate-in">
          {/* Back + header */}
          <div className="flex items-start gap-3">
            <Link href="/explorer">
              <span className="tag-chip inline-flex items-center gap-1 cursor-pointer mt-1" data-testid="button-back">
                <ArrowLeft className="w-3 h-3" /> EXPLORER
              </span>
            </Link>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CatIcon className="w-5 h-5 flex-shrink-0 text-[hsl(var(--bp-accent))] opacity-80" />
                <h1 className="text-xl font-bold tracking-tight text-[hsl(var(--bp-text))]" data-testid="text-platform-name">
                  {platform.common_name}
                </h1>
                {statusCfg && (
                  <span className="tag-chip" style={{ borderColor: statusCfg.color, color: statusCfg.color }}>
                    {statusCfg.label.toUpperCase()}
                  </span>
                )}
                {roleCfg && (
                  <span className="tag-chip" style={{ borderColor: roleCfg.color, color: roleCfg.color }}>
                    {roleCfg.label.toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1.5 text-[11px] font-mono text-[hsl(var(--bp-text-muted))] flex-wrap">
                {platform.official_designation && (
                  <span className="text-[hsl(var(--bp-text))]">{platform.official_designation}</span>
                )}
                {platform.nato_reporting_name && <span>NATO: {platform.nato_reporting_name}</span>}
                <span>{platform.manufacturer}</span>
                <span>{countryFlag(platform.country_of_origin)} {platform.country_of_origin}</span>
              </div>
              {platform.description && (
                <p className="mt-2.5 text-[12px] leading-relaxed text-[hsl(var(--bp-text-muted))] max-w-3xl">
                  {platform.description}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {platform.era_id && (
                  <span className="tag-chip"><Clock className="w-2.5 h-2.5 mr-0.5 inline" />{ERA_LABELS[platform.era_id] ?? platform.era_id}</span>
                )}
                <span className="tag-chip">{platform.category_id}{platform.subcategory_id ? ` / ${platform.subcategory_id}` : ""}</span>
                {(platform.tags ?? []).map((t) => (
                  <span key={t} className="tag-chip font-mono">#{t}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Service window */}
          {startYear && (
            <section className="glass rounded p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="label-caps flex items-center gap-1.5">
                  <Clock className="w-3 h-3 opacity-60" /> Service window
                </p>
                <span className="text-[10px] font-mono text-[hsl(var(--bp-text-muted))]">
                  {projected ? "PROJECTED ENTRY " : "ENTERED "}
                  <span className="text-[hsl(var(--bp-accent-text))]">{startYear}</span>
                  {platform.retired_year && (
                    <> · RETIRED <span className="text-[hsl(var(--bp-text))]">{platform.retired_year}</span></>
                  )}
                </span>
              </div>
              <div className="relative h-5">
                <div className="absolute left-0 right-0 top-2 h-1 rounded" style={{ background: "var(--glass-bg-hover)" }} />
                <div
                  className="absolute top-2 h-1 rounded"
                  style={{
                    left: `${pct(startYear)}%`,
                    width: `${Math.max(1, (platform.retired_year ? pct(platform.retired_year) : 100) - pct(startYear))}%`,
                    background: projected ? "hsl(var(--bp-cyan) / 0.7)" : "hsl(var(--bp-accent) / 0.7)",
                  }}
                />
                <div
                  className="absolute top-0 w-0.5 h-5"
                  style={{ left: `${pct(startYear)}%`, background: "hsl(var(--bp-accent))" }}
                  title={`Service entry ${startYear}`}
                />
                {platform.retired_year && (
                  <div
                    className="absolute top-0 w-0.5 h-5"
                    style={{ left: `${pct(platform.retired_year)}%`, background: "hsl(var(--bp-text-muted))" }}
                    title={`Retired ${platform.retired_year}`}
                  />
                )}
              </div>
              <div className="flex justify-between text-[8px] font-mono text-[hsl(var(--bp-text-faint))] mt-0.5">
                <span>1900</span><span>1935</span><span>1970</span><span>2005</span><span>2035</span>
              </div>
            </section>
          )}

          {platform.data_notes && (
            <div className="glass rounded px-3.5 py-2.5 flex items-start gap-2 border-l-2" style={{ borderLeftColor: "hsl(var(--bp-orange))" }}>
              <Info className="w-3.5 h-3.5 text-[hsl(var(--bp-orange))] opacity-80 mt-0.5 flex-shrink-0" />
              <p className="text-[11px] text-[hsl(var(--bp-text-muted))] leading-relaxed">{platform.data_notes}</p>
            </div>
          )}

          {/* Content grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {specEntries.length > 0 && (
              <Section title="Specifications" icon={Shield}>
                {specEntries.map(([k, v]) => (
                  <KeyValue key={k} label={humanize(k)} value={v} />
                ))}
              </Section>
            )}

            {econEntries.length > 0 && (
              <Section title="Economics" icon={DollarSign}>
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
              <Section title={`Armaments (${platform.armaments.length})`} icon={Swords}>
                <div className="space-y-1.5">
                  {platform.armaments.map((a, i) => (
                    <div key={i} className="rounded px-2.5 py-2" style={{ background: "var(--glass-bg)" }}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[11px] font-medium text-[hsl(var(--bp-text))]">
                          {a.weapon_name || a.armament_name || `Armament ${i + 1}`}
                        </p>
                        {a.quantity !== undefined && a.quantity !== null && a.quantity !== "" && (
                          <span className="data-mono text-[10px] text-[hsl(var(--bp-accent-text))]">×{String(a.quantity)}</span>
                        )}
                      </div>
                      <p className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] mt-0.5">
                        {[a.weapon_type, a.caliber_mm ? `${a.caliber_mm} mm` : null].filter(Boolean).join(" // ")}
                      </p>
                      {a.description && (
                        <p className="text-[10px] text-[hsl(var(--bp-text-muted))] mt-1 leading-relaxed">{a.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {platform.operators.length > 0 && (
              <Section title={`Operators (${platform.operators.length})`} icon={Globe}>
                <div className="flex flex-wrap gap-1.5">
                  {platform.operators.map((op, i) => (
                    <span key={i} className="tag-chip">
                      {op.country_code ? `${countryFlag(op.country_code)} ` : ""}
                      {op.country_name || op.operator_name || op.country_code || `Operator ${i + 1}`}
                      {op.quantity ? ` (${String(op.quantity)})` : ""}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {platform.conflicts.length > 0 && (
              <Section title={`Combat history (${platform.conflicts.length})`} icon={Swords}>
                {platform.conflicts.map((c, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5 border-b border-[hsl(var(--bp-line-faint)/0.35)] last:border-b-0">
                    <span className="text-[11px] text-[hsl(var(--bp-text))]">{c.conflict_name}</span>
                    {(c.start_year || c.end_year) && (
                      <span className="text-[10px] font-mono text-[hsl(var(--bp-text-faint))] tabular-nums">
                        {formatYear(c.start_year)}{c.end_year ? `–${c.end_year}` : ""}
                      </span>
                    )}
                  </div>
                ))}
              </Section>
            )}

            {platform.sources.length > 0 && (
              <Section title={`Sources (${platform.sources.length})`} icon={BookOpen} className={platform.conflicts.length === 0 ? "lg:col-span-2" : ""}>
                <div className="space-y-2">
                  {platform.sources.map((s, i) => (
                    <div key={i} className="rounded px-2.5 py-2" style={{ background: "var(--glass-bg)" }}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-medium text-[hsl(var(--bp-text))]">{s.source_name || "Source"}</span>
                        {s.reliability_rating && (
                          <span className="tag-chip font-mono">{s.reliability_rating.toUpperCase()}</span>
                        )}
                        {s.access_date && (
                          <span className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))]">accessed {s.access_date}</span>
                        )}
                        {s.source_url && (
                          <a
                            href={s.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-mono text-[hsl(var(--bp-accent-text))] hover:underline"
                          >
                            SOURCE <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      {s.notes && (
                        <p className="text-[10px] text-[hsl(var(--bp-text-muted))] mt-1 leading-relaxed">{s.notes}</p>
                      )}
                      {s.source_url && (
                        <p className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] mt-0.5 break-all">{s.source_url}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>

          {/* Raw tags footer */}
          <div className="flex items-center gap-2 text-[9px] font-mono text-[hsl(var(--bp-text-faint))] pb-2 flex-wrap">
            <Tag className="w-3 h-3 opacity-50" />
            <span>RECORD ID: {platform.platform_id}</span>
            <span>//</span>
            <span>{(platform.tags ?? []).length} TAGS</span>
            <span>//</span>
            <span>{platform.sources.length} CITATIONS</span>
            <Link href={`/compare`}>
              <span className="ml-2 text-[hsl(var(--bp-accent-text))] hover:underline cursor-pointer">COMPARE PLATFORMS</span>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
