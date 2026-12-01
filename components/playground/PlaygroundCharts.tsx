"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "@/components/dashboard/DashboardPresentation";
import { playgroundDepartmentHref } from "@/lib/playgroundScope";
import type { PlaygroundCounts, PlaygroundSummary } from "@/lib/playgroundDashboard";

const deliveryStatuses = [
  { key: "queued", label: "Pending", axisLabel: "Pending", color: "#f59e0b" },
  { key: "awaitingConfirmation", label: "Awaiting confirmation", axisLabel: "Awaiting", color: "#6366f1" },
  { key: "sent", label: "Confirmed sent", axisLabel: "Sent", color: "#10b981" },
  { key: "failed", label: "Failed", axisLabel: "Failed", color: "#ef4444" },
] as const;
const comparisonMetrics = [
  { key: "leads", label: "Leads" },
  { key: "campaigns", label: "Campaigns" },
  { key: "withEmail", label: "Leads with email" },
  ...deliveryStatuses,
] as const satisfies ReadonlyArray<{ key: keyof PlaygroundCounts; label: string }>;
type ComparisonMetric = typeof comparisonMetrics[number]["key"];
const colors = ["#2563eb", "#8b5cf6", "#0ea5e9", "#4f46e5"];
const formatCount = (value: unknown) => Number(value ?? 0).toLocaleString();
const selectClassName = "h-9 max-w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 focus-visible:outline-2 focus-visible:outline-blue-600";

function DepartmentTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value?: string } }) {
  return <text x={x} y={y} textAnchor="middle" fill="#71717a" fontSize={10}>
    {String(payload?.value ?? "").split(" ").map((word, index) => <tspan key={index} x={x} dy={index === 0 ? 14 : 12}>{word}</tspan>)}
  </text>;
}

export function PlaygroundCharts({ summary }: { summary: PlaygroundSummary }) {
  const router = useRouter();
  const [department, setDepartment] = useState("all");
  const [metric, setMetric] = useState<ComparisonMetric>("leads");
  const selectedCounts = summary.departments.find(row => row.department === department) ?? summary.totals;
  const delivery = deliveryStatuses.map(status => ({ ...status, value: selectedCounts[status.key] }));
  const comparison = summary.departments.map((row, index) => ({
    label: row.label, value: row[metric], color: colors[index % colors.length], href: playgroundDepartmentHref(row.department),
  }));
  const metricLabel = comparisonMetrics.find(option => option.key === metric)?.label ?? "Leads";

  return <section aria-label="Playground activity charts" className="grid gap-5 xl:grid-cols-2">
    <ChartCard title="Email delivery" subtitle="Current email jobs. Select a status to compare it across departments.">
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="playground-chart-department" className="text-xs font-medium text-zinc-500">Department</label>
        <select id="playground-chart-department" value={department} onChange={event => setDepartment(event.target.value)} className={selectClassName}>
          <option value="all">All departments</option>
          {summary.departments.map(row => <option key={row.department} value={row.department}>{row.label}</option>)}
        </select>
      </div>
      <div className="mt-5 h-64 min-w-0" role="img" aria-label={`Email delivery: ${delivery.map(row => `${row.label}: ${row.value}`).join(", ")}`}>
        {delivery.some(row => row.value > 0) ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={delivery} margin={{ top: 24, right: 12, left: 0, bottom: 8 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
            <XAxis dataKey="axisLabel" tick={{ fontSize: 10 }} interval={0} tickLine={false} axisLine={false} height={44} />
            <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f4f4f5" }} labelFormatter={label => delivery.find(row => row.axisLabel === label)?.label ?? label} formatter={value => [formatCount(value), "Email jobs"]} />
            <Bar dataKey="value" isAnimationActive={false} maxBarSize={64} radius={[4, 4, 0, 0]} cursor="pointer" onClick={(_entry, index) => { const status = delivery[index]; if (status) setMetric(status.key); }}>
              {delivery.map(row => <Cell key={row.key} fill={row.color} fillOpacity={metric === row.key ? 1 : 0.8} />)}
              <LabelList dataKey="value" position="top" formatter={formatCount} className="text-xs" />
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-zinc-500">{department === "all" ? "No email jobs yet." : "No email jobs in this department yet."}</div>}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500">Awaiting confirmation means Make.com has received the email job; a final callback is still pending.</p>
    </ChartCard>
    <ChartCard title="Department comparison" subtitle="Choose a metric. Select a department bar to open its campaigns.">
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="playground-chart-metric" className="text-xs font-medium text-zinc-500">Compare</label>
        <select id="playground-chart-metric" value={metric} onChange={event => setMetric(event.target.value as ComparisonMetric)} className={selectClassName}>
          {comparisonMetrics.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
      </div>
      <div className="mt-5 h-64 min-w-0" role="img" aria-label={`${metricLabel} by department: ${comparison.map(row => `${row.label}: ${row.value}`).join(", ")}`}>
        {comparison.some(row => row.value > 0) ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={comparison} margin={{ top: 24, right: 12, left: 0, bottom: 8 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
            <XAxis dataKey="label" tick={<DepartmentTick />} interval={0} tickLine={false} axisLine={false} height={44} />
            <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f4f4f5" }} formatter={value => [formatCount(value), metricLabel]} />
            <Bar dataKey="value" isAnimationActive={false} maxBarSize={64} radius={[4, 4, 0, 0]} cursor="pointer" onClick={(_entry, index) => { const row = comparison[index]; if (row) router.push(row.href); }}>
              {comparison.map(row => <Cell key={row.href} fill={row.color} />)}
              <LabelList dataKey="value" position="top" formatter={formatCount} className="text-xs" />
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-zinc-500">No {metricLabel.toLowerCase()} to compare yet.</div>}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500">Department links in the table below provide the same navigation.</p>
    </ChartCard>
  </section>;
}
