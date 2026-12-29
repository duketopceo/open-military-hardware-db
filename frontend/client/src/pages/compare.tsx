import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "wouter";
import { Search, X, Plus } from "lucide-react";
import { MILITARY_ICONS, MissileIcon } from "@/components/MilitaryIcons";
import type { PlatformListResponse, PlatformSummary, CompareResponse } from "@/lib/api";
import {
  categoryConfig, countryFlag, countryLabel, formatYear, roleTypeConfig, statusConfig,
} from "@/lib/api";
import { AppShell } from "@/components/AppShell";

const CATEGORY_ICONS = MILITARY_ICONS;

const ERA_LABELS: Record<string, string> = {
  pioneer: "Pioneer era",
  wwi: "First World War",
  interwar: "Interwar period",
  wwii: "Second World War",
  "cold-war": "Cold War",
  "post-cold-war": "Post-Cold War",
  modern: "Modern era",
};

const SPEC_LABELS: Record<string, string> = {
  length_m: "Length (m)",
  width_m: "Width (m)",
  height_m: "Height (m)",
  weight_empty_kg: "Empty weight (kg)",
  weight_max_kg: "Maximum weight (kg)",
  speed_max_kmh: "Maximum speed (km/h)",
  speed_cruise_kmh: "Cruising speed (km/h)",
  range_km: "Range (km)",
  combat_radius_km: "Combat radius (km)",
  ceiling_m: "Service ceiling (m)",
  crew_min: "Minimum crew",
  crew_max: "Maximum crew",
  powerplant_count: "Number of powerplants",
  power_output_hp: "Power output (hp)",
  armor_thickness_mm: "Armor thickness (mm)",
};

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
  if (SPEC_LABELS[key]) return SPEC_LABELS[key];
  for (const [suffix, unit] of UNIT_SUFFIXES) {
    if (key.endsWith(suffix)) {
      const base = key.slice(0, -suffix.length).replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
      return base + unit;
    }
  }
  return key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? value.toLocaleString()
      : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  return String(value);
}

function displayField(key: keyof CompareResponse["platforms"][number], raw: unknown): React.ReactNode {
  if (raw === null || raw === undefined || raw === "") return "—";
  const value = String(raw);
  switch (key) {
    case "category_id":
      return categoryConfig[value]?.label ?? value;
    case "era_id":
      return ERA_LABELS[value] ?? value;
    case "role_type":
      return roleTypeConfig[value]?.label ?? value;
    case "country_of_origin":
      return <>{countryFlag(value)} {countryLabel(value)}</>;
    case "status_id":
      return <span style={{ color: statusConfig[value]?.color }}>{statusConfig[value]?.label ?? value.replace(/_/g, " ")}</span>;
    case "entered_service_year":
    case "retired_year":
      return formatYear(Number(raw));
    default:
      return typeof raw === "number" ? raw.toLocaleString() : value;
  }
}

interface SelectedPlatform {
  id: string;
  name: string;
}

