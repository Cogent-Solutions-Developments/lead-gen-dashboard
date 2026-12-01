"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Policy = { enabled: boolean; dailyCap: number; intervalSeconds: number; maxCampaignLeads: number; timezone: string; startHour: number; endHour: number; weekdays: number[] };
type Configuration = { revision: number; values: Policy };
const endpoint = "/api/admin/playground/settings/sending-policy";

export function PlaygroundSendingPolicy() {
  const [configuration, setConfiguration] = useState<Configuration | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<Configuration>(endpoint, { signal: controller.signal }).then(response => setConfiguration(response.data)).catch(err => { if (!controller.signal.aborted) setError(String(err.message)); });
    return () => controller.abort();
  }, []);
  if (!configuration) return <div role="status" className="rounded-xl border bg-white p-6">{error || "Loading Playground sending policy…"}</div>;
  const values = configuration.values;
  function update<K extends keyof Policy>(key: K, value: Policy[K]) {
    setConfiguration(current => current ? { ...current, values: { ...current.values, [key]: value } } : current);
  }
  return <form className="space-y-4 rounded-xl border border-blue-200 bg-blue-50 p-6" onSubmit={async event => {
    event.preventDefault(); if (busy) return; setBusy(true); setError("");
    try { const result = await apiClient.put<Configuration>(endpoint, configuration); setConfiguration(result.data); toast.success("Playground sending policy saved"); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save sending policy"); }
    finally { setBusy(false); }
  }}>
    <div><h2 className="text-lg font-semibold">Playground sending policy</h2><p className="text-sm text-slate-600">Limits apply per sender mailbox across all Playground campaigns. The daily cap uses a rolling 24-hour window.</p></div>
    <fieldset disabled={busy} className="space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" checked={values.enabled} onChange={event => update("enabled", event.target.checked)} /> Enable Playground sending</label>
      <div className="grid gap-4 sm:grid-cols-3">
        {([ ["dailyCap", "Emails per 24 hours", 1, 500], ["intervalSeconds", "Minimum interval (seconds)", 60, 86400], ["maxCampaignLeads", "Maximum leads per upload", 1, 1000], ["startHour", "Start hour (0–23)", 0, 23], ["endHour", "End hour (1–24)", 1, 24] ] as const).map(([key, label, min, max]) => <label key={key} className="text-sm">{label}<Input type="number" min={min} max={max} required value={values[key]} onChange={event => update(key, Number(event.target.value))} /></label>)}
        <label className="text-sm">Timezone<Input required value={values.timezone} onChange={event => update("timezone", event.target.value)} placeholder="Asia/Colombo" /></label>
      </div>
      <div className="flex flex-wrap gap-4" role="group" aria-label="Sending days">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, day) => <label key={day} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={values.weekdays.includes(day)} onChange={event => update("weekdays", event.target.checked ? [...values.weekdays, day].sort() : values.weekdays.filter(value => value !== day))} />{label}</label>)}</div>
      <Button type="submit" disabled={busy || values.weekdays.length === 0}>{busy ? "Saving…" : "Save sending policy"}</Button>
    </fieldset>
    {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
  </form>;
}
