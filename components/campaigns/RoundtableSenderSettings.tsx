"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getRoundtableEmailSenders, saveRoundtableEmailSenders, type RoundtableEmailSenders } from "@/lib/api";

function errorMessage(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  const { status, data } = error as Error & { status?: number; data?: { detail?: unknown } };
  if (status === 404 && data?.detail === "Not Found") {
    return "The running API is missing Roundtable sender settings. Update the backend and retry.";
  }
  if (status === 401) return "Your session expired. Sign in again and retry.";
  if (status === undefined && error.message === "Network Error") return "Could not reach the API. Check that the backend is running.";
  return status !== undefined && status < 500 && typeof data?.detail === "string" ? data.detail : fallback;
}

export function RoundtableSenderSettings({ campaignId, onAvailabilityChange }: {
  campaignId: string;
  onAvailabilityChange: (available: boolean) => void;
}) {
  const [config, setConfig] = useState<RoundtableEmailSenders | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void getRoundtableEmailSenders(campaignId, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setConfig(data);
      setSelected(data.allowedSenderEmails);
      onAvailabilityChange(data.allowedSenderEmails.some((email) => data.availableSenderEmails.includes(email)));
    }).catch((error) => {
      if (!controller.signal.aborted) setError(errorMessage(error, "Could not load sender emails."));
    });
    return () => controller.abort();
  }, [campaignId, loadAttempt, onAvailabilityChange]);

  const save = async () => {
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const data = await saveRoundtableEmailSenders(campaignId, selected);
      setConfig(data);
      setSelected(data.allowedSenderEmails);
      onAvailabilityChange(data.allowedSenderEmails.some((email) => data.availableSenderEmails.includes(email)));
      setStatus("Sender emails saved.");
    } catch (error) {
      setError(errorMessage(error, "Could not save sender emails."));
    } finally {
      setSaving(false);
    }
  };

  const available = new Set(config?.availableSenderEmails);
  const options = [...new Set([...available, ...(config?.allowedSenderEmails ?? [])])].sort();
  const hasUnavailableSelection = selected.some((email) => !available.has(email));
  const dirty = !!config && (selected.length !== config.allowedSenderEmails.length
    || selected.some((email) => !config.allowedSenderEmails.includes(email)));

  return (
    <Card className="mt-3 border-slate-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
      <h2 className="text-base font-semibold text-slate-950 dark:text-zinc-50">Allowed sender emails</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">Choose which Sales and Playground addresses can send email for this campaign.</p>
      {config ? (
        <>
          {available.size === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-zinc-400">
              Set a sender email on an active webhook in <Link href="/settings" className="underline">Sales settings</Link> or <Link href="/playground/mail-webhooks" className="underline">Playground</Link>.
            </p>
          ) : null}
          {options.length > 0 ? (
            <fieldset className="mt-3 grid gap-2 md:grid-cols-2" disabled={saving}>
              <legend className="sr-only">Sender email addresses</legend>
              {options.map((email) => (
                <label key={email} className="flex min-w-0 items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-zinc-700">
                  <input
                    type="checkbox"
                    checked={selected.includes(email)}
                    disabled={!available.has(email) && !selected.includes(email)}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setStatus("");
                      setSelected((current) => checked ? [...current, email] : current.filter((value) => value !== email));
                    }}
                  />
                  <span className="break-all">{email}</span>
                  {!available.has(email) ? <span className="text-xs text-slate-500">Unavailable</span> : null}
                </label>
              ))}
            </fieldset>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void save()} disabled={!dirty || saving || hasUnavailableSelection}>
              {saving ? "Saving…" : "Save sender emails"}
            </Button>
            {hasUnavailableSelection ? <span className="text-sm text-amber-700 dark:text-amber-400">Remove unavailable senders before saving.</span> : null}
            {selected.length === 0 ? <span className="text-sm text-slate-600 dark:text-zinc-400">An empty list blocks campaign email.</span> : null}
          </div>
        </>
      ) : error ? (
        <Button type="button" className="mt-3" variant="outline" onClick={() => { setError(""); setLoadAttempt((attempt) => attempt + 1); }}>Retry</Button>
      ) : (
        <p className="mt-3 text-sm text-slate-600" role="status">Loading sender emails…</p>
      )}
      {error ? <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">{error}</p> : null}
      {status ? <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">{status}</p> : null}
    </Card>
  );
}
