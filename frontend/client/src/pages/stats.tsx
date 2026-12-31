import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from "recharts";
import type { StatsResponse, MilexResponse, CompanyResponse, TransferResponse, SipriStatsResponse } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { roleTypeConfig } from "@/lib/api";

const CHART_COLORS = [
  "hsl(18 58% 55%)",
  "hsl(203 27% 60%)",
  "hsl(103 22% 56%)",
  "hsl(5 42% 62%)",
  "hsl(32 51% 62%)",
];

const AXIS_TICK = { fill: "hsl(45 8% 55%)", fontSize: 11, fontFamily: "var(--font-mono)" };
const GRID_COLOR = "hsl(55 7% 20%)";

const DOMAIN_COLORS: Record<string, string> = {
  Air: "hsl(203 27% 60%)",
  Land: "hsl(103 22% 56%)",
  Sea: "hsl(219 24% 62%)",
  Munition: "hsl(32 51% 62%)",
};

interface TooltipPayloadItem {
  value?: number | string;
  name?: string;
  dataKey?: string;
  stroke?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  valueSuffix?: string;
  formatValue?: (value: number) => string;
}

function ChartTooltip({ active, payload, label, valueSuffix = "", formatValue }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-heavy rounded px-3 py-2 text-xs">
      <p className="font-medium text-[hsl(var(--bp-text))]">{label}</p>
      {payload.map((p, i) => {
        const num = typeof p.value === "number" ? p.value : Number(p.value ?? 0);
        const shown = formatValue ? formatValue(num) : num.toLocaleString();
        return (
          <p key={i} className="font-mono tabular-nums text-[hsl(var(--bp-accent-text))]">
            {payload.length > 1 && p.dataKey ? `${p.dataKey}: ` : ""}
            {shown}{valueSuffix}
          </p>
        );
      })}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number | string }) {
  return (
    <div
      className="border-t border-[hsl(var(--bp-line))] pt-3"
      data-testid={`kpi-${label.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <p className="text-xs text-[hsl(var(--bp-text-muted))]">{label}</p>
      <p className="mt-1 font-serif text-[28px] leading-none tabular-nums text-[hsl(var(--bp-text))]">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </div>
  );
}

interface BarListRow {
  name: string;
  value: number;
  color?: string;
}

function BarList({ title, note, rows }: { title: string; note?: string; rows: BarListRow[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <section className="border-t border-[hsl(var(--bp-line))] pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-[hsl(var(--bp-text))]">{title}</h3>
        {note && <span className="text-xs text-[hsl(var(--bp-text-faint))]">{note}</span>}
      </div>
      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row.name}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] text-[hsl(var(--bp-text-muted))]">{row.name}</span>
              <span className="flex-shrink-0 font-mono text-xs tabular-nums text-[hsl(var(--bp-text))]">
                {row.value.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-sm bg-[hsl(var(--bp-surface-2))]">
              <div
                className="h-full"
                style={{
                  width: `${(row.value / max) * 100}%`,
                  background: row.color ?? "hsl(var(--bp-accent))",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ChartBlock({
  title,
  note,
  className = "",
  children,
}: {
  title: string;
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`border-t border-[hsl(var(--bp-line))] pt-4 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium text-[hsl(var(--bp-text))]">{title}</h3>
        {note && <span className="text-xs text-[hsl(var(--bp-text-faint))]">{note}</span>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function StatsPage() {
  const { data: stats, isLoading } = useQuery<StatsResponse>({
    queryKey: ["/api/v1/stats"],
  });

  const { data: sipriStats } = useQuery<SipriStatsResponse>({
    queryKey: ["/api/v1/sipri/stats"],
  });

  const { data: milexData } = useQuery<MilexResponse>({
    queryKey: ["/api/v1/sipri/expenditure", { year_from: 2024, year_to: 2024 }],
    queryFn: () => fetch("/api/v1/sipri/expenditure?year_from=2024&year_to=2024").then(r => r.json()),
  });

  const { data: companiesData } = useQuery<CompanyResponse>({
    queryKey: ["/api/v1/sipri/companies", { year: 2024, limit: 10 }],
    queryFn: () => fetch("/api/v1/sipri/companies?year=2024&limit=10").then(r => r.json()),
  });

  const { data: transfersData } = useQuery<TransferResponse>({
    queryKey: ["/api/v1/sipri/transfers", { limit: 500 }],
    queryFn: () => fetch("/api/v1/sipri/transfers?limit=500").then(r => r.json()),
  });

  const { data: milexTimeData } = useQuery<MilexResponse>({
    queryKey: ["/api/v1/sipri/expenditure/timeseries"],
    queryFn: () => fetch("/api/v1/sipri/expenditure?year_from=2000&year_to=2024").then(r => r.json()),
  });

  if (isLoading || !stats) {
    return (
      <AppShell>
        <div className="space-y-5 p-6 lg:p-10">
          <div className="h-8 w-56 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded bg-[hsl(var(--bp-surface))]" />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  const categoryRows: BarListRow[] = Object.entries(stats.categories).map(([k, v]) => {
    const name = k.charAt(0).toUpperCase() + k.slice(1);
    return { name, value: v, color: DOMAIN_COLORS[name] };
  });

  const STATUS_LABELS: Record<string, string> = {
    active_service: "Active service",
    in_production: "In production",
    limited_service: "Limited service",
    in_development: "In development",
    prototype: "Prototype",
    retired: "Retired",
    cancelled: "Cancelled",
  };
  const statusRows: BarListRow[] = Object.entries(stats.statuses)
    .filter(([, v]) => v > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([k, v]) => ({
      name: STATUS_LABELS[k] ?? (k.charAt(0).toUpperCase() + k.slice(1).toLowerCase().replace(/_/g, " ")),
      value: v,
    }));

  const ERA_LABELS: Array<[string, string]> = [
    ["Pioneer", "Pioneer"],
    ["First World War", "First World War"],
    ["Interwar", "Interwar"],
    ["Second World War", "Second World War"],
    ["Cold War", "Cold War"],
    ["Post-Cold War", "Post-Cold War"],
    ["Modern", "Modern"],
  ];
  const eraRows: BarListRow[] = Object.entries(stats.eras)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({
      name: ERA_LABELS.find(([prefix]) => k.startsWith(prefix))?.[1] ?? k.replace(/\s*\(.*\)$/, ""),
      value: v,
      color: "hsl(203 27% 60%)",
    }));

  const decadeRows: BarListRow[] = Object.entries(stats.decades || {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([k, v]) => ({ name: `${k}s`, value: v, color: "hsl(203 27% 60%)" }));

  const roleRows: BarListRow[] = Object.entries(stats.role_types || {})
    .filter(([, v]) => v > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([k, v]) => ({
      name: roleTypeConfig[k]?.label ?? (k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " ")),
      value: v,
    }));

  const countryRows: BarListRow[] = Object.entries(stats.countries)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([k, v]) => ({ name: k, value: v, color: "hsl(103 22% 56%)" }));

  const topSpenders = milexData
    ? [...milexData.records]
      .filter(r => r.spending_usd_m && r.spending_usd_m > 0)
      .sort((a, b) => (b.spending_usd_m || 0) - (a.spending_usd_m || 0))
      .slice(0, 10)
      .map(r => ({ name: r.country_name, value: Math.round(r.spending_usd_m || 0) }))
    : [];

  const topCompanies = companiesData
    ? companiesData.companies.slice(0, 10).map(c => ({
      name: c.company_name.length > 24 ? c.company_name.slice(0, 22) + "…" : c.company_name,
      fullName: c.company_name,
      value: Math.round(c.arms_revenue_usd_m || 0),
      country: c.country,
    }))
    : [];

  const transferRecipients = (() => {
    if (!transfersData) return [];
    const byRecipient: Record<string, number> = {};
    transfersData.transfers.forEach(t => {
      if (t.sipri_tiv_delivered && t.sipri_tiv_delivered > 0) {
        byRecipient[t.recipient] = (byRecipient[t.recipient] || 0) + t.sipri_tiv_delivered;
      }
    });
    return Object.entries(byRecipient)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([name, value]) => ({ name, value: Math.round(value) }));
  })();

  const spendingSeries = (() => {
    if (!milexTimeData) return { top5: [] as string[], lineData: [] as Array<Record<string, number>> };
    const latestByCountry: Record<string, number> = {};
    milexTimeData.records.forEach(r => {
      if (r.spending_usd_m && r.spending_usd_m > 0 && r.year === 2024) {
        latestByCountry[r.country_name] = r.spending_usd_m;
      }
    });
    const top5 = Object.entries(latestByCountry)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([name]) => name);
    const byYear: Record<number, Record<string, number>> = {};
    milexTimeData.records.forEach(r => {
      if (top5.includes(r.country_name) && r.spending_usd_m && r.spending_usd_m > 0) {
        if (!byYear[r.year]) byYear[r.year] = {};
        byYear[r.year][r.country_name] = Math.round(r.spending_usd_m);
      }
    });
    const lineData = Object.entries(byYear)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([year, vals]) => ({ year: Number(year), ...vals }));
    return { top5, lineData };
  })();

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[1240px] space-y-10 px-5 py-7 lg:px-10 lg:py-10">
          <header>
            <h1 className="font-serif text-[34px] leading-tight text-[hsl(var(--bp-text))]">
              Database in numbers
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[hsl(var(--bp-text-muted))]">
              Counts from the live archive, from platform coverage to SIPRI open data.
            </p>
          </header>

          <section className="grid grid-cols-2 gap-x-5 gap-y-5 md:grid-cols-4">
            <Kpi label="Platforms" value={stats.platforms_count} />
            <Kpi label="Specifications" value={stats.specifications_count} />
            <Kpi label="Economics" value={stats.economics_count} />
            <Kpi label="Armaments" value={stats.armaments_count} />
            <Kpi label="Operators" value={stats.operators_count} />
            <Kpi label="Conflicts" value={stats.platform_conflicts_count} />
            <Kpi label="Media records" value={stats.media_count} />
            <Kpi label="Source citations" value={stats.sources_count} />
          </section>

          <section>
            <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">Collection profile</h2>
            <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
              <BarList title="Distribution by domain" rows={categoryRows} />
              <BarList title="Operational status" rows={statusRows} />
              <BarList title="Platforms by era" rows={eraRows} />
              <BarList title="Role classification" rows={roleRows} />
              <BarList title="Platforms by reference decade" rows={decadeRows} />
              <BarList title="Top countries of origin" note="Top 8" rows={countryRows} />
            </div>
          </section>

          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[hsl(var(--bp-line))] pt-6">
              <div>
                <h2 className="font-serif text-[26px] text-[hsl(var(--bp-text))]">SIPRI open data</h2>
                <p className="mt-1 text-xs text-[hsl(var(--bp-text-faint))]">
                  Military expenditure, arms industry, and transfers
                </p>
              </div>
            </div>

            {sipriStats && (
              <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5 md:grid-cols-4">
                <Kpi label="Countries tracked" value={sipriStats.countries_tracked} />
                <Kpi label="Years of data" value="1949–2024" />
                <Kpi label="Arms companies" value={sipriStats.arms_companies} />
                <Kpi label="US transfer records" value={sipriStats.transfer_records} />
              </div>
            )}

            <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 xl:grid-cols-2">
              {topSpenders.length > 0 && (
                <ChartBlock title="Top 10 military spenders" note="2024, USD millions">
                  <ResponsiveContainer width="100%" height={290}>
                    <BarChart data={topSpenders} layout="vertical" margin={{ left: 4, right: 12, top: 0, bottom: 0 }}>
                      <XAxis
                        type="number"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}B`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={112}
                      />
                      <Tooltip
                        cursor={{ fill: GRID_COLOR }}
                        content={<ChartTooltip formatValue={(v) => `$${(v / 1000).toFixed(1)}B`} />}
                      />
                      <Bar dataKey="value" fill="hsl(18 58% 55%)" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartBlock>
              )}

              {topCompanies.length > 0 && (
                <ChartBlock title="Top 10 arms companies" note="2024, arms revenue">
                  <ResponsiveContainer width="100%" height={290}>
                    <BarChart data={topCompanies} layout="vertical" margin={{ left: 4, right: 12, top: 0, bottom: 0 }}>
                      <XAxis
                        type="number"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}B`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={148}
                      />
                      <Tooltip
                        cursor={{ fill: GRID_COLOR }}
                        content={<ChartTooltip formatValue={(v) => `$${(v / 1000).toFixed(1)}B`} />}
                      />
                      <Bar dataKey="value" fill="hsl(203 27% 60%)" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartBlock>
              )}

              {transferRecipients.length > 0 && (
                <ChartBlock title="US arms transfer recipients" note="By TIV delivered">
                  <ResponsiveContainer width="100%" height={290}>
                    <BarChart data={transferRecipients} layout="vertical" margin={{ left: 4, right: 12, top: 0, bottom: 0 }}>
                      <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={112}
                      />
                      <Tooltip
                        cursor={{ fill: GRID_COLOR }}
                        content={<ChartTooltip valueSuffix=" TIV" />}
                      />
                      <Bar dataKey="value" fill="hsl(103 22% 56%)" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartBlock>
              )}

              {spendingSeries.lineData.length > 0 && (
                <ChartBlock
                  title="Military spending over time"
                  note="Top 5 spenders, 2000–2024"
                  className="xl:col-span-2"
                >
                  <ResponsiveContainer width="100%" height={320}>
                    <LineChart data={spendingSeries.lineData} margin={{ left: 4, right: 12, top: 4, bottom: 0 }}>
                      <XAxis dataKey="year" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                        tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}B`}
                      />
                      <Tooltip
                        content={<ChartTooltip formatValue={(v) => `$${(v / 1000).toFixed(1)}B`} />}
                      />
                      <Legend
                        formatter={(value) => (
                          <span className="font-mono text-xs text-[hsl(var(--bp-text-muted))]">{value}</span>
                        )}
                      />
                      {spendingSeries.top5.map((country, i) => (
                        <Line
                          key={country}
                          type="monotone"
                          dataKey={country}
                          stroke={CHART_COLORS[i % CHART_COLORS.length]}
                          strokeWidth={1.75}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </ChartBlock>
              )}
            </div>

            <p className="mt-8 border-t border-[hsl(var(--bp-line-faint))] pt-3 text-xs text-[hsl(var(--bp-text-faint))]">
              Data: Stockholm International Peace Research Institute (SIPRI), CC BY-NC-SA 4.0.
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
