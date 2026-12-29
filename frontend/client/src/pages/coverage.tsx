import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ExternalLink } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { CoverageResponse } from "@/lib/api";
import { statusConfig } from "@/lib/api";

const DOMAINS = [
  { id: "air", label: "Air", icon: FighterJetIcon, color: "hsl(203 27% 60%)" },
  { id: "land", label: "Land", icon: TankIcon, color: "hsl(103 22% 56%)" },
  { id: "sea", label: "Sea", icon: WarshipIcon, color: "hsl(219 24% 62%)" },
  { id: "munition", label: "Munition", icon: MissileIcon, color: "hsl(32 51% 62%)" },
];

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-t border-[hsl(var(--bp-line))] pt-3">
      <p className="text-xs text-[hsl(var(--bp-text-muted))]">{label}</p>
      <p className="mt-1 font-serif text-[26px] leading-none tabular-nums text-[hsl(var(--bp-text))]">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs leading-snug text-[hsl(var(--bp-text-faint))]">{hint}</p>}
    </div>
  );
}

function SmallMetric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-[hsl(var(--bp-text-faint))]">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm tabular-nums text-[hsl(var(--bp-text))]">
        {value}
        {hint && <span className="ml-1.5 font-sans text-xs text-[hsl(var(--bp-text-faint))]">{hint}</span>}
      </dd>
    </div>
  );
}

