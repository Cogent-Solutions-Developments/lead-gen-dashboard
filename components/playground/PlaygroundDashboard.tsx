"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Mail, RefreshCw, Rocket, Send, Users, Webhook, XCircle } from "lucide-react";
import { CampaignPageHeader } from "@/components/campaigns/CampaignListPresentation";
import { ChartCard, SummaryMetric } from "@/components/dashboard/DashboardPresentation";
import { Button } from "@/components/ui/button";
import { playgroundDepartmentHref } from "@/lib/playgroundScope";
import { getPlaygroundSummary, type PlaygroundSummary } from "@/lib/playgroundDashboard";

const PlaygroundCharts = dynamic(() => import("./PlaygroundCharts").then(module => module.PlaygroundCharts), {
  ssr: false,
  loading: () => <p role="status" className="py-8 text-sm text-zinc-500">Loading charts…</p>,
});

const formatCount = (value: number) => value.toLocaleString();

export function PlaygroundDashboard() {
  const [summary, setSummary] = useState<PlaygroundSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    setError(false);
    try {
      const data = await getPlaygroundSummary(request.signal);
      if (!request.signal.aborted) setSummary(data);
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    return () => controller.current?.abort();
  }, [refresh]);

  const totals = summary?.totals;
  const missingWebhooks = summary?.departments.filter(row => row.campaigns > 0 && row.activeWebhooks === 0) ?? [];

  return <div className="space-y-6">
    <CampaignPageHeader title="Playground" description="An overview of your Playground campaigns and email delivery.">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void refresh()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
      </div>
    </CampaignPageHeader>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Could not load Playground statistics. Refresh to try again.{summary ? " Showing the last loaded results." : ""}</p>}
    {!summary && loading && <p role="status" className="py-8 text-sm text-zinc-500">Loading Playground statistics…</p>}
    {summary && totals && <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>All Playground departments</span>
        <span>Updated {new Date(summary.generatedAt).toLocaleString()}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryMetric icon={Rocket} label="Campaigns" value={formatCount(totals.campaigns)} detail="Playground campaigns only" tone="bg-blue-50 text-blue-600" />
        <SummaryMetric icon={Users} label="Leads" value={formatCount(totals.leads)} detail="Contacts across your campaigns" tone="bg-violet-50 text-violet-600" />
        <SummaryMetric icon={Mail} label="With email" value={formatCount(totals.withEmail)} detail={`${formatCount(totals.missingEmail)} missing an email address`} tone="bg-sky-50 text-sky-600" />
        <SummaryMetric icon={Clock3} label="Pending sends" value={formatCount(totals.queued)} detail="Queued, retrying or sending" tone="bg-amber-50 text-amber-600" />
        <SummaryMetric icon={Send} label="Awaiting confirmation" value={formatCount(totals.awaitingConfirmation)} detail="Handed to Make.com; no final callback" tone="bg-indigo-50 text-indigo-600" />
        <SummaryMetric icon={CheckCircle2} label="Confirmed sent" value={formatCount(totals.sent)} detail="Email jobs confirmed as sent" tone="bg-emerald-50 text-emerald-600" />
        <SummaryMetric icon={XCircle} label="Failed sends" value={formatCount(totals.failed)} detail="Email jobs currently marked failed" tone="bg-red-50 text-red-600" />
        <SummaryMetric icon={Webhook} label="Active webhooks" value={formatCount(totals.activeWebhooks)} detail="Delegate Sales shares the Sales pool" tone="bg-teal-50 text-teal-600" />
      </div>
      <PlaygroundCharts summary={summary} />
      <ChartCard title="What needs attention" subtitle="Review these before your next send.">
        <ul className="mt-4 divide-y divide-zinc-100 text-sm text-zinc-700">
          {totals.campaigns === 0 && <li className="py-3"><Link href="/playground/sales" className="text-blue-700 hover:underline">Upload your first campaign</Link> to start using Playground.</li>}
          {missingWebhooks.length > 0 && <li className="py-3">No active webhook for {missingWebhooks.map(row => row.label).join(", ")}. <Link href="/playground/mail-webhooks" className="text-blue-700 hover:underline">Configure mail webhooks</Link>.</li>}
          {totals.missingEmail > 0 && <li className="py-3">{formatCount(totals.missingEmail)} leads have no email address. Review their contact details in Campaigns.</li>}
          {totals.failed > 0 && <li className="py-3">{formatCount(totals.failed)} email jobs failed. Check delivery errors in the campaign details before retrying.</li>}
          {totals.awaitingConfirmation > 0 && <li className="py-3">{formatCount(totals.awaitingConfirmation)} email jobs await a final Make.com callback. Check their delivery status before sending again.</li>}
          {totals.campaigns > 0 && !missingWebhooks.length && !totals.missingEmail && !totals.failed && !totals.awaitingConfirmation && <li className="py-3">No missing webhook, email address or delivery failure is currently flagged. Review your campaigns to choose the next send.</li>}
        </ul>
      </ChartCard>
      <ChartCard title="By department" subtitle="Open a department to review and manage its campaigns.">
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Playground campaigns and email jobs by department</caption>
            <thead className="border-b border-zinc-200 text-xs text-zinc-500"><tr>{["Department", "Campaigns", "Leads", "Pending", "Sent", "Failed", "Webhooks"].map(label => <th scope="col" key={label} className="whitespace-nowrap px-3 py-3 font-medium first:pl-0">{label}</th>)}</tr></thead>
            <tbody>{summary.departments.map(row => <tr key={row.department} className="border-b border-zinc-100 last:border-0">
              <th scope="row" className="whitespace-nowrap py-4 pr-3 font-medium"><Link href={playgroundDepartmentHref(row.department)} className="text-blue-700 hover:underline" aria-label={`View ${row.label} campaigns`}>{row.label}</Link></th>
              {[row.campaigns, row.leads, row.queued, row.sent, row.failed].map((value, index) => <td key={index} className="px-3 py-4 tabular-nums">{formatCount(value)}</td>)}
              <td className="whitespace-nowrap px-3 py-4"><Link href="/playground/mail-webhooks" className={row.activeWebhooks ? "text-zinc-700 hover:underline" : "text-amber-700 hover:underline"}>{row.activeWebhooks ? `${formatCount(row.activeWebhooks)} active` : "Configure"}</Link></td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-zinc-500">Delivery counts include initial emails and follow-ups. They count email jobs, not unique recipients or inbox placement.</p>
      </ChartCard>
    </>}
  </div>;
}
