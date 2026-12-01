"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient";
import { toast } from "sonner";

export function PlaygroundCampaignControls() {
  const { id } = useParams<{ id: string }>();
  const [paused, setPaused] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<{ paused: boolean }>(`/api/admin/playground/campaigns/${id}/sending-state`, { signal: controller.signal }).then(result => setPaused(result.data.paused)).catch(error => { if (!controller.signal.aborted) toast.error("Could not load Playground sending state", { description: String(error.message) }); });
    return () => controller.abort();
  }, [id]);
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm">
    <span><strong>Playground</strong> · Isolated email warm-up campaign. {paused ? "Campaign sending is paused." : "Sender policy limits apply."}</span>
    <div className="flex items-center gap-4"><Link href="/settings?section=playground" className="text-blue-700 underline">Sending settings</Link>
    <button type="button" disabled={busy || paused === null} className="rounded border bg-white px-3 py-2 disabled:opacity-50" onClick={async () => {
      if (busy || paused === null) return; setBusy(true);
      try { const response = await apiClient.post<{ paused: boolean }>(`/api/admin/playground/campaigns/${id}/sending-state`, { paused: !paused }); setPaused(response.data.paused); }
      catch (error) { toast.error("Could not change sending state", { description: error instanceof Error ? error.message : "Try again" }); }
      finally { setBusy(false); }
    }}>{paused ? "Resume sending" : "Pause sending"}</button></div>
  </div>;
}
