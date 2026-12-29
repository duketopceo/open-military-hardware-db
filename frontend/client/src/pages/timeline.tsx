import { useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { useMemo, useState } from "react";
import { Clock, ExternalLink, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { TimelineResponse, TimelineEvent, FacetsResponse } from "@/lib/api";
import { countryFlag } from "@/lib/api";

const CATEGORY_META: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  air: { label: "Air", icon: FighterJetIcon, color: "hsl(200 60% 55%)" },
  land: { label: "Land", icon: TankIcon, color: "hsl(142 45% 45%)" },
  sea: { label: "Sea", icon: WarshipIcon, color: "hsl(220 50% 60%)" },
  munition: { label: "Munition", icon: MissileIcon, color: "hsl(38 80% 55%)" },
};

const BASIS_LABEL: Record<string, string> = {
  entered_service: "SERVICE ENTRY",
  expected_service: "PROJECTED",
  first_flight: "FIRST FLIGHT",
};

function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

function EventCard({ event }: { event: TimelineEvent }) {
  const meta = CATEGORY_META[event.category_id];
  const Icon = meta?.icon ?? Clock;
  return (
    <Link href={`/platform/${event.platform_id}`}>
      <div className="glass glass-hover rounded p-3 cursor-pointer relative" data-testid={`timeline-${event.platform_id}`}>
        <div className="flex items-start gap-3">
          <div className="flex flex-col items-center w-12 flex-shrink-0">
            <span className="data-mono text-base text-[hsl(var(--bp-accent-text))] leading-none">{event.year}</span>
            <span className="text-[8px] font-mono tracking-wider text-[hsl(var(--bp-text-faint))] mt-1 text-center leading-tight">
              {BASIS_LABEL[event.basis] ?? event.basis}
            </span>
          </div>
          <div className="w-px self-stretch" style={{ background: `linear-gradient(${meta?.color ?? "hsl(var(--bp-accent))"}, transparent)` }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Icon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: meta?.color }} />
              <span className="text-[12px] font-semibold text-[hsl(var(--bp-text))]">{event.common_name}</span>
              <span className="text-[10px] font-mono text-[hsl(var(--bp-text-faint))]">
                {countryFlag(event.country_of_origin)} {event.country_of_origin}
              </span>
              {event.retired_year && (
                <span className="tag-chip">RETIRED {event.retired_year}</span>
              )}
              {event.role_type && <span className="tag-chip">{event.role_type.toUpperCase()}</span>}
            </div>
            <p className="text-[10px] text-[hsl(var(--bp-text-muted))] mt-1" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {event.description}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {event.tags.slice(0, 4).map((t) => (
                <span key={t} className="tag-chip font-mono">{t}</span>
              ))}
              <span className="ml-auto text-[9px] font-mono text-[hsl(var(--bp-text-faint))] flex items-center gap-0.5">
                RECORD <ExternalLink className="w-2.5 h-2.5" />
              </span>
            </div>
          </div>
        </div>
      </div>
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
      <div className="flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[hsl(var(--bp-line-faint))]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[hsl(var(--bp-accent))] opacity-70" />
            <h1 className="text-base font-bold tracking-tight text-[hsl(var(--bp-text))]">Historical Timeline</h1>
            <span className="tag-chip font-mono ml-1">
              {data ? `${filtered.length} / ${data.count} DATED RECORDS` : "LOADING"}
            </span>
          </div>
          <p className="text-[11px] text-[hsl(var(--bp-text-muted))] mt-1">
            Every dated platform from {data?.earliest_year ?? "—"} to {data?.latest_year ?? "—"}, placed by service entry.
            Projected entries and first flights are labelled where service entry is not yet known.
          </p>
        </div>

        {/* Controls */}
        <div className="px-4 py-2 border-b border-[hsl(var(--bp-line-faint)/0.6)] space-y-2">
          {/* Decade histogram */}
          <div className="flex items-end gap-1 h-14" data-testid="decade-histogram">
            {decades.map(([d, n]) => {
              const active = decade === d;
              return (
                <button
                  key={d}
                  onClick={() => setDecade(active ? null : d)}
                  className="flex-1 flex flex-col items-center justify-end gap-0.5 h-full min-w-0 group"
                  title={`${d}s: ${n} platforms`}
                >
                  <span className="text-[8px] font-mono text-[hsl(var(--bp-text-faint))] tabular-nums">{n}</span>
                  <span
                    className="w-full rounded-t transition-all"
                    style={{
                      height: `${Math.max(6, (n / maxDecade) * 100)}%`,
                      background: active ? "hsl(var(--bp-accent))" : "hsl(var(--bp-accent) / 0.35)",
                    }}
                  />
                  <span className="text-[8px] font-mono text-[hsl(var(--bp-text-faint))] tabular-nums">{String(d).slice(2)}s</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="label-caps mr-1">Era</span>
            <button
              onClick={() => setEra("")}
              className={`tag-chip ${era === "" ? "active" : ""}`}
            >
              ALL
            </button>
            {eraList.map((e) => (
              <button
                key={e.era_id}
                data-testid={`era-${e.era_id}`}
                onClick={() => setEra(era === e.era_id ? "" : e.era_id)}
                className={`tag-chip ${era === e.era_id ? "active" : ""}`}
              >
                {e.start_year}–{e.end_year ?? "now"}
                <span className="opacity-50 ml-1">{e.platform_count}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="label-caps mr-1">Domain</span>
            {Object.entries(CATEGORY_META).map(([id, meta]) => (
              <button
                key={id}
                onClick={() => setCategory(category === id ? "" : id)}
                className={`tag-chip ${category === id ? "active" : ""}`}
                style={category === id ? { borderColor: meta.color, color: meta.color } : {}}
              >
                {meta.label.toUpperCase()}
              </button>
            ))}
            {hasFilter && (
              <button
                onClick={() => { setEra(""); setCategory(""); setDecade(null); }}
                className="text-[9px] text-[hsl(var(--bp-accent-text))] hover:underline tracking-wide ml-1 inline-flex items-center gap-0.5"
              >
                <X className="w-2.5 h-2.5" /> CLEAR ALL
              </button>
            )}
            <span className="ml-auto text-[10px] font-mono text-[hsl(var(--bp-text-faint))]">
              {data?.undated_count ? `${data.undated_count} records without a date` : ""}
            </span>
          </div>
        </div>

        {/* Timeline list */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-20 rounded animate-pulse" style={{ background: "var(--glass-bg)" }} />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="glass rounded p-6 text-center text-[11px] text-[hsl(var(--bp-text-muted))]">
              No records match these filters.
            </div>
          ) : (
            grouped.map(([d, list]) => (
              <section key={d}>
                <div className="flex items-center gap-2 mb-2 sticky top-0 z-10 py-1 backdrop-blur-sm" style={{ background: "rgba(10, 22, 40, 0.75)" }}>
                  <span className="data-mono text-sm text-[hsl(var(--bp-accent-text))]">{d}s</span>
                  <div className="h-px flex-1 bg-[hsl(var(--bp-line-faint))]" />
                  <span className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))]">{list.length} records</span>
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                  {list.map((e) => (
                    <EventCard key={`${e.platform_id}-${e.year}`} event={e} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
