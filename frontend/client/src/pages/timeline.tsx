import { useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { useMemo, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { TimelineResponse, TimelineEvent, FacetsResponse } from "@/lib/api";
import { countryFlag, countryLabel } from "@/lib/api";

const CATEGORY_META: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  air: { label: "Air", icon: FighterJetIcon, color: "hsl(203 27% 60%)" },
  land: { label: "Land", icon: TankIcon, color: "hsl(103 22% 56%)" },
  sea: { label: "Sea", icon: WarshipIcon, color: "hsl(219 24% 62%)" },
  munition: { label: "Munition", icon: MissileIcon, color: "hsl(32 51% 62%)" },
};

const BASIS_LABEL: Record<string, string> = {
  entered_service: "Service entry",
  expected_service: "Projected",
  first_flight: "First flight",
};

function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

function EventRow({ event }: { event: TimelineEvent }) {
  const meta = CATEGORY_META[event.category_id];
  const Icon = meta?.icon ?? MissileIcon;
  return (
    <Link href={`/platform/${event.platform_id}`}>
      <article
        className="cursor-pointer border-b border-[hsl(var(--bp-line-faint))] py-3.5 transition-colors hover:bg-[hsl(var(--bp-surface))]"
        data-testid={`timeline-${event.platform_id}`}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-14 flex-shrink-0 text-right">
            <p className="font-mono text-sm tabular-nums text-[hsl(var(--bp-accent-text))]">{event.year}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-[hsl(var(--bp-text-faint))]">
              {BASIS_LABEL[event.basis] ?? event.basis}
            </p>
          </div>
          <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" style={{ background: meta?.color ?? "hsl(var(--bp-accent))" }} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <Icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: meta?.color }} />
              <h3 className="text-sm font-semibold text-[hsl(var(--bp-text))]">{event.common_name}</h3>
              <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                {countryFlag(event.country_of_origin)} {countryLabel(event.country_of_origin)}
              </span>
              {event.retired_year && (
                <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                  Retired {event.retired_year}
                </span>
              )}
              {event.role_type && (
                <span className="text-xs text-[hsl(var(--bp-text-faint))]">
                  {event.role_type.replace(/_/g, " ")}
                </span>
              )}
            </div>
            <p
              className="mt-1 text-[13px] leading-relaxed text-[hsl(var(--bp-text-muted))]"
              style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
            >
              {event.description}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[hsl(var(--bp-text-faint))]">
              {event.tags.slice(0, 4).map((t) => (
                <span key={t}>{t}</span>
              ))}
              <span className="ml-auto inline-flex items-center gap-1">
                Record <ExternalLink className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}

export default function TimelinePage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const initialEra = params.get("era") || "";

  const [era, setEra] = useState(initialEra);
  const [category, setCategory] = useState("");
  const [decade, setDecade] = useState<number | null>(null);

  const { data, isLoading } = useQuery<TimelineResponse>({ queryKey: ["/api/v1/timeline"] });
  const { data: facets } = useQuery<FacetsResponse>({ queryKey: ["/api/v1/facets"] });

  const events = data?.events ?? [];

  const decades = useMemo(() => {
    const counts = new Map<number, number>();
    for (const e of events) {
      const d = decadeOf(e.year);
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);
  }, [events]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (era && e.era_id !== era) return false;
      if (category && e.category_id !== category) return false;
      if (decade !== null && decadeOf(e.year) !== decade) return false;
      return true;
    });
  }, [events, era, category, decade]);

  const grouped = useMemo(() => {
    const map = new Map<number, TimelineEvent[]>();
    for (const e of filtered) {
      const d = decadeOf(e.year);
      const list = map.get(d) ?? [];
      list.push(e);
      map.set(d, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  const maxDecade = Math.max(1, ...decades.map(([, n]) => n));
  const eraList = facets?.eras ?? [];
  const hasFilter = era !== "" || category !== "" || decade !== null;

  return (
    <AppShell>
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex-shrink-0 border-b border-[hsl(var(--bp-line-faint))]">
          <div className="mx-auto max-w-[1240px] px-5 py-5 lg:px-10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="font-serif text-[30px] leading-tight text-[hsl(var(--bp-text))]">
                Historical timeline
              </h1>
              <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                {data ? `${filtered.length} of ${data.count} dated records` : "Loading"}
              </span>
            </div>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[hsl(var(--bp-text-muted))]">
              Every dated platform from {data?.earliest_year ?? "—"} to {data?.latest_year ?? "—"}, placed by service entry.
              Projected entries and first flights are labelled where service entry is not yet known.
            </p>

            <div className="mt-5">
              <div className="flex h-20 items-end gap-1" data-testid="decade-histogram">
                {decades.map(([d, n]) => {
                  const active = decade === d;
                  return (
                    <button
                      key={d}
                      onClick={() => setDecade(active ? null : d)}
                      className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                      title={`${d}s: ${n} platforms`}
                    >
                      <span className="font-mono text-[11px] tabular-nums text-[hsl(var(--bp-text-faint))]">{n}</span>
                      <span
                        className="w-full rounded-t-sm transition-colors"
                        style={{
                          height: `${Math.max(6, (n / maxDecade) * 100)}%`,
                          background: active ? "hsl(var(--bp-accent))" : "hsl(var(--bp-accent) / 0.38)",
                        }}
                      />
                      <span className="font-mono text-[11px] tabular-nums text-[hsl(var(--bp-text-faint))]">
                        {String(d).slice(2)}s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-[hsl(var(--bp-text-faint))]">Era</span>
              <button onClick={() => setEra("")} className={`tag-chip ${era === "" ? "active" : ""}`}>
                All
              </button>
              {eraList.map((e) => (
                <button
                  key={e.era_id}
                  data-testid={`era-${e.era_id}`}
                  onClick={() => setEra(era === e.era_id ? "" : e.era_id)}
                  className={`tag-chip ${era === e.era_id ? "active" : ""}`}
                >
                  {e.era_name}
                  <span className="font-mono tabular-nums opacity-60">{e.platform_count}</span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-[hsl(var(--bp-text-faint))]">Domain</span>
              {Object.entries(CATEGORY_META).map(([id, meta]) => (
                <button
                  key={id}
                  onClick={() => setCategory(category === id ? "" : id)}
                  className={`tag-chip ${category === id ? "active" : ""}`}
                  style={category === id ? { borderColor: meta.color, color: meta.color } : {}}
                >
                  {meta.label}
                </button>
              ))}
              {hasFilter && (
                <button
                  onClick={() => { setEra(""); setCategory(""); setDecade(null); }}
                  className="ml-1 inline-flex items-center gap-1 text-xs text-[hsl(var(--bp-accent-text))] hover:underline"
                >
                  <X className="h-3 w-3" /> Clear filters
                </button>
              )}
              <span className="ml-auto font-mono text-xs text-[hsl(var(--bp-text-faint))]">
                {data?.undated_count ? `${data.undated_count} records without a date` : ""}
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-[1240px] px-5 py-5 lg:px-10">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-16 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
                ))}
              </div>
            ) : grouped.length === 0 ? (
              <p className="border-t border-[hsl(var(--bp-line))] pt-5 text-sm text-[hsl(var(--bp-text-muted))]">
                No records match these filters.
              </p>
            ) : (
              <div className="space-y-7">
                {grouped.map(([d, list]) => (
                  <section key={d}>
                    <div className="sticky top-0 z-10 flex items-baseline gap-3 bg-[hsl(var(--bp-base))] py-2">
                      <h2 className="font-serif text-[22px] text-[hsl(var(--bp-accent-text))]">{d}s</h2>
                      <div className="h-px flex-1 bg-[hsl(var(--bp-line-faint))]" />
                      <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                        {list.length} records
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-x-10 xl:grid-cols-2">
                      {list.map((e) => (
                        <EventRow key={`${e.platform_id}-${e.year}`} event={e} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
