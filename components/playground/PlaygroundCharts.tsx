"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "@/components/dashboard/DashboardPresentation";
import type { PlaygroundSummary } from "@/lib/playgroundDashboard";

const deliveryStatuses = [
  { key: "queued", label: "Pending", axisLabel: "Pending", color: "#f59e0b" },
  { key: "awaitingConfirmation", label: "Awaiting confirmation", axisLabel: "Awaiting", color: "#6366f1" },
  { key: "sent", label: "Confirmed sent", axisLabel: "Sent", color: "#10b981" },
  { key: "failed", label: "Failed", axisLabel: "Failed", color: "#ef4444" },
] as const;
const coverageStatuses = [
  { key: "withEmail", label: "With email", color: "#2563eb" },
  { key: "missingEmail", label: "Missing email", color: "#f59e0b" },
] as const;
const formatCount = (value: unknown) => Number(value ?? 0).toLocaleString();

export function PlaygroundCharts({ summary }: { summary: PlaygroundSummary }) {
  const router = useRouter();
  const delivery = deliveryStatuses.map(status => ({ ...status, value: summary.totals[status.key] }));
  const coverage = coverageStatuses.map(status => ({ ...status, value: summary.totals[status.key] }));

  return <section aria-label="Playground activity charts" className="grid gap-5 xl:grid-cols-2">
    <ChartCard title="Email delivery" subtitle="Current Playground email jobs.">
      <div className="mt-5 h-64 min-w-0" role="img" aria-label={`Email delivery: ${delivery.map(row => `${row.label}: ${row.value}`).join(", ")}`}>
        {delivery.some(row => row.value > 0) ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={delivery} margin={{ top: 24, right: 12, left: 0, bottom: 8 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
            <XAxis dataKey="axisLabel" tick={{ fontSize: 10 }} interval={0} tickLine={false} axisLine={false} height={44} />
            <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f4f4f5" }} labelFormatter={label => delivery.find(row => row.axisLabel === label)?.label ?? label} formatter={value => [formatCount(value), "Email jobs"]} />
            <Bar dataKey="value" isAnimationActive={false} maxBarSize={64} radius={[4, 4, 0, 0]}>
              {delivery.map(row => <Cell key={row.key} fill={row.color} />)}
              <LabelList dataKey="value" position="top" formatter={formatCount} className="text-xs" />
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-zinc-500">No email jobs yet.</div>}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500">Awaiting confirmation means Make.com has received the email job; a final callback is still pending.</p>
    </ChartCard>
    <ChartCard title="Contact coverage" subtitle="Email availability across Playground campaigns.">
      <div className="mt-5 h-64 min-w-0" role="img" aria-label={`Contact coverage: ${coverage.map(row => `${row.label}: ${row.value}`).join(", ")}`}>
        {coverage.some(row => row.value > 0) ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={coverage} margin={{ top: 24, right: 12, left: 0, bottom: 8 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={0} tickLine={false} axisLine={false} height={44} />
            <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f4f4f5" }} formatter={value => [formatCount(value), "Leads"]} />
            <Bar dataKey="value" isAnimationActive={false} maxBarSize={64} radius={[4, 4, 0, 0]} cursor="pointer" onClick={() => router.push("/playground/campaigns")}>
              {coverage.map(row => <Cell key={row.key} fill={row.color} />)}
              <LabelList dataKey="value" position="top" formatter={formatCount} className="text-xs" />
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-zinc-500">No Playground leads yet.</div>}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500"><Link href="/playground/campaigns" className="text-blue-700 hover:underline">View Playground campaigns</Link> to review contact details.</p>
    </ChartCard>
  </section>;
}
