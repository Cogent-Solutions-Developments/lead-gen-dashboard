"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { listCampaignEmailRecipients, retryCampaignEmailRecipient, type CampaignEmailRecipient } from "../admin-api";

const statuses: Record<string, string> = {
  queued: "Queued",
  submitting: "Submitting",
  awaiting_callback: "Awaiting Make confirmation",
  sent: "Sent",
  retry: "Retry scheduled",
  failed: "Failed",
  skipped: "Skipped",
  uncertain: "Needs reconciliation",
};

const pageSize = 50;

export default function CampaignEmailPage() {
  const [campaignInput, setCampaignInput] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [offset, setOffset] = useState(0);
  const [version, setVersion] = useState(0);
  const [recipients, setRecipients] = useState<CampaignEmailRecipient[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listCampaignEmailRecipients(campaignId, offset, pageSize, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRecipients(result.recipients);
        setHasMore(result.hasMore);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setRecipients([]);
        setHasMore(false);
        setError(requestError instanceof Error ? requestError.message : "Could not load deliveries.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [campaignId, offset, version]);

  function reload() {
    setLoading(true);
    setError("");
    setVersion((current) => current + 1);
  }

  async function retry(recipient: CampaignEmailRecipient) {
    setRetrying(recipient.id);
    setError("");
    setNotice("");
    try {
      await retryCampaignEmailRecipient(recipient.queueId, recipient.id);
      setNotice("Retry queued for " + recipient.email + ".");
      reload();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not queue the retry.");
    } finally {
      setRetrying("");
    }
  }

  function changePage(nextOffset: number) {
    setLoading(true);
    setError("");
    setOffset(nextOffset);
  }

  return (
    <main className="admin-page">
      <header className="admin-page-header">
        <h1 className="admin-title">Campaign email delivery</h1>
        <p className="admin-description">Review the outcome for each address and retry confirmed failures.</p>
      </header>
      <section className="admin-card mt-5 p-4">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
          event.preventDefault();
          setCampaignId(campaignInput.trim());
          setOffset(0);
          setNotice("");
          reload();
        }}>
          <label className="flex w-full max-w-sm flex-col gap-1 text-sm font-medium">
            Campaign ID
            <input
              value={campaignInput}
              onChange={(event) => setCampaignInput(event.target.value)}
              placeholder="All campaigns"
              pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
              className="h-9 rounded-md border border-zinc-300 bg-white px-3 text-sm"
            />
          </label>
          <Button type="submit" variant="outline" disabled={!!retrying}>Apply filter</Button>
          <Button type="button" variant="outline" onClick={reload} disabled={loading || !!retrying}>Refresh</Button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <div role="status" className="mt-3 text-sm text-zinc-600">{loading ? "Loading deliveries…" : notice}</div>

        {recipients.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm" aria-label="Campaign email recipients">
              <thead className="border-b border-zinc-200 text-zinc-600">
                <tr>{["Lead", "Email", "Outreach", "Status", "Attempts", "Updated", "Action"].map((header) => (
                  <th key={header} scope="col" className="p-2 font-semibold">{header}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recipients.map((recipient) => (
                  <tr key={recipient.id}>
                    <td className="p-2">
                      <p className="font-medium">{recipient.leadName}</p>
                      <button type="button" className="text-xs text-blue-700 underline"
                        onClick={() => {
                          setCampaignInput(recipient.campaignId);
                          setCampaignId(recipient.campaignId);
                          setOffset(0);
                          reload();
                        }}
                        disabled={!!retrying}
                        aria-label={"Filter by campaign " + recipient.campaignId}>
                        {recipient.campaignId.slice(0, 8)}
                      </button>
                    </td>
                    <td className="p-2">{recipient.email}</td>
                    <td className="p-2">{recipient.stage ? "Follow-up " + recipient.stage : "Initial email"}</td>
                    <td className={recipient.status === "failed" ? "p-2 text-red-700" : "p-2"}>
                      {statuses[recipient.status] ?? recipient.status}
                    </td>
                    <td className="p-2 tabular-nums">{recipient.attempts}</td>
                    <td className="p-2 whitespace-nowrap">{new Date(recipient.updatedAt).toLocaleString()}</td>
                    <td className="p-2">
                      {recipient.retryable && (
                        <Button type="button" size="sm" variant="outline" disabled={!!retrying || loading}
                          onClick={() => void retry(recipient)} aria-label={"Retry " + recipient.email}>
                          {retrying === recipient.id ? "Queueing…" : "Retry"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !loading && !error && <p className="mt-4 text-sm text-zinc-600">No recipient deliveries found.</p>}

        {(offset > 0 || hasMore) && (
          <div className="mt-4 flex gap-2">
            <Button type="button" variant="outline" disabled={loading || !!retrying || offset === 0}
              onClick={() => changePage(offset - pageSize)}>Previous</Button>
            <Button type="button" variant="outline" disabled={loading || !!retrying || !hasMore}
              onClick={() => changePage(offset + pageSize)}>Next</Button>
          </div>
        )}
      </section>
    </main>
  );
}
