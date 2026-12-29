import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import {
  BarChart3, Search, GitCompare, Database, Clock, ShieldCheck, LayoutGrid,
} from "lucide-react";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { StatsResponse, FacetsResponse } from "@/lib/api";

const domainFilters = [
  { id: "air", label: "AIR", icon: FighterJetIcon },
  { id: "land", label: "LAND", icon: TankIcon },
  { id: "sea", label: "SEA", icon: WarshipIcon },
  { id: "munition", label: "MUNITION", icon: MissileIcon },
];

const navItems = [
  { path: "/", label: "OVERVIEW", icon: LayoutGrid },
  { path: "/explorer", label: "PLATFORM EXPLORER", icon: Search },
  { path: "/timeline", label: "TIMELINE", icon: Clock },
  { path: "/coverage", label: "COVERAGE", icon: ShieldCheck },
  { path: "/stats", label: "ANALYTICS", icon: BarChart3 },
  { path: "/compare", label: "COMPARE", icon: GitCompare },
];

// Shield + grid logo SVG
function Logo() {
  return (
    <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-label="OMHDB">
      <path
        d="M16 2L4 8v8c0 7.18 5.12 13.88 12 16 6.88-2.12 12-8.82 12-16V8L16 2z"
        stroke="hsl(38 90% 58%)"
        strokeWidth="1.2"
        fill="none"
        opacity="0.7"
      />
      <line x1="10" y1="12" x2="22" y2="12" stroke="hsl(210 15% 55%)" strokeWidth="0.5" />
      <line x1="10" y1="16" x2="22" y2="16" stroke="hsl(210 15% 55%)" strokeWidth="0.5" />
      <line x1="10" y1="20" x2="22" y2="20" stroke="hsl(210 15% 55%)" strokeWidth="0.5" />
      <circle cx="12.5" cy="12" r="1" fill="hsl(38 90% 58%)" opacity="0.8" />
      <circle cx="12.5" cy="16" r="1" fill="hsl(38 90% 58%)" opacity="0.6" />
      <circle cx="12.5" cy="20" r="1" fill="hsl(38 90% 58%)" opacity="0.4" />
    </svg>
  );
}

interface AppShellProps {
  children: React.ReactNode;
  rightPanel?: React.ReactNode;
}

export function AppShell({ children, rightPanel }: AppShellProps) {
  const [location] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const activeDomain = params.get("category");

  const { data: stats } = useQuery<StatsResponse>({
    queryKey: ["/api/v1/stats"],
  });
  const { data: facets } = useQuery<FacetsResponse>({
    queryKey: ["/api/v1/facets"],
  });

  const domainCounts: Record<string, number> = {};
  for (const c of facets?.categories ?? []) {
    domainCounts[c.category_id] = c.platform_count;
  }
  const totalPlatforms = stats?.platforms_count ?? 0;
  const totalSources = stats?.sources_count ?? 0;
  const totalCountries = facets?.countries?.length ?? 0;

  return (
    <div className="flex h-full overflow-hidden bp-grid">
      {/* ─── LEFT PANE: Filter / Navigation ─── */}
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-[hsl(var(--bp-line-faint))] glass" style={{ background: "rgba(10, 22, 40, 0.85)" }}>
        {/* Brand */}
        <Link href="/">
          <div className="flex items-center gap-2 px-3 py-3 border-b border-[hsl(var(--bp-line-faint))] cursor-pointer">
            <Logo />
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold tracking-[0.15em] text-[hsl(var(--bp-text))]">OMHDB</span>
              <span className="text-[9px] font-mono tracking-[0.2em] text-[hsl(var(--bp-text-faint))]">v4.0 // ARCHIVE</span>
            </div>
          </div>
        </Link>

        {/* Navigation */}
        <nav className="px-2 pt-3 space-y-0.5">
          <p className="label-caps px-2 pb-1.5">Navigation</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.path === "/"
              ? location === "/"
              : item.path === "/explorer"
                ? location.startsWith("/explorer") || location.startsWith("/platform")
                : location.startsWith(item.path);
            return (
              <Link key={item.path} href={item.path}>
                <span
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`
                    flex items-center gap-2 px-2 py-1.5 rounded text-[11px] font-medium tracking-wide cursor-pointer
                    transition-all duration-100
                    ${isActive
                      ? "glass-active text-[hsl(var(--bp-accent-text))]"
                      : "text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-text))] glass-hover"
                    }
                  `}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Domain filters */}
        <div className="px-2 pt-4 space-y-0.5">
          <p className="label-caps px-2 pb-1.5">Domain</p>
          {domainFilters.map((d) => {
            const Icon = d.icon;
            const isActive = location.startsWith("/explorer") && activeDomain === d.id;
            return (
              <Link key={d.id} href={`/explorer?category=${d.id}`}>
                <span
                  data-testid={`domain-${d.id}`}
                  className={`
                    flex items-center gap-2 px-2 py-1.5 rounded text-[11px] cursor-pointer
                    transition-all duration-100
                    ${isActive
                      ? "glass-active text-[hsl(var(--bp-accent-text))]"
                      : "text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-text))] glass-hover"
                    }
                  `}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
                  <span className="flex-1 tracking-wide">{d.label}</span>
                  <span className="text-[9px] font-mono tabular-nums opacity-50">
                    {domainCounts[d.id] ?? "—"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Footer */}
        <div className="px-3 py-2.5 border-t border-[hsl(var(--bp-line-faint))] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[9px] font-mono text-[hsl(var(--bp-text-faint))] tracking-wide">
            <Database className="w-3 h-3 opacity-40" />
            <span>
              {totalPlatforms || "—"} PLATFORMS // {totalSources || "—"} SOURCES
            </span>
          </div>
          <div className="text-[9px] font-mono text-[hsl(var(--bp-text-faint))] tracking-wide pl-[18px]">
            {totalCountries || "—"} ORIGIN COUNTRIES
          </div>
          <PerplexityAttribution />
        </div>
      </aside>

      {/* ─── CENTER + RIGHT PANES ─── */}
      <div className="flex-1 flex min-w-0 overflow-hidden">
        {/* Center: primary content */}
        <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
          {children}
        </div>

        {/* Right: detail pane (conditional) */}
        {rightPanel && (
          <aside className="w-[380px] flex-shrink-0 border-l border-[hsl(var(--bp-line-faint))] overflow-y-auto overscroll-contain glass"
            style={{ background: "rgba(10, 22, 40, 0.7)" }}
          >
            {rightPanel}
          </aside>
        )}
      </div>
    </div>
  );
}
