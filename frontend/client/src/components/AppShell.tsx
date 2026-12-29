import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3, Search, GitCompare, Clock, ShieldCheck, LayoutGrid,
} from "lucide-react";
import { FighterJetIcon, TankIcon, WarshipIcon, MissileIcon } from "@/components/MilitaryIcons";
import type { StatsResponse, FacetsResponse } from "@/lib/api";

const domainFilters = [
  { id: "air", label: "Air", icon: FighterJetIcon },
  { id: "land", label: "Land", icon: TankIcon },
  { id: "sea", label: "Sea", icon: WarshipIcon },
  { id: "munition", label: "Munition", icon: MissileIcon },
];

const navItems = [
  { path: "/", label: "Overview", icon: LayoutGrid },
  { path: "/explorer", label: "Platform explorer", icon: Search },
  { path: "/timeline", label: "Timeline", icon: Clock },
  { path: "/coverage", label: "Coverage", icon: ShieldCheck },
  { path: "/stats", label: "Analytics", icon: BarChart3 },
  { path: "/compare", label: "Compare", icon: GitCompare },
];

interface AppShellProps {
  children: React.ReactNode;
  rightPanel?: React.ReactNode;
}

function isNavActive(location: string, path: string): boolean {
  if (path === "/") return location === "/";
  if (path === "/explorer") {
    return location.startsWith("/explorer") || location.startsWith("/platform");
  }
  return location.startsWith(path);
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
    <div className="flex h-full flex-col overflow-hidden bp-grid md:flex-row">
      {/* Desktop navigation rail */}
      <aside className="hidden w-56 flex-shrink-0 flex-col border-r border-[hsl(var(--bp-line-faint))] bg-[hsl(var(--bp-deep))] md:flex">
        <Link href="/">
          <div className="border-b border-[hsl(var(--bp-line-faint))] px-4 py-4 cursor-pointer">
            <span className="block font-serif text-[22px] leading-none text-[hsl(var(--bp-text))]">
              OMHDB
            </span>
            <span className="mt-1.5 block text-[11px] leading-tight text-[hsl(var(--bp-text-faint))]">
              Open Military Hardware
              <br />
              Database
            </span>
          </div>
        </Link>

        <nav className="px-2 pt-4" aria-label="Primary">
          <p className="label-caps px-2 pb-1.5">Sections</p>
          <div className="space-y-px">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = isNavActive(location, item.path);
              return (
                <Link key={item.path} href={item.path}>
                  <span
                    data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                      flex items-center gap-2.5 border-l-2 px-2 py-1.5 text-[13px] cursor-pointer
                      transition-colors duration-100
                      ${isActive
                        ? "border-[hsl(var(--bp-accent))] bg-[hsl(var(--bp-surface))] text-[hsl(var(--bp-text))]"
                        : "border-transparent text-[hsl(var(--bp-text-muted))] hover:bg-[hsl(var(--bp-surface))] hover:text-[hsl(var(--bp-text))]"
                      }
                    `}
                  >
                    <Icon className="h-3.5 w-3.5 flex-shrink-0 opacity-60" />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="px-2 pt-6">
          <p className="label-caps px-2 pb-1.5">Domains</p>
          <div className="space-y-px">
            {domainFilters.map((d) => {
              const Icon = d.icon;
              const isActive = location.startsWith("/explorer") && activeDomain === d.id;
              return (
                <Link key={d.id} href={`/explorer?category=${d.id}`}>
                  <span
                    data-testid={`domain-${d.id}`}
                    className={`
                      flex items-center gap-2.5 border-l-2 px-2 py-1.5 text-[13px] cursor-pointer
                      transition-colors duration-100
                      ${isActive
                        ? "border-[hsl(var(--bp-accent))] bg-[hsl(var(--bp-surface))] text-[hsl(var(--bp-text))]"
                        : "border-transparent text-[hsl(var(--bp-text-muted))] hover:bg-[hsl(var(--bp-surface))] hover:text-[hsl(var(--bp-text))]"
                      }
                    `}
                  >
                    <Icon className="h-3.5 w-3.5 flex-shrink-0 opacity-50" />
                    <span className="flex-1">{d.label}</span>
                    <span className="font-mono text-[11px] tabular-nums text-[hsl(var(--bp-text-faint))]">
                      {domainCounts[d.id] ?? "—"}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex-1" />

        <div className="border-t border-[hsl(var(--bp-line-faint))] px-4 py-3 text-[11px] leading-relaxed text-[hsl(var(--bp-text-faint))]">
          <p className="font-mono tabular-nums">
            {totalPlatforms || "—"} platforms · {totalSources || "—"} sources
          </p>
          <p>{totalCountries || "—"} origin countries</p>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Compact navigation for small screens */}
        <header className="flex flex-shrink-0 items-center gap-3 border-b border-[hsl(var(--bp-line-faint))] bg-[hsl(var(--bp-deep))] px-3 py-2 md:hidden">
          <Link href="/">
            <span className="font-serif text-[18px] leading-none text-[hsl(var(--bp-text))] cursor-pointer">
              OMHDB
            </span>
          </Link>
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto" aria-label="Primary mobile">
            {navItems.map((item) => {
              const isActive = isNavActive(location, item.path);
              return (
                <Link key={item.path} href={item.path}>
                  <span
                    className={`block whitespace-nowrap border-b-2 px-2 py-1 text-[12px] cursor-pointer ${
                      isActive
                        ? "border-[hsl(var(--bp-accent))] text-[hsl(var(--bp-text))]"
                        : "border-transparent text-[hsl(var(--bp-text-muted))]"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {children}
          </div>

          {rightPanel && (
            <aside className="max-h-[45%] w-full flex-shrink-0 overflow-y-auto overscroll-contain border-t border-[hsl(var(--bp-line-faint))] bg-[hsl(var(--bp-surface))] md:max-h-none md:w-[380px] md:border-l md:border-t-0">
              {rightPanel}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
