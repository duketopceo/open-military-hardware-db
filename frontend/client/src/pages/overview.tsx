import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import {
  ArrowRight, BookOpen, Clock, Copy, Check, Database, ShieldCheck,
  Layers, Crosshair, Gamepad2, GraduationCap, Compass, Microscope, ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type {
  StatsResponse, CoverageResponse, LensesResponse, Lens,
} from "@/lib/api";
import { countryFlag } from "@/lib/api";

const DOMAIN_META: Record<string, { label: string; icon: React.ElementType; accent: string }> = {
  air: { label: "Air", icon: FighterJetIcon, accent: "hsl(200 60% 55%)" },
  land: { label: "Land", icon: TankIcon, accent: "hsl(142 45% 45%)" },
  sea: { label: "Sea", icon: WarshipIcon, accent: "hsl(220 50% 60%)" },
  munition: { label: "Munition", icon: MissileIcon, accent: "hsl(38 80% 55%)" },
};

const LENS_ICONS: Record<string, React.ElementType> = {
  "game-dev": Gamepad2,
  historian: GraduationCap,
  curious: Compass,
  researcher: Microscope,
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
      className="tag-chip inline-flex items-center gap-1 hover:text-[hsl(var(--bp-accent-text))]"
      aria-label={label}
    >
      {copied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
      {copied ? "COPIED" : "COPY"}
    </button>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="glass rounded px-3 py-2.5">
      <p className="label-caps">{label}</p>
      <p className="data-mono text-xl text-[hsl(var(--bp-accent-text))] mt-0.5 leading-none" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
        {value}
      </p>
      <p className="text-[10px] text-[hsl(var(--bp-text-faint))] mt-1">{hint}</p>
    </div>
  );
}

function LensCard({ lens }: { lens: Lens }) {
  const Icon = LENS_ICONS[lens.id] ?? Layers;
  return (
    <div className="glass rounded p-4 flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded glass-active flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4 text-[hsl(var(--bp-accent))]" />
        </div>
        <div>
          <h3 className="text-sm font-semibold tracking-wide text-[hsl(var(--bp-text))]">{lens.title}</h3>
          <p className="text-[10px] font-mono tracking-wide text-[hsl(var(--bp-text-faint))]">{lens.subtitle}</p>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-[hsl(var(--bp-text-muted))]">{lens.description}</p>
      <div className="flex flex-wrap gap-1.5">
        {lens.stats.map((s) => (
          <span key={s.label} className="tag-chip">
            {s.label}: <span className="data-mono ml-1 text-[hsl(var(--bp-text))]">{s.value}</span>
          </span>
        ))}
      </div>
      <div>
        <p className="label-caps mb-1.5">Featured records</p>
        <div className="flex flex-wrap gap-1.5">
          {lens.featured.map((f) => (
            <Link key={f.platform_id} href={`/platform/${f.platform_id}`}>
              <span className="tag-chip flex items-center gap-1 cursor-pointer hover:text-[hsl(var(--bp-accent-text))]">
                <span>{countryFlag(f.country_of_origin)}</span>
                {f.common_name}
              </span>
            </Link>
          ))}
        </div>
      </div>
      <div className="mt-auto pt-1 space-y-1">
        <p className="label-caps">Sample queries</p>
        {lens.queries.map((q) => (
          <div key={q.endpoint} className="flex items-center gap-2 text-[10px] font-mono">
            <span className="text-[hsl(var(--bp-text-muted))] flex-shrink-0">{q.label}</span>
            <code className="text-[hsl(var(--bp-text-faint))] truncate flex-1">{q.endpoint}</code>
            <CopyButton text={q.endpoint} label={`Copy ${q.label} endpoint`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-8 w-64 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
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
          <div className="p-5 lg:p-6 space-y-6 max-w-[1400px] animate-in">
            {/* ── Hero ── */}
            <header className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="tag-chip active font-mono">V4.0 // HISTORICAL ARCHIVE</span>
                <span className="text-[10px] font-mono tracking-widest text-[hsl(var(--bp-text-faint))]">
                  OPEN SOURCE // CITED // PUBLIC
                </span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[hsl(var(--bp-text))] max-w-3xl leading-tight">
                Military hardware from 1903 to the present, every entry backed by public sources.
              </h1>
              <p className="text-[12px] leading-relaxed text-[hsl(var(--bp-text-muted))] max-w-3xl">
                {coverage.scope_statement}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link href="/explorer">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[11px] font-semibold tracking-wide cursor-pointer"
                    style={{ background: "hsl(var(--bp-accent))", color: "hsl(215 55% 10%)" }}>
                    OPEN EXPLORER <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
                <Link href="/timeline">
                  <span className="tag-chip active inline-flex items-center gap-1.5 cursor-pointer">
                    <Clock className="w-3 h-3" /> HISTORICAL TIMELINE
                  </span>
                </Link>
                <Link href="/coverage">
                  <span className="tag-chip inline-flex items-center gap-1.5 cursor-pointer">
                    <ShieldCheck className="w-3 h-3" /> COVERAGE REPORT
                  </span>
                </Link>
              </div>
            </header>

            {/* ── Live stat tiles ── */}
            <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
              <StatTile
                label="Indexed platforms"
                value={stats.platforms_count.toLocaleString()}
                hint="Curated systems across four domains"
              />
              <StatTile
                label="Service span"
                value={`${coverage.date_range.earliest_entered_service?.entered_service_year ?? "—"}–${coverage.date_range.latest_active_or_projected?.year ?? "—"}`}
                hint={`Earliest: ${coverage.date_range.earliest_entered_service?.common_name ?? "n/a"}`}
              />
              <StatTile
                label="Source citations"
                value={stats.sources_count.toLocaleString()}
                hint={`${coverage.sources.average_per_platform} per platform, minimum ${coverage.sources.min_per_platform}`}
              />
              <StatTile
                label="Historical eras"
                value={String(coverage.era_coverage.length)}
                hint="Pioneer era to modern, all populated"
              />
              <StatTile
                label="Origin countries"
                value={String(coverage.geography.distinct_origin_countries)}
                hint={`${Math.round(coverage.geography.non_us_share * 100)}% non-US systems`}
              />
            </section>

            {/* ── Domains ── */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="label-caps">Domains</h2>
                <span className="text-[10px] font-mono text-[hsl(var(--bp-text-faint))]">
                  {Object.keys(stats.subcategories ?? {}).length} subcategories
                </span>
              </div>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 stagger-in">
                {coverage.domain_coverage.map((domain) => {
                  const meta = DOMAIN_META[domain.category_id];
                  const Icon = meta?.icon ?? Crosshair;
                  const share = stats.platforms_count ? Math.round((domain.platform_count / stats.platforms_count) * 100) : 0;
                  return (
                    <Link key={domain.category_id} href={`/explorer?category=${domain.category_id}`}>
                      <div className="glass glass-hover rounded p-3.5 cursor-pointer h-full transition-all">
                        <div className="flex items-center justify-between">
                          <Icon className="w-5 h-5" style={{ color: meta?.accent }} />
                          <span className="data-mono text-lg text-[hsl(var(--bp-text))]">{domain.platform_count}</span>
                        </div>
                        <p className="text-[12px] font-semibold tracking-wider mt-2 text-[hsl(var(--bp-text))] uppercase">
                          {meta?.label ?? domain.category_name}
                        </p>
                        <p className="text-[10px] font-mono text-[hsl(var(--bp-text-faint))] mt-0.5">
                          {share}% of catalog // {domain.eras_present.length} eras
                        </p>
                        <div className="h-1 mt-2 rounded overflow-hidden" style={{ background: "var(--glass-bg-hover)" }}>
                          <div className="h-full rounded" style={{ width: `${share}%`, background: meta?.accent ?? "hsl(var(--bp-accent))" }} />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* ── Eras ── */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="label-caps">Seven eras, one lineage</h2>
                <Link href="/timeline">
                  <span className="text-[10px] font-mono text-[hsl(var(--bp-accent-text))] hover:underline cursor-pointer inline-flex items-center gap-1">
                    VIEW TIMELINE <ArrowRight className="w-2.5 h-2.5" />
                  </span>
                </Link>
              </div>
              <div className="glass rounded p-3 overflow-x-auto">
                <div className="flex gap-2 min-w-[860px]">
                  {coverage.era_coverage.map((era) => (
                    <Link key={era.era_id} href={`/timeline?era=${era.era_id}`}>
                      <div className="flex-1 min-w-[110px] glass-hover rounded px-2.5 py-2 cursor-pointer">
                        <p className="text-[10px] font-mono text-[hsl(var(--bp-accent-text))] tabular-nums">
                          {era.start_year}–{era.end_year ?? "now"}
                        </p>
                        <p className="text-[11px] font-semibold text-[hsl(var(--bp-text))] leading-tight mt-0.5">
                          {era.era_name}
                        </p>
                        <p className="data-mono text-sm text-[hsl(var(--bp-text-muted))] mt-1">{era.platform_count}</p>
                        <div className="flex gap-1 mt-1.5">
                          {(["air", "land", "sea", "munition"] as const).map((d) => (
                            <span
                              key={d}
                              title={`${d}: ${era.domains[d] ?? 0}`}
                              className="w-1.5 h-1.5 rounded-sm"
                              style={{
                                background: (era.domains[d] ?? 0) > 0
                                  ? DOMAIN_META[d].accent
                                  : "var(--glass-border)",
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* ── Audience lenses ── */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="label-caps">Choose your path</h2>
                <span className="text-[10px] font-mono text-[hsl(var(--bp-text-faint))]">
                  FOUR AUDIENCES // ONE DATASET
                </span>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 stagger-in">
                {lenses.lenses.map((lens) => (
                  <LensCard key={lens.id} lens={lens} />
                ))}
              </div>
            </section>

            {/* ── Provenance band ── */}
            <section className="glass rounded p-4">
              <div className="flex items-start gap-3">
                <BookOpen className="w-5 h-5 text-[hsl(var(--bp-accent))] opacity-70 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-semibold tracking-wide text-[hsl(var(--bp-text))]">Provenance you can check</h2>
                  <p className="text-[11px] text-[hsl(var(--bp-text-muted))] leading-relaxed mt-1 max-w-4xl">
                    Every platform cites at least {coverage.sources.min_per_platform} publicly accessible sources
                    {" "}({coverage.sources.total_citations.toLocaleString()} citations across {coverage.sources.distinct_hosts} hosts;
                    {" "}{coverage.sources.platforms_with_2plus.toLocaleString()} of {coverage.total_platforms.toLocaleString()} records carry two or more).
                    Data ships as JSON, CSV, SQL, and SQLite in the repository, and the same records power this dashboard through the REST API.
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {coverage.sources.top_hosts.slice(0, 6).map((h) => (
                      <span key={h.host} className="tag-chip font-mono">
                        {h.host} <span className="opacity-60 ml-1">{h.count}</span>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <Link href="/coverage">
                      <span className="tag-chip active inline-flex items-center gap-1 cursor-pointer">
                        <ShieldCheck className="w-3 h-3" /> FULL COVERAGE CONTRACT
                      </span>
                    </Link>
                    <a
                      href="https://github.com/duketopceo/open-military-hardware-db"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tag-chip inline-flex items-center gap-1 hover:text-[hsl(var(--bp-accent-text))]"
                    >
                      <Database className="w-3 h-3" /> GITHUB REPOSITORY <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <footer className="text-[9px] font-mono tracking-wide text-[hsl(var(--bp-text-faint))] pb-2 flex flex-wrap gap-x-4 gap-y-1">
              <span>OPEN MILITARY HARDWARE DATABASE // V4.0.0</span>
              <span>DATA: PUBLIC SOURCES + SIPRI (ATTRIBUTED)</span>
              <span>NOT A COMPLETE CENSUS — DOCUMENTED SCOPE ONLY</span>
            </footer>
          </div>
        )}
      </div>
    </AppShell>
  );
}