export default function ComparePage() {
  const [selected, setSelected] = useState<SelectedPlatform[]>([]);
  const [search, setSearch] = useState("");
  const selectedIds = selected.map((p) => p.id);

  const { data: searchResults } = useQuery<PlatformListResponse>({
    queryKey: [`/api/v1/platforms?search=${search}&limit=10`],
    enabled: search.length >= 2,
  });

  const { data: comparison, isLoading: comparing } = useQuery<CompareResponse>({
    queryKey: [`/api/v1/compare?ids=${selectedIds.join(",")}`],
    enabled: selectedIds.length >= 2,
  });

  const addPlatform = (platform: PlatformSummary) => {
    if (!selectedIds.includes(platform.platform_id) && selected.length < 10) {
      setSelected([...selected, { id: platform.platform_id, name: platform.common_name }]);
      setSearch("");
    }
  };

  const removePlatform = (id: string) => {
    setSelected(selected.filter((p) => p.id !== id));
  };

  const fields: Array<{ label: string; key: keyof CompareResponse["platforms"][number] }> = [
    { label: "Designation", key: "official_designation" },
    { label: "Category", key: "category_id" },
    { label: "Era", key: "era_id" },
    { label: "Role", key: "role_type" },
    { label: "Manufacturer", key: "manufacturer" },
    { label: "Country of origin", key: "country_of_origin" },
    { label: "Service year", key: "entered_service_year" },
    { label: "Retired", key: "retired_year" },
    { label: "Status", key: "status_id" },
    { label: "Units built", key: "units_built" },
  ];

  const allSpecKeys = (() => {
    const keys = new Set<string>();
    comparison?.platforms.forEach((p) => {
      Object.keys(p.specifications || {}).forEach((k) => {
        if (!k.endsWith("_id") && k !== "platform_id") keys.add(k);
      });
    });
    return Array.from(keys).slice(0, 20);
  })();

  return (
    <AppShell>
      <div className="flex h-full flex-col overflow-hidden">
        <div className="border-b border-[hsl(var(--bp-line-faint))] px-5 py-4 lg:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h1 className="font-serif text-[28px] leading-tight text-[hsl(var(--bp-text))]">
              Compare platforms
            </h1>
            <span className="font-mono text-xs tabular-nums text-[hsl(var(--bp-text-faint))]">
              {selected.length} selected · 2–10 systems
            </span>
          </div>

          <div className="relative mt-3 max-w-md">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[hsl(var(--bp-text-faint))]" />
            <input
              data-testid="input-compare-search"
              type="search"
              placeholder="Search platforms to compare"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-sm border border-[hsl(var(--bp-line-faint))] bg-transparent pl-9 pr-3 text-[13px] text-[hsl(var(--bp-text))] placeholder:text-[hsl(var(--bp-text-faint))] focus:border-[hsl(var(--bp-accent)/0.6)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--bp-accent))]"
            />

            {search.length >= 2 && searchResults && searchResults.platforms.length > 0 && (
              <div className="glass-heavy absolute left-0 top-full z-20 mt-1 w-full overflow-hidden">
                {searchResults.platforms
                  .filter((p) => !selectedIds.includes(p.platform_id))
                  .slice(0, 6)
                  .map((p) => {
                    const CatIcon = CATEGORY_ICONS[p.category_id] || MissileIcon;
                    return (
                      <button
                        key={p.platform_id}
                        onClick={() => addPlatform(p)}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors hover:bg-[var(--glass-bg-hover)]"
                        data-testid={`add-compare-${p.platform_id}`}
                      >
                        <CatIcon className="h-3.5 w-3.5 flex-shrink-0 text-[hsl(var(--bp-text-faint))]" />
                        <span className="truncate text-[hsl(var(--bp-text))]">{p.common_name}</span>
                        <span className="ml-auto flex-shrink-0 text-xs text-[hsl(var(--bp-text-faint))]">
                          {categoryConfig[p.category_id]?.label ?? p.category_id}
                        </span>
                        <Plus className="h-3.5 w-3.5 flex-shrink-0 text-[hsl(var(--bp-accent))]" />
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          {selected.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selected.map((p) => (
                <span key={p.id} className="tag-chip active" title={p.id}>
                  {p.name}
                  <button
                    onClick={() => removePlatform(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="ml-0.5 opacity-60 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto overscroll-contain">
          {selected.length < 2 && (
            <div className="mx-auto max-w-md px-6 py-24 text-center">
              <p className="font-serif text-[24px] text-[hsl(var(--bp-text))]">
                Select two platforms to compare
              </p>
              <p className="mt-2 text-sm text-[hsl(var(--bp-text-muted))]">
                Search above and add up to ten records. Differences appear in a single table.
              </p>
            </div>
          )}

          {comparing && selected.length >= 2 && (
            <div className="space-y-3 p-6">
              <div className="h-8 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
              <div className="h-64 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
            </div>
          )}

          {comparison && comparison.platforms.length >= 2 && (
            <table className="intel-table" data-testid="table-compare">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-[150px] bg-[hsl(var(--bp-surface))]">Field</th>
                  {comparison.platforms.map((p) => {
                    const CatIcon = CATEGORY_ICONS[p.category_id] || MissileIcon;
                    return (
                      <th key={p.platform_id} className="min-w-[170px]">
                        <Link href={`/platform/${p.platform_id}`}>
                          <span className="flex cursor-pointer items-center gap-1.5 hover:text-[hsl(var(--bp-accent-text))]">
                            <CatIcon className="h-3.5 w-3.5 opacity-50" />
                            {p.common_name}
                          </span>
                        </Link>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {fields.map((field) => (
                  <tr key={field.key} className="!cursor-default">
                    <td className="sticky left-0 z-10 bg-[hsl(var(--bp-base))] font-medium text-[hsl(var(--bp-text-muted))]">
                      {field.label}
                    </td>
                    {comparison.platforms.map((p) => (
                      <td key={p.platform_id}>{displayField(field.key, p[field.key])}</td>
                    ))}
                  </tr>
                ))}

                {allSpecKeys.length > 0 && (
                  <tr className="!cursor-default bg-[hsl(var(--bp-surface))]">
                    <td
                      colSpan={comparison.platforms.length + 1}
                      className="!py-2 font-medium text-[hsl(var(--bp-text-muted))]"
                    >
                      Specifications
                    </td>
                  </tr>
                )}
                {allSpecKeys.map((key) => (
                  <tr key={`spec-${key}`} className="!cursor-default">
                    <td className="sticky left-0 z-10 bg-[hsl(var(--bp-base))] font-medium text-[hsl(var(--bp-text-muted))]">
                      {humanize(key)}
                    </td>
                    {comparison.platforms.map((p) => (
                      <td key={p.platform_id} className="font-mono">
                        {formatValue(p.specifications?.[key])}
                      </td>
                    ))}
                  </tr>
                ))}

                <tr className="!cursor-default">
                  <td className="sticky left-0 z-10 bg-[hsl(var(--bp-base))] font-medium text-[hsl(var(--bp-text-muted))]">
                    Armaments
                  </td>
                  {comparison.platforms.map((p) => (
                    <td key={p.platform_id}>
                      <span className="font-mono tabular-nums">{p.armaments?.length || 0}</span>
                      <span className="ml-1.5 text-xs text-[hsl(var(--bp-text-faint))]">systems</span>
                    </td>
                  ))}
                </tr>

                <tr className="!cursor-default">
                  <td className="sticky left-0 z-10 bg-[hsl(var(--bp-base))] font-medium text-[hsl(var(--bp-text-muted))]">
                    Operators
                  </td>
                  {comparison.platforms.map((p) => (
                    <td key={p.platform_id}>
                      <span className="font-mono tabular-nums">{p.operators?.length || 0}</span>
                      <span className="ml-1.5 text-xs text-[hsl(var(--bp-text-faint))]">nations</span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
