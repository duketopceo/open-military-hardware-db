import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ShieldCheck, BookOpen, Globe, Layers, AlertCircle, ExternalLink, Database,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { CoverageResponse } from "@/lib/api";
import { statusConfig } from "@/lib/api";

const DOMAINS = [
  { id: "air", label: "Air", icon: FighterJetIcon, color: "hsl(200 60% 55%)" },
  { id: "land", label: "Land", icon: TankIcon, color: "hsl(142 45% 45%)" },
  { id: "sea", label: "Sea", icon: WarshipIcon, color: "hsl(220 50% 60%)" },
  { id: "munition", label: "Munition", icon: MissileIcon, color: "hsl(38 80% 55%)" },
];

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="glass rounded px-3 py-2.5">
      <p className="label-caps">{label}</p>
      <p className="data-mono text-lg text-[hsl(var(--bp-text))] mt-0.5 leading-none">{value}</p>
      {hint && <p className="text-[10px] text-[hsl(var(--bp-text-faint))] mt-1">{hint}</p>}
    </div>
  );
}

function Panel({ title, icon: Icon, children, className = "" }: {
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

export default function CoveragePage() {
  const { data: coverage, isLoading } = useQuery<CoverageResponse>({
    queryKey: ["/api/v1/coverage"],
  });

  if (isLoading || !coverage) {
    return (
      <AppShell>
        <div className="p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
          ))}
        </div>
      </AppShell>
    );
  }

  const maxCell = Math.max(
    1,
    ...coverage.era_coverage.flatMap((e) => DOMAINS.map((d) => e.domains[d.id] ?? 0)),
  );
  const totalSources = coverage.sources.total_citations;
  const maxHost = Math.max(1, ...coverage.sources.top_hosts.map((h) => h.count));
  const statusEntries = Object.entries(coverage.data_quality.status_counts).sort((a, b) => b[1] - a[1]);
  const maxStatus = Math.max(1, ...statusEntries.map(([, n]) => n));

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="p-5 lg:p-6 space-y-4 max-w-[1400px] animate-in">
          {/* Header */}
          <header>
            <div className="flex items-center gap-2 flex-wrap">
              <ShieldCheck className="w-4 h-4 text-[hsl(var(--bp-accent))] opacity-70" />
              <h1 className="text-lg font-bold tracking-tight text-[hsl(var(--bp-text))]">Coverage Contract</h1>
              <span className="tag-chip active font-mono">LIVE FROM DATABASE</span>
            </div>
            <p className="text-[11px] text-[hsl(var(--bp-text-muted))] mt-1.5 max-w-4xl leading-relaxed">
              {coverage.scope_statement} Every figure below is computed from the shipped SQLite database and exposed
              through <code className="font-mono text-[hsl(var(--bp-accent-text))]">/api/v1/coverage</code>.
            </p>
          </header>

          {/* Scorecard */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Metric
              label="Platforms"
              value={coverage.total_platforms.toLocaleString()}
              hint="Curated records, all cited"
            />
            <Metric
              label="Service span"
              value={`${coverage.date_range.earliest_entered_service?.entered_service_year ?? "—"}–${coverage.date_range.latest_active_or_projected?.year ?? "—"}`}
              hint={`Oldest: ${coverage.date_range.earliest_entered_service?.common_name ?? "n/a"}`}
            />
            <Metric
              label="Platforms by 1945"
              value={coverage.pre_1946_platforms.toLocaleString()}
              hint="World War II era and earlier"
            />
            <Metric
              label="Origin countries"
              value={String(coverage.geography.distinct_origin_countries)}
              hint={`${coverage.geography.non_us_platforms} non-US (${Math.round(coverage.geography.non_us_share * 100)}%)`}
            />
          </section>

          {/* Domain x era matrix */}
          <Panel title="Domain × era coverage" icon={Layers}>
            <div className="overflow-x-auto">
              <table className="intel-table" data-testid="coverage-matrix">
                <thead>
                  <tr>
                    <th>Era</th>
                    <th>Years</th>
                    {DOMAINS.map((d) => (
                      <th key={d.id} style={{ textAlign: "right" }}>
                        <span className="inline-flex items-center gap-1 justify-end">
                          <d.icon className="w-3 h-3 opacity-60" style={{ color: d.color }} />
                          {d.label}
                        </span>
                      </th>
                    ))}
                    <th style={{ textAlign: "right" }}>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.era_coverage.map((era) => (
                    <tr key={era.era_id} className="cursor-default">
                      <td className="text-[hsl(var(--bp-text))] font-medium">{era.era_name}</td>
                      <td className="font-mono text-[hsl(var(--bp-text-faint))] tabular-nums">
                        {era.start_year}–{era.end_year ?? "now"}
                      </td>
                      {DOMAINS.map((d) => {
                        const count = era.domains[d.id] ?? 0;
                        const intensity = count ? 0.12 + (count / maxCell) * 0.45 : 0;
                        return (
                          <td key={d.id} style={{ textAlign: "right" }}>
                            <span
                              className="inline-block min-w-[34px] text-right px-1.5 py-0.5 rounded data-mono text-[11px] tabular-nums"
                              style={{
                                background: count ? `hsl(var(--bp-accent) / ${intensity})` : "transparent",
                                color: count ? "hsl(var(--bp-text))" : "hsl(var(--bp-text-faint))",
                              }}
                            >
                              {count || "—"}
                            </span>
                          </td>
                        );
                      })}
                      <td className="data-mono text-right" style={{ textAlign: "right" }}>{era.platform_count}</td>
                      <td>
                        <span className={`tag-chip ${era.meets_era_floor ? "active" : ""}`}>
                          {era.meets_era_floor ? "MET" : "GAP"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="cursor-default" style={{ borderTop: "1px solid hsl(var(--bp-line))" }}>
                    <td className="text-[hsl(var(--bp-accent-text))] font-semibold">All eras</td>
                    <td className="font-mono text-[hsl(var(--bp-text-faint))]">
                      {coverage.era_coverage[0]?.start_year}–now
                    </td>
                    {DOMAINS.map((d) => {
                      const total = coverage.domain_coverage.find((x) => x.category_id === d.id)?.platform_count ?? 0;
                      return (
                        <td key={d.id} className="data-mono" style={{ textAlign: "right" }}>{total}</td>
                      );
                    })}
                    <td className="data-mono text-[hsl(var(--bp-accent-text))]" style={{ textAlign: "right" }}>
                      {coverage.total_platforms}
                    </td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 pt-3 border-t border-[hsl(var(--bp-line-faint))]">
              {coverage.domain_coverage.map((d) => (
                <Link key={d.category_id} href={`/explorer?category=${d.category_id}`}>
                  <span className="text-[10px] font-mono text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-accent-text))] cursor-pointer">
                    {d.category_name.toUpperCase()} {d.platform_count} · {d.eras_present.length} eras
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Sources */}
            <Panel title="Citation integrity" icon={BookOpen}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                <Metric label="Citations" value={totalSources.toLocaleString()} />
                <Metric label="Per platform" value={String(coverage.sources.average_per_platform)} hint={`min ${coverage.sources.min_per_platform}`} />
                <Metric label="Distinct hosts" value={String(coverage.sources.distinct_hosts)} />
                <Metric label="With 2+ sources" value={coverage.sources.platforms_with_2plus.toLocaleString()} />
                <Metric label="With 3+ sources" value={coverage.sources.platforms_with_3plus.toLocaleString()} />
                <Metric label="Uncited" value={String(coverage.sources.platforms_without_citations)} hint="must remain 0" />
              </div>

              <p className="label-caps mb-1.5">Reliability mix</p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {Object.entries(coverage.sources.by_reliability).map(([rating, n]) => (
                  <span key={rating} className="tag-chip">
                    {rating}: <span className="data-mono ml-1">{n}</span>
                  </span>
                ))}
              </div>

              <p className="label-caps mb-1.5">Top source hosts</p>
              <div className="space-y-1">
                {coverage.sources.top_hosts.slice(0, 8).map((h) => (
                  <div key={h.host} className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-[hsl(var(--bp-text-muted))] w-44 truncate">{h.host}</span>
                    <div className="flex-1 h-1.5 rounded overflow-hidden" style={{ background: "var(--glass-bg)" }}>
                      <div
                        className="h-full rounded"
                        style={{ width: `${(h.count / maxHost) * 100}%`, background: "hsl(var(--bp-accent) / 0.6)" }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] tabular-nums w-8 text-right">{h.count}</span>
                  </div>
                ))}
              </div>
            </Panel>

            {/* Data quality */}
            <Panel title="Data quality" icon={Database}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
                <Metric label="With unit cost" value={coverage.data_quality.platforms_with_unit_cost.toLocaleString()} />
                <Metric label="With tags" value={coverage.data_quality.platforms_with_tags.toLocaleString()} />
                <Metric label="Avg tags" value={String(coverage.data_quality.average_tags)} />
                <Metric label="Projected future entries" value={String(coverage.data_quality.platforms_with_future_expected_year)} hint="expected service year" />
                <Metric label="Historical eras" value={String(coverage.era_coverage.length)} hint="all met" />
                <Metric label="Domains" value={String(coverage.domain_coverage.length)} />
              </div>

              <p className="label-caps mb-1.5">Status distribution</p>
              <div className="space-y-1.5">
                {statusEntries.map(([status, count]) => {
                  const cfg = statusConfig[status];
                  return (
                    <div key={status} className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-[hsl(var(--bp-text-muted))] w-28 truncate uppercase">
                        {cfg?.label ?? status.replace(/_/g, " ")}
                      </span>
                      <div className="flex-1 h-1.5 rounded overflow-hidden" style={{ background: "var(--glass-bg)" }}>
                        <div
                          className="h-full rounded"
                          style={{ width: `${(count / maxStatus) * 100}%`, background: cfg?.color ?? "hsl(var(--bp-accent))" }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] tabular-nums w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 mt-3 pt-3 border-t border-[hsl(var(--bp-line-faint))]">
                <AlertCircle className="w-3.5 h-3.5 text-[hsl(var(--bp-orange))] opacity-70 mt-0.5 flex-shrink-0" />
                <p className="text-[10px] text-[hsl(var(--bp-text-muted))] leading-relaxed">
                  Scope limits: this is a curated, representative catalog — not every system ever fielded.
                  Legacy entries inherited from earlier releases carry combat-history descriptions and were
                  reviewed for taxonomy, dates, and citation URLs; open the coverage report after each data change.
                </p>
              </div>
            </Panel>

            {/* Geography */}
            <Panel title="Geographic spread" icon={Globe} className="xl:col-span-1">
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex h-3 rounded overflow-hidden" style={{ background: "var(--glass-bg)" }}>
                    <div
                      style={{
                        width: `${(1 - coverage.geography.non_us_share) * 100}%`,
                        background: "hsl(var(--bp-cyan) / 0.6)",
                      }}
                      title={`US: ${coverage.geography.us_platforms}`}
                    />
                    <div
                      style={{
                        width: `${coverage.geography.non_us_share * 100}%`,
                        background: "hsl(var(--bp-accent) / 0.65)",
                      }}
                      title={`Non-US: ${coverage.geography.non_us_platforms}`}
                    />
                  </div>
                  <div className="flex justify-between mt-1.5 text-[10px] font-mono">
                    <span className="text-[hsl(var(--bp-cyan))]">US {coverage.geography.us_platforms}</span>
                    <span className="text-[hsl(var(--bp-accent-text))]">
                      OTHER {coverage.geography.non_us_platforms} ({Math.round(coverage.geography.non_us_share * 100)}%)
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-[hsl(var(--bp-text-muted))] leading-relaxed mt-3">
                Platforms span {coverage.geography.distinct_origin_countries} countries of origin. The full country
                breakdown is available from the facets endpoint and the explorer filters.
              </p>
            </Panel>

            {/* Exports */}
            <Panel title="Open data exports" icon={Database} className="xl:col-span-1">
              <p className="text-[11px] text-[hsl(var(--bp-text-muted))] leading-relaxed">
                The same records are published in the repository in four formats, rebuilt by one export pipeline:
              </p>
              <div className="grid grid-cols-2 gap-2 mt-3">
                {[
                  { name: "JSON", path: "data/json/platforms.json" },
                  { name: "CSV", path: "data/csv/platforms.csv" },
                  { name: "SQLite", path: "data/sql/military_hardware.db" },
                  { name: "SQL dump", path: "data/sql/military_hardware_dump.sql" },
                ].map((f) => (
                  <div key={f.name} className="glass rounded px-2.5 py-2">
                    <p className="text-[10px] font-semibold tracking-wide text-[hsl(var(--bp-text))]">{f.name}</p>
                    <p className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] truncate">{f.path}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <a
                  href="https://github.com/duketopceo/open-military-hardware-db"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tag-chip inline-flex items-center gap-1 hover:text-[hsl(var(--bp-accent-text))]"
                >
                  GITHUB <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <Link href="/explorer">
                  <span className="tag-chip active cursor-pointer">BROWSE THE CATALOG</span>
                </Link>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
