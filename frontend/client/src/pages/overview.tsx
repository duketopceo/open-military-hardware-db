import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import {
  ArrowRight, Check, Copy, ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type {
  StatsResponse, CoverageResponse, LensesResponse, Lens,
} from "@/lib/api";
import { countryFlag } from "@/lib/api";

const DOMAIN_META: Record<string, { label: string; icon: React.ElementType; accent: string }> = {
  air: { label: "Air", icon: FighterJetIcon, accent: "hsl(203 27% 60%)" },
  land: { label: "Land", icon: TankIcon, accent: "hsl(103 22% 56%)" },
  sea: { label: "Sea", icon: WarshipIcon, accent: "hsl(219 24% 62%)" },
  munition: { label: "Munition", icon: MissileIcon, accent: "hsl(32 51% 62%)" },
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      onClick={onCopy}
      className="inline-flex flex-shrink-0 items-center gap-1 text-xs text-[hsl(var(--bp-text-faint))] hover:text-[hsl(var(--bp-accent-text))]"
      aria-label={label}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Fact({
  label, value, hint, testId,
}: {
  label: string;
  value: string;
  hint: string;
  testId: string;
}) {
  return (
    <div className="border-t border-[hsl(var(--bp-line))] pt-3">
      <p className="text-xs text-[hsl(var(--bp-text-muted))]">{label}</p>
      <p
        className="mt-1 font-serif text-[30px] leading-none text-[hsl(var(--bp-text))]"
        data-testid={testId}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs leading-snug text-[hsl(var(--bp-text-faint))]">{hint}</p>
    </div>
  );
}

function LensRow({ lens }: { lens: Lens }) {
  return (
    <article className="grid grid-cols-1 gap-3 border-t border-[hsl(var(--bp-line-faint))] py-6 lg:grid-cols-[230px_1fr] lg:gap-8">
      <div>
        <h3 className="font-serif text-[22px] leading-tight text-[hsl(var(--bp-text))]">{lens.title}</h3>
        <p className="mt-1 text-xs text-[hsl(var(--bp-text-faint))]">{lens.subtitle}</p>
      </div>
      <div className="min-w-0">
        <p className="max-w-3xl text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
          {lens.description}
        </p>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[hsl(var(--bp-text-muted))]">
          {lens.stats.map((s) => (
            <span key={s.label}>
              {s.label}:{" "}
              <span className="font-mono tabular-nums text-[hsl(var(--bp-text))]">{s.value}</span>
            </span>
          ))}
        </div>

        <p className="mt-3 text-sm text-[hsl(var(--bp-text-muted))]">
          <span className="text-[hsl(var(--bp-text-faint))]">Records: </span>
          {lens.featured.map((f, i) => (
            <span key={f.platform_id}>
              {i > 0 && <span className="text-[hsl(var(--bp-text-faint))]">, </span>}
              <Link href={`/platform/${f.platform_id}`}>
                <span className="cursor-pointer text-[hsl(var(--bp-accent-text))] underline-offset-2 hover:underline">
                  {countryFlag(f.country_of_origin)} {f.common_name}
                </span>
              </Link>
            </span>
          ))}
        </p>

        <details className="mt-3 text-xs">
          <summary className="cursor-pointer select-none text-[hsl(var(--bp-text-faint))] hover:text-[hsl(var(--bp-text-muted))]">
            API queries
          </summary>
          <div className="mt-2 space-y-1.5">
            {lens.queries.map((q) => (
              <div key={q.endpoint} className="flex items-center gap-3 font-mono">
                <span className="w-28 flex-shrink-0 text-[hsl(var(--bp-text-muted))]">{q.label}</span>
                <code className="min-w-0 flex-1 truncate text-[hsl(var(--bp-text-faint))]">{q.endpoint}</code>
                <CopyButton text={q.endpoint} label={`Copy ${q.label} endpoint`} />
              </div>
            ))}
          </div>
        </details>
      </div>
    </article>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6 p-6 lg:p-10">
      <div className="h-10 w-80 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
        ))}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { data: stats } = useQuery<StatsResponse>({ queryKey: ["/api/v1/stats"] });
  const { data: coverage } = useQuery<CoverageResponse>({ queryKey: ["/api/v1/coverage"] });
  const { data: lenses } = useQuery<LensesResponse>({ queryKey: ["/api/v1/lenses"] });

  const loading = !stats || !coverage || !lenses;

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {loading ? (
          <OverviewSkeleton />
        ) : (
          <div className="mx-auto max-w-[1240px] space-y-12 px-5 py-7 lg:px-10 lg:py-10">
            <header>
              <h1 className="max-w-4xl font-serif text-[38px] leading-[1.08] text-[hsl(var(--bp-text))] sm:text-[48px] lg:text-[56px]">
                A cited record of military hardware,
                from 1903 to the present.
              </h1>
              <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[hsl(var(--bp-text-muted))]">
                {coverage.scope_statement}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <Link href="/explorer">
                  <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[hsl(var(--bp-accent))] px-3.5 py-2 font-medium text-[hsl(60_8%_8%)] hover:bg-[hsl(var(--bp-accent)/0.9)]">
                    Open explorer <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
                <Link href="/timeline">
                  <span className="cursor-pointer text-[hsl(var(--bp-text-muted))] underline-offset-4 hover:text-[hsl(var(--bp-text))] hover:underline">
                    Browse timeline
                  </span>
                </Link>
                <Link href="/coverage">
                  <span className="cursor-pointer text-[hsl(var(--bp-text-muted))] underline-offset-4 hover:text-[hsl(var(--bp-text))] hover:underline">
                    Coverage notes
                  </span>
                </Link>
              </div>
            </header>

            <section className="grid grid-cols-2 gap-x-5 gap-y-6 md:grid-cols-3 xl:grid-cols-5">
              <Fact
                label="Indexed platforms"
                value={stats.platforms_count.toLocaleString()}
                hint="Curated systems across four domains"
                testId="stat-indexed-platforms"
              />
              <Fact
                label="Service span"
                value={`${coverage.date_range.earliest_entered_service?.entered_service_year ?? "—"}–${coverage.date_range.latest_active_or_projected?.year ?? "—"}`}
                hint={`Earliest: ${coverage.date_range.earliest_entered_service?.common_name ?? "n/a"}`}
                testId="stat-service-span"
              />
              <Fact
                label="Source citations"
                value={stats.sources_count.toLocaleString()}
                hint={`${coverage.sources.average_per_platform} per platform, minimum ${coverage.sources.min_per_platform}`}
                testId="stat-source-citations"
              />
              <Fact
                label="Historical eras"
                value={String(coverage.era_coverage.length)}
                hint="Pioneer era through modern, all populated"
                testId="stat-historical-eras"
              />
              <Fact
                label="Origin countries"
                value={String(coverage.geography.distinct_origin_countries)}
                hint={`${Math.round(coverage.geography.non_us_share * 100)}% non-US systems`}
                testId="stat-origin-countries"
              />
            </section>

            <section>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">Collection</h2>
                <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                  {Object.keys(stats.subcategories ?? {}).length} subcategories
                </span>
              </div>
              <div className="mt-3 border-t border-[hsl(var(--bp-line))]">
                {coverage.domain_coverage.map((domain) => {
                  const meta = DOMAIN_META[domain.category_id];
                  const Icon = meta?.icon ?? MissileIcon;
                  const share = stats.platforms_count
                    ? Math.round((domain.platform_count / stats.platforms_count) * 100)
                    : 0;
                  return (
                    <Link key={domain.category_id} href={`/explorer?category=${domain.category_id}`}>
                      <div className="flex cursor-pointer items-center gap-3 border-b border-[hsl(var(--bp-line-faint))] px-1 py-3.5 transition-colors hover:bg-[hsl(var(--bp-surface))] sm:gap-4">
                        <span className="flex w-32 flex-shrink-0 items-center gap-2.5 text-sm text-[hsl(var(--bp-text))] sm:w-40">
                          <Icon className="h-4 w-4" style={{ color: meta?.accent }} />
                          {meta?.label ?? domain.category_name}
                        </span>
                        <span className="hidden h-1 flex-1 overflow-hidden rounded-sm bg-[hsl(var(--bp-surface-2))] sm:block">
                          <span
                            className="block h-full"
                            style={{ width: `${share}%`, background: meta?.accent ?? "hsl(var(--bp-accent))" }}
                          />
                        </span>
                        <span className="flex-1 text-xs text-[hsl(var(--bp-text-faint))] sm:hidden">
                          {domain.eras_present.length} eras
                        </span>
                        <span className="hidden w-36 text-xs text-[hsl(var(--bp-text-faint))] sm:block">
                          {domain.eras_present.length} eras
                        </span>
                        <span className="w-12 text-right font-mono text-sm tabular-nums text-[hsl(var(--bp-text))]">
                          {domain.platform_count}
                        </span>
                        <span className="w-10 text-right font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                          {share}%
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">By era</h2>
                <Link href="/timeline">
                  <span className="inline-flex cursor-pointer items-center gap-1 text-xs text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
                    Open timeline <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              </div>
              <div className="mt-3 flex overflow-x-auto border-t border-[hsl(var(--bp-line))]">
                {coverage.era_coverage.map((era) => (
                  <Link key={era.era_id} href={`/timeline?era=${era.era_id}`}>
                    <div className="min-w-[142px] cursor-pointer border-r border-[hsl(var(--bp-line-faint))] px-3 py-3 transition-colors hover:bg-[hsl(var(--bp-surface))]">
                      <p className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                        {era.start_year}–{era.end_year ?? "now"}
                      </p>
                      <p className="mt-1 text-sm leading-tight text-[hsl(var(--bp-text))]">{era.era_name}</p>
                      <p className="mt-2 font-mono text-lg tabular-nums text-[hsl(var(--bp-text-muted))]">
                        {era.platform_count}
                      </p>
                      <div className="mt-2 flex gap-1">
                        {(["air", "land", "sea", "munition"] as const).map((d) => (
                          <span
                            key={d}
                            title={`${d}: ${era.domains[d] ?? 0}`}
                            className="h-1.5 w-1.5 rounded-sm"
                            style={{
                              background: (era.domains[d] ?? 0) > 0
                                ? DOMAIN_META[d].accent
                                : "hsl(var(--bp-line-faint))",
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            <section>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">Research lenses</h2>
                <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                  Featured records by audience
                </span>
              </div>
              <div className="mt-3">
                {lenses.lenses.map((lens) => (
                  <LensRow key={lens.id} lens={lens} />
                ))}
              </div>
            </section>

            <section className="border-t border-[hsl(var(--bp-line))] pt-6">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[230px_1fr] lg:gap-8">
                <div>
                  <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">Provenance</h2>
                </div>
                <div>
                  <p className="max-w-3xl text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
                    Every platform cites at least {coverage.sources.min_per_platform} publicly accessible sources
                    {" "}({coverage.sources.total_citations.toLocaleString()} citations across {coverage.sources.distinct_hosts} hosts;
                    {" "}{coverage.sources.platforms_with_2plus.toLocaleString()} of {coverage.total_platforms.toLocaleString()} records carry two or more).
                    Data ships as JSON, CSV, SQL, and SQLite in the repository, and the same records power this dashboard through the REST API.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-xs text-[hsl(var(--bp-text-faint))]">
                    {coverage.sources.top_hosts.slice(0, 6).map((h) => (
                      <span key={h.host}>
                        {h.host} <span className="text-[hsl(var(--bp-text-muted))]">{h.count}</span>
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <Link href="/coverage">
                      <span className="cursor-pointer text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline">
                        Full coverage notes
                      </span>
                    </Link>
                    <a
                      href="https://github.com/duketopceo/open-military-hardware-db"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[hsl(var(--bp-text-muted))] underline-offset-4 hover:text-[hsl(var(--bp-text))] hover:underline"
                    >
                      GitHub repository <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[hsl(var(--bp-line-faint))] pb-2 pt-4 text-xs text-[hsl(var(--bp-text-faint))]">
              <span>Open Military Hardware Database, v4.0.0</span>
              <span>Data: public sources and SIPRI, attributed</span>
              <span>Not a complete census; documented scope only</span>
            </footer>
          </div>
        )}
      </div>
    </AppShell>
  );
}