function Section({ title, note, children, className = "" }: {
  title: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`border-t border-[hsl(var(--bp-line))] pt-4 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-serif text-[22px] text-[hsl(var(--bp-text))]">{title}</h2>
        {note && <span className="text-xs text-[hsl(var(--bp-text-faint))]">{note}</span>}
      </div>
      <div className="mt-4">{children}</div>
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
        <div className="space-y-4 p-6 lg:p-10">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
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
        <div className="mx-auto max-w-[1240px] space-y-10 px-5 py-7 lg:px-10 lg:py-10">
          <header>
            <h1 className="font-serif text-[34px] leading-tight text-[hsl(var(--bp-text))]">
              Coverage notes
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
              {coverage.scope_statement} Every figure below is computed from the shipped SQLite database and exposed
              through <code className="font-mono text-[hsl(var(--bp-accent-text))]">/api/v1/coverage</code>.
            </p>
          </header>

          <section className="grid grid-cols-2 gap-x-5 gap-y-5 md:grid-cols-4">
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

          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">Domain by era</h2>
              <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                Platform counts; shaded cells show relative density
              </span>
            </div>
            <div className="mt-3 overflow-x-auto border-t border-[hsl(var(--bp-line))]">
              <table className="intel-table" data-testid="coverage-matrix">
                <thead>
                  <tr>
                    <th>Era</th>
                    <th>Years</th>
                    {DOMAINS.map((d) => (
                      <th key={d.id} style={{ textAlign: "right" }}>
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <d.icon className="h-3.5 w-3.5 opacity-70" style={{ color: d.color }} />
                          {d.label}
                        </span>
                      </th>
                    ))}
                    <th style={{ textAlign: "right" }}>Total</th>
                    <th>Floor</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.era_coverage.map((era) => (
                    <tr key={era.era_id} className="!cursor-default">
                      <td className="font-medium text-[hsl(var(--bp-text))]">{era.era_name}</td>
                      <td className="font-mono tabular-nums text-[hsl(var(--bp-text-faint))]">
                        {era.start_year}–{era.end_year ?? "now"}
                      </td>
                      {DOMAINS.map((d) => {
                        const count = era.domains[d.id] ?? 0;
                        const intensity = count ? 0.08 + (count / maxCell) * 0.28 : 0;
                        return (
                          <td key={d.id} style={{ textAlign: "right" }}>
                            <span
                              className="inline-block min-w-[36px] rounded-sm px-1.5 py-0.5 text-right font-mono text-xs tabular-nums"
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
                      <td className="text-right font-mono tabular-nums">{era.platform_count}</td>
                      <td>
                        <span className="text-xs text-[hsl(var(--bp-text-muted))]">
                          {era.meets_era_floor ? "Met" : "Gap"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="!cursor-default bg-[hsl(var(--bp-surface))]">
                    <td className="font-semibold text-[hsl(var(--bp-text))]">All eras</td>
                    <td className="font-mono tabular-nums text-[hsl(var(--bp-text-faint))]">
                      {coverage.era_coverage[0]?.start_year}–now
                    </td>
                    {DOMAINS.map((d) => {
                      const total = coverage.domain_coverage.find((x) => x.category_id === d.id)?.platform_count ?? 0;
                      return (
                        <td key={d.id} className="text-right font-mono tabular-nums">{total}</td>
                      );
                    })}
                    <td className="text-right font-mono tabular-nums text-[hsl(var(--bp-text))]">
                      {coverage.total_platforms}
                    </td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
              {coverage.domain_coverage.map((d) => (
                <Link key={d.category_id} href={`/explorer?category=${d.category_id}`}>
                  <span className="cursor-pointer text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-accent-text))]">
                    {d.category_name}{" "}
                    <span className="font-mono tabular-nums text-[hsl(var(--bp-text-faint))]">
                      {d.platform_count} · {d.eras_present.length} eras
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-x-10 gap-y-10 xl:grid-cols-2">
            <Section title="Citation integrity" note="Every platform carries at least one source">
              <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
                <SmallMetric label="Citations" value={totalSources.toLocaleString()} />
                <SmallMetric
                  label="Per platform"
                  value={String(coverage.sources.average_per_platform)}
                  hint={`min ${coverage.sources.min_per_platform}`}
                />
                <SmallMetric label="Distinct hosts" value={String(coverage.sources.distinct_hosts)} />
                <SmallMetric label="With 2+ sources" value={coverage.sources.platforms_with_2plus.toLocaleString()} />
                <SmallMetric label="With 3+ sources" value={coverage.sources.platforms_with_3plus.toLocaleString()} />
                <SmallMetric
                  label="Uncited"
                  value={String(coverage.sources.platforms_without_citations)}
                  hint="must remain 0"
                />
              </dl>

              <div className="mt-5">
                <p className="text-xs text-[hsl(var(--bp-text-faint))]">Reliability mix</p>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[hsl(var(--bp-text-muted))]">
                  {Object.entries(coverage.sources.by_reliability).map(([rating, n]) => (
                    <span key={rating}>
                      {rating}: <span className="font-mono tabular-nums text-[hsl(var(--bp-text))]">{n}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs text-[hsl(var(--bp-text-faint))]">Top source hosts</p>
                <div className="mt-2 space-y-2">
                  {coverage.sources.top_hosts.slice(0, 8).map((h) => (
                    <div key={h.host} className="flex items-center gap-3">
                      <span className="w-44 truncate font-mono text-xs text-[hsl(var(--bp-text-muted))]">
                        {h.host}
                      </span>
                      <div className="h-1 flex-1 overflow-hidden rounded-sm bg-[hsl(var(--bp-surface-2))]">
                        <div
                          className="h-full"
                          style={{ width: `${(h.count / maxHost) * 100}%`, background: "hsl(var(--bp-accent))" }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                        {h.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            <Section title="Data quality" note="Completeness across the shipped records">
              <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
                <SmallMetric
                  label="With unit cost"
                  value={coverage.data_quality.platforms_with_unit_cost.toLocaleString()}
                />
                <SmallMetric
                  label="With tags"
                  value={coverage.data_quality.platforms_with_tags.toLocaleString()}
                />
                <SmallMetric label="Average tags" value={String(coverage.data_quality.average_tags)} />
                <SmallMetric
                  label="Projected future entries"
                  value={String(coverage.data_quality.platforms_with_future_expected_year)}
                  hint="expected service year"
                />
                <SmallMetric
                  label="Historical eras"
                  value={String(coverage.era_coverage.length)}
                  hint="all met"
                />
                <SmallMetric label="Domains" value={String(coverage.domain_coverage.length)} />
              </dl>

              <div className="mt-5">
                <p className="text-xs text-[hsl(var(--bp-text-faint))]">Status distribution</p>
                <div className="mt-2 space-y-2">
                  {statusEntries.map(([status, count]) => {
                    const cfg = statusConfig[status];
                    return (
                      <div key={status} className="flex items-center gap-3">
                        <span className="w-32 truncate text-xs text-[hsl(var(--bp-text-muted))]">
                          {cfg?.label ?? status.replace(/_/g, " ")}
                        </span>
                        <div className="h-1 flex-1 overflow-hidden rounded-sm bg-[hsl(var(--bp-surface-2))]">
                          <div
                            className="h-full"
                            style={{
                              width: `${(count / maxStatus) * 100}%`,
                              background: cfg?.color ?? "hsl(var(--bp-accent))",
                            }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="mt-5 border-t border-[hsl(var(--bp-line-faint))] pt-3 text-xs leading-relaxed text-[hsl(var(--bp-text-muted))]">
                Scope limits: this is a curated, representative catalog, not every system ever fielded.
                Legacy entries inherited from earlier releases carry combat-history descriptions and were
                reviewed for taxonomy, dates, and citation URLs. Re-run the coverage report after each data change.
              </p>
            </Section>

            <Section title="Geographic spread" note={`${coverage.geography.distinct_origin_countries} origin countries`}>
              <div className="flex h-2.5 overflow-hidden rounded-sm bg-[hsl(var(--bp-surface-2))]">
                <div
                  style={{
                    width: `${(1 - coverage.geography.non_us_share) * 100}%`,
                    background: "hsl(var(--bp-cyan))",
                  }}
                  title={`US: ${coverage.geography.us_platforms}`}
                />
                <div
                  style={{
                    width: `${coverage.geography.non_us_share * 100}%`,
                    background: "hsl(var(--bp-accent))",
                  }}
                  title={`Non-US: ${coverage.geography.non_us_platforms}`}
                />
              </div>
              <div className="mt-2 flex justify-between font-mono text-xs tabular-nums">
                <span className="text-[hsl(var(--bp-text-muted))]">US {coverage.geography.us_platforms}</span>
                <span className="text-[hsl(var(--bp-accent-text))]">
                  Non-US {coverage.geography.non_us_platforms} ({Math.round(coverage.geography.non_us_share * 100)}%)
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
                Platforms span {coverage.geography.distinct_origin_countries} countries of origin. The full country
                breakdown is available from the facets endpoint and the explorer filters.
              </p>
            </Section>

            <Section title="Open data exports" note="Rebuilt by one export pipeline">
              <p className="text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
                The same records are published in the repository in four formats:
              </p>
              <div className="mt-3 border-t border-[hsl(var(--bp-line-faint))]">
                {[
                  { name: "JSON", path: "data/json/platforms.json" },
                  { name: "CSV", path: "data/csv/platforms.csv" },
                  { name: "SQLite", path: "data/sql/military_hardware.db" },
                  { name: "SQL dump", path: "data/sql/military_hardware_dump.sql" },
                ].map((f) => (
                  <div
                    key={f.name}
                    className="flex items-baseline justify-between gap-4 border-b border-[hsl(var(--bp-line-faint))] py-2.5"
                  >
                    <span className="text-sm text-[hsl(var(--bp-text))]">{f.name}</span>
                    <span className="truncate font-mono text-xs text-[hsl(var(--bp-text-faint))]">{f.path}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <a
                  href="https://github.com/duketopceo/open-military-hardware-db"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[hsl(var(--bp-text-muted))] underline-offset-4 hover:text-[hsl(var(--bp-text))] hover:underline"
                >
                  GitHub repository <ExternalLink className="h-3 w-3" />
                </a>
                <Link href="/explorer">
                  <span className="cursor-pointer text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
                    Browse the catalog
                  </span>
                </Link>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
