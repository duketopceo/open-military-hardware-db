import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useRef, useEffect } from "react";
import { useSearch, Link } from "wouter";
import {
  Search, ChevronUp, ChevronDown, X, ArrowUpDown,
  ExternalLink, ChevronRight, Factory,
} from "lucide-react";
import { MILITARY_ICONS, SUBCATEGORY_ICONS, MissileIcon } from "@/components/MilitaryIcons";
import type { PlatformListResponse, PlatformDetail, FacetsResponse } from "@/lib/api";
import { statusConfig, roleTypeConfig, countryFlag, countryLabel, formatYear } from "@/lib/api";
import { AppShell } from "@/components/AppShell";

const CATEGORY_ICONS = MILITARY_ICONS;

const PAGE_SIZE = 50;

const ROLE_TYPES = [
  { id: "offensive", label: "Offensive", color: "var(--bp-red)" },
  { id: "defensive", label: "Defensive", color: "var(--bp-cyan)" },
  { id: "dual", label: "Dual-role", color: "var(--bp-accent)" },
  { id: "support", label: "Support", color: "var(--bp-green)" },
  { id: "intelligence", label: "Intelligence", color: "var(--bp-orange)" },
];

function humanizeKey(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function DetailPanel({ platform, onClose }: { platform: PlatformDetail; onClose: () => void }) {
  const specs = platform.specifications || {};
  const econ = platform.economics || {};
  const CatIcon = CATEGORY_ICONS[platform.category_id] || MissileIcon;

  const filteredSpecs = Object.entries(specs).filter(
    ([k, v]) => !k.endsWith("_id") && k !== "platform_id" && !k.includes("created_at") && !k.includes("updated_at") && v !== null && v !== undefined && v !== "",
  );

  const filteredEcon = Object.entries(econ).filter(
    ([k, v]) => !k.endsWith("_id") && k !== "platform_id" && !k.includes("created_at") && !k.includes("updated_at") && v !== null && v !== undefined && v !== "",
  );

  const status = platform.status_id ? statusConfig[platform.status_id] : null;

  return (
    <div className="space-y-6 p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <CatIcon className="mt-1 h-4 w-4 flex-shrink-0 text-[hsl(var(--bp-text-muted))]" />
            <h2 className="font-serif text-[24px] leading-tight text-[hsl(var(--bp-text))]" data-testid="detail-name">
              {platform.common_name}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close detail panel"
            className="mt-1 text-[hsl(var(--bp-text-faint))] transition-colors hover:text-[hsl(var(--bp-text))]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {platform.official_designation && (
          <p className="mt-1 pl-6 font-mono text-xs text-[hsl(var(--bp-text-muted))]">
            {platform.official_designation}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 pl-6 text-xs text-[hsl(var(--bp-text-muted))]">
          {platform.nato_reporting_name && <span>NATO {platform.nato_reporting_name}</span>}
          <span>{countryFlag(platform.country_of_origin)} {countryLabel(platform.country_of_origin)}</span>
          <span>{platform.category_id}</span>
          {platform.role_type && (
            <span>{roleTypeConfig[platform.role_type]?.label ?? platform.role_type.replace(/_/g, " ")}</span>
          )}
          {status && (
            <span style={{ color: status.color }}>{status.label}</span>
          )}
        </div>
        <Link href={`/platform/${platform.platform_id}`}>
          <span
            className="mt-3 ml-6 inline-flex cursor-pointer items-center gap-1 text-[13px] text-[hsl(var(--bp-accent-text))] underline-offset-4 hover:underline"
            data-testid="link-full-record"
          >
            Full record <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {platform.description && (
        <p className="text-[13px] leading-relaxed text-[hsl(var(--bp-text-muted))]">{platform.description}</p>
      )}

      {(platform.entered_service_year || platform.expected_service_year) && (
        <div>
          <p className="text-xs text-[hsl(var(--bp-text-faint))]">
            Service timeline · {formatYear(platform.entered_service_year ?? platform.expected_service_year)}
            {!platform.entered_service_year && " (projected)"}
            {platform.retired_year ? `–${platform.retired_year}` : ""}
          </p>
          <div className="timeline-strip mt-1">
            <div
              className="timeline-bar"
              style={{
                left: `${Math.min(98, Math.max(0, (((platform.entered_service_year ?? platform.expected_service_year ?? 1900) - 1900) / 135) * 100))}%`,
                right: platform.retired_year
                  ? `${Math.max(2, 100 - ((platform.retired_year - 1900) / 135) * 100)}%`
                  : "2%",
              }}
            />
            <span
              className="absolute top-0 font-mono text-[11px] text-[hsl(var(--bp-text-faint))]"
              style={{
                left: `${Math.min(92, Math.max(0, (((platform.entered_service_year ?? platform.expected_service_year ?? 1900) - 1900) / 135) * 100))}%`,
              }}
            >
              {platform.entered_service_year ?? platform.expected_service_year}
            </span>
          </div>
        </div>
      )}

      {filteredSpecs.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Specifications</h3>
          <div className="mt-1.5 border-t border-[hsl(var(--bp-line-faint))]">
            {filteredSpecs.slice(0, 15).map(([k, v]) => (
              <div
                key={k}
                className="flex items-baseline justify-between gap-4 border-b border-[hsl(var(--bp-line-faint))] py-1.5"
              >
                <span className="text-xs text-[hsl(var(--bp-text-muted))]">{humanizeKey(k)}</span>
                <span className="text-right font-mono text-xs text-[hsl(var(--bp-text))]">
                  {typeof v === "number" ? v.toLocaleString() : String(v)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {filteredEcon.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Economics</h3>
          <div className="mt-1.5 border-t border-[hsl(var(--bp-line-faint))]">
            {filteredEcon.map(([k, v]) => {
              let display: string;
              if (typeof v === "number" && (k.includes("cost") || k.includes("price") || k.includes("budget"))) {
                display = `$${v.toLocaleString()}`;
              } else {
                display = typeof v === "number" ? v.toLocaleString() : String(v);
              }
              return (
                <div
                  key={k}
                  className="flex items-baseline justify-between gap-4 border-b border-[hsl(var(--bp-line-faint))] py-1.5"
                >
                  <span className="text-xs text-[hsl(var(--bp-text-muted))]">{humanizeKey(k)}</span>
                  <span className="text-right font-mono text-xs text-[hsl(var(--bp-text))]">
                    {display}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {platform.armaments.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Armament · {platform.armaments.length}</h3>
          <div className="mt-1.5 border-t border-[hsl(var(--bp-line-faint))]">
            {platform.armaments.map((a, i) => (
              <div key={i} className="border-b border-[hsl(var(--bp-line-faint))] py-1.5">
                <span className="text-[13px] text-[hsl(var(--bp-text))]">
                  {a.weapon_name || a.armament_name || `System ${i + 1}`}
                </span>
                {a.weapon_type && (
                  <span className="ml-2 text-xs text-[hsl(var(--bp-text-faint))]">{a.weapon_type}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {platform.operators.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Operators · {platform.operators.length}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {platform.operators.map((op, i) => (
              <span key={i} className="tag-chip">
                {op.country_code ? `${countryFlag(op.country_code)} ` : ""}
                {op.country_name || op.operator_name || (op.country_code ? countryLabel(op.country_code) : "")}
                {op.quantity ? ` (${op.quantity})` : ""}
              </span>
            ))}
          </div>
        </section>
      )}

      {platform.conflicts.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Combat history · {platform.conflicts.length}</h3>
          <div className="mt-1.5 border-t border-[hsl(var(--bp-line-faint))]">
            {platform.conflicts.map((c, i) => (
              <div
                key={i}
                className="flex items-baseline justify-between gap-3 border-b border-[hsl(var(--bp-line-faint))] py-1.5"
              >
                <span className="text-xs text-[hsl(var(--bp-text-muted))]">{c.conflict_name}</span>
                <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
                  {c.start_year}{c.end_year ? `–${c.end_year}` : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {platform.sources.length > 0 && (
        <section>
          <h3 className="text-xs text-[hsl(var(--bp-text-faint))]">Sources · {platform.sources.length}</h3>
          <div className="mt-1.5 border-t border-[hsl(var(--bp-line-faint))]">
            {platform.sources.slice(0, 5).map((s, i) => (
              <div
                key={i}
                className="flex items-baseline justify-between gap-3 border-b border-[hsl(var(--bp-line-faint))] py-1.5"
              >
                <span className="min-w-0 truncate text-xs text-[hsl(var(--bp-text-muted))]">
                  {s.source_name || "Source"}
                  {s.reliability_rating && (
                    <span className="ml-1.5 text-[11px] text-[hsl(var(--bp-text-faint))]">{s.reliability_rating}</span>
                  )}
                </span>
                {s.source_url && (
                  <a
                    href={s.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-shrink-0 items-center gap-1 text-xs text-[hsl(var(--bp-accent-text))] hover:underline"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ExplorerPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const urlCategory = params.get("category") || "";
  const urlEra = params.get("era") || "";
  const urlTag = params.get("tag") || "";

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(urlCategory);
  const [era, setEra] = useState(urlEra);
  const [tag, setTag] = useState(urlTag);
  const [roleType, setRoleType] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [sortBy, setSortBy] = useState("common_name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mfgOpen, setMfgOpen] = useState(false);
  const mfgRef = useRef<HTMLDivElement>(null);

  const { data: manufacturers } = useQuery<{ manufacturer: string; platform_count: number; categories: string[] }[]>({
    queryKey: ["/api/v1/manufacturers"],
  });

  const { data: facets } = useQuery<FacetsResponse>({
    queryKey: ["/api/v1/facets"],
  });

  useEffect(() => {
    setCategory(urlCategory);
    setEra(urlEra);
    setTag(urlTag);
    setPage(0);
  }, [urlCategory, urlEra, urlTag]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mfgRef.current && !mfgRef.current.contains(e.target as Node)) setMfgOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    if (search) p.set("search", search);
    if (category) p.set("category", category);
    if (era) p.set("era", era);
    if (tag) p.set("tag", tag);
    if (roleType) p.set("role_type", roleType);
    if (manufacturer) p.set("manufacturer", manufacturer);
    p.set("sort_by", sortBy);
    p.set("sort_order", sortOrder);
    p.set("limit", String(PAGE_SIZE));
    p.set("offset", String(page * PAGE_SIZE));
    return p.toString();
  }, [search, category, era, tag, roleType, manufacturer, sortBy, sortOrder, page]);

  const { data, isLoading } = useQuery<PlatformListResponse>({
    queryKey: [`/api/v1/platforms?${queryParams}`],
  });

  const { data: selectedPlatform } = useQuery<PlatformDetail>({
    queryKey: ["/api/v1/platforms", selectedId],
    enabled: !!selectedId,
  });

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortBy !== field) return <ArrowUpDown className="h-3 w-3 opacity-30" />;
    return sortOrder === "asc"
      ? <ChevronUp className="h-3 w-3 text-[hsl(var(--bp-accent))]" />
      : <ChevronDown className="h-3 w-3 text-[hsl(var(--bp-accent))]" />;
  };

  const rightPanel = selectedPlatform
    ? <DetailPanel platform={selectedPlatform} onClose={() => setSelectedId(null)} />
    : null;

  return (
    <AppShell rightPanel={rightPanel}>
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[hsl(var(--bp-line-faint))] px-4 py-3">
          <div className="relative min-w-0 max-w-lg flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[hsl(var(--bp-text-faint))]" />
            <input
              data-testid="input-search"
              type="search"
              placeholder="Search platforms"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="h-9 w-full rounded-sm border border-[hsl(var(--bp-line-faint))] bg-transparent pl-9 pr-8 text-[13px] text-[hsl(var(--bp-text))] placeholder:text-[hsl(var(--bp-text-faint))] focus:border-[hsl(var(--bp-accent)/0.6)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--bp-accent))]"
            />
            {search && (
              <button
                onClick={() => { setSearch(""); setPage(0); }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[hsl(var(--bp-text-faint))] hover:text-[hsl(var(--bp-text))]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <span className="ml-auto flex-shrink-0 font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
            {data ? `${data.total} records` : "Loading"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[hsl(var(--bp-line-faint))] px-4 py-2.5">
          <span className="mr-1 text-xs text-[hsl(var(--bp-text-faint))]">Era</span>
          {(facets?.eras ?? []).map((e) => (
            <button
              key={e.era_id}
              onClick={() => { setEra(era === e.era_id ? "" : e.era_id); setPage(0); }}
              data-testid={`filter-era-${e.era_id}`}
              className={`tag-chip ${era === e.era_id ? "active" : ""}`}
            >
              {e.era_name.replace(/\s*\(.*\)$/, "")}
              <span className="ml-0.5 font-mono tabular-nums opacity-60">{e.platform_count}</span>
            </button>
          ))}

          {tag && (
            <button
              onClick={() => { setTag(""); setPage(0); }}
              className="tag-chip active"
              data-testid="filter-tag-clear"
            >
              #{tag} <X className="ml-0.5 inline h-3 w-3" />
            </button>
          )}

          <span className="mx-1 h-4 w-px bg-[hsl(var(--bp-line-faint))]" />

          <span className="mr-1 text-xs text-[hsl(var(--bp-text-faint))]">Role</span>
          {ROLE_TYPES.map((r) => (
            <button
              key={r.id}
              onClick={() => { setRoleType(roleType === r.id ? "" : r.id); setPage(0); }}
              data-testid={`filter-role-${r.id}`}
              className={`tag-chip ${roleType === r.id ? "active" : ""}`}
              style={roleType === r.id ? { borderColor: `hsl(${r.color})`, color: `hsl(${r.color})` } : {}}
            >
              {r.label}
            </button>
          ))}

          <span className="mx-1 h-4 w-px bg-[hsl(var(--bp-line-faint))]" />

          <div className="relative" ref={mfgRef}>
            <button
              onClick={() => setMfgOpen(!mfgOpen)}
              data-testid="filter-manufacturer"
              className={`tag-chip flex items-center gap-1.5 ${manufacturer ? "active" : ""}`}
            >
              <Factory className="h-3 w-3 opacity-60" />
              {manufacturer || "Contractor"}
              <ChevronDown className="h-3 w-3 opacity-50" />
            </button>
            {mfgOpen && manufacturers && (
              <div className="glass-heavy absolute left-0 top-full z-30 mt-1 max-h-64 w-72 overflow-y-auto">
                {manufacturer && (
                  <button
                    onClick={() => { setManufacturer(""); setMfgOpen(false); setPage(0); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[hsl(var(--bp-accent-text))] hover:bg-[var(--glass-bg-hover)]"
                  >
                    <X className="h-3 w-3" /> All manufacturers
                  </button>
                )}
                {manufacturers.map((m) => (
                  <button
                    key={m.manufacturer}
                    onClick={() => { setManufacturer(m.manufacturer); setMfgOpen(false); setPage(0); }}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--glass-bg-hover)] ${
                      manufacturer === m.manufacturer
                        ? "text-[hsl(var(--bp-accent-text))]"
                        : "text-[hsl(var(--bp-text-muted))]"
                    }`}
                  >
                    <span className="flex-1 truncate">{m.manufacturer}</span>
                    <span className="font-mono tabular-nums text-[hsl(var(--bp-text-faint))]">{m.platform_count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {(roleType || manufacturer || era || tag || category) && (
            <button
              onClick={() => { setRoleType(""); setManufacturer(""); setEra(""); setTag(""); setCategory(""); setPage(0); }}
              className="ml-1 text-xs text-[hsl(var(--bp-accent-text))] hover:underline"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="flex-1 overflow-auto overscroll-contain">
          <table className="intel-table" data-testid="platform-table">
            <thead>
              <tr>
                <th style={{ width: 36 }} />
                <th onClick={() => toggleSort("common_name")} style={{ minWidth: 180 }}>
                  <span className="flex items-center gap-1">System <SortIcon field="common_name" /></span>
                </th>
                <th>Designation</th>
                <th onClick={() => toggleSort("category_id")}>
                  <span className="flex items-center gap-1">Type <SortIcon field="category_id" /></span>
                </th>
                <th onClick={() => toggleSort("role_type")}>
                  <span className="flex items-center gap-1">Role <SortIcon field="role_type" /></span>
                </th>
                <th onClick={() => toggleSort("manufacturer")}>
                  <span className="flex items-center gap-1">Manufacturer <SortIcon field="manufacturer" /></span>
                </th>
                <th onClick={() => toggleSort("country_of_origin")}>
                  <span className="flex items-center gap-1">Origin <SortIcon field="country_of_origin" /></span>
                </th>
                <th onClick={() => toggleSort("entered_service_year")} style={{ textAlign: "right" }}>
                  <span className="flex items-center justify-end gap-1">Entered <SortIcon field="entered_service_year" /></span>
                </th>
                <th style={{ textAlign: "right" }}>Built</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 20 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={10}>
                      <div
                        className="h-4 animate-pulse rounded bg-[hsl(var(--bp-surface))]"
                        style={{ width: `${60 + (i % 4) * 8}%` }}
                      />
                    </td>
                  </tr>
                ))
              ) : (
                (data?.platforms || []).map((p) => {
                  const SubIcon = p.subcategory_id ? SUBCATEGORY_ICONS[p.subcategory_id] : null;
                  const CatIcon = SubIcon || CATEGORY_ICONS[p.category_id] || MissileIcon;
                  const isSelected = selectedId === p.platform_id;
                  return (
                    <tr
                      key={p.platform_id}
                      className={isSelected ? "selected" : ""}
                      tabIndex={0}
                      onClick={() => setSelectedId(isSelected ? null : p.platform_id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(isSelected ? null : p.platform_id);
                        }
                      }}
                      data-testid={`row-${p.platform_id}`}
                    >
                      <td className="text-center">
                        <CatIcon className="inline-block h-3.5 w-3.5 opacity-50" />
                      </td>
                      <td className="font-medium text-[hsl(var(--bp-text))]" title={p.common_name}>{p.common_name}</td>
                      <td className="text-[hsl(var(--bp-text-muted))]" title={p.official_designation || undefined}>
                        {p.official_designation || "—"}
                      </td>
                      <td className="capitalize text-[hsl(var(--bp-text-muted))]">{p.category_id}</td>
                      <td className="text-[hsl(var(--bp-text-muted))]">
                        {p.role_type ? p.role_type.replace(/_/g, " ") : "—"}
                      </td>
                      <td className="text-[hsl(var(--bp-text-muted))]" title={p.manufacturer}>{p.manufacturer}</td>
                      <td className="text-[hsl(var(--bp-text-muted))]">
                        {countryFlag(p.country_of_origin)} {countryLabel(p.country_of_origin)}
                      </td>
                      <td className="text-right tabular-nums">{p.entered_service_year || "—"}</td>
                      <td className="text-right tabular-nums text-[hsl(var(--bp-text-muted))]">
                        {p.units_built ? p.units_built.toLocaleString() : "—"}
                      </td>
                      <td>
                        {p.status_id && (
                          <span
                            className="text-xs"
                            style={{ color: statusConfig[p.status_id]?.color }}
                          >
                            {statusConfig[p.status_id]?.label ?? p.status_id.replace(/_/g, " ")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[hsl(var(--bp-line-faint))] px-4 py-2.5">
            <button
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
              className="text-xs text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-text))] disabled:cursor-not-allowed disabled:opacity-30"
              data-testid="button-prev"
            >
              ← Previous
            </button>
            <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
              Page {page + 1} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages - 1}
              onClick={() => setPage(p => p + 1)}
              className="text-xs text-[hsl(var(--bp-text-muted))] hover:text-[hsl(var(--bp-text))] disabled:cursor-not-allowed disabled:opacity-30"
              data-testid="button-next"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
