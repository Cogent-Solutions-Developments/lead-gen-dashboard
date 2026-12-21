"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CampaignPageHeader } from "@/components/campaigns/CampaignListPresentation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeleteInboxTestDialog } from "@/components/playground/DeleteInboxTestDialog";
import { InboxTestLeadSheet } from "@/components/playground/InboxTestLeadSheet";
import {
  createInboxTest, deleteInboxTest, getInboxTest, getInboxTestingOverview, INBOX_TEMPLATE, sendInboxTest,
  type InboxTest, type InboxTestOverview,
} from "@/lib/inboxTesting";

const emptyRecipient = () => ({ id: crypto.randomUUID(), email: "", name: "", designation: "" });
const selectClassName = "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-blue-600";
function message(error: unknown) {
  const raw = error instanceof Error ? error.message : "The request failed. Please try again.";
  try { const data = JSON.parse(raw); return typeof data.detail === "string" ? data.detail : raw; } catch { return raw; }
}

export function InboxTesting() {
  const [overview, setOverview] = useState<InboxTestOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; subject: string } | null>(null);
  const [loadingTest, setLoadingTest] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [webhookId, setWebhookId] = useState("");
  const [subject, setSubject] = useState<string>(INBOX_TEMPLATE.subject);
  const [body, setBody] = useState<string>(INBOX_TEMPLATE.body);
  const [recipients, setRecipients] = useState(() => [emptyRecipient()]);
  const [test, setTest] = useState<InboxTest | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sendErrors, setSendErrors] = useState<Record<string, string>>({});
  const detailRequest = useRef<AbortController | null>(null);
  const deleteInFlight = useRef(false);
  const createRequest = useRef<{ fingerprint: string; key: string } | null>(null);

  const loadOverview = useCallback(async (signal?: AbortSignal, offset = 0) => {
    setRefreshing(true);
    try {
      const data = await getInboxTestingOverview(signal, offset);
      if (signal?.aborted) return;
      setOverview(current => offset && current ? { ...data, tests: [...current.tests, ...data.tests] } : data);
      setOverviewError("");
    } catch (error) { if (!signal?.aborted) setOverviewError(message(error)); }
    finally { if (!signal?.aborted) setRefreshing(false); }
  }, []);
  const refreshTest = useCallback(async (id: string, open = false) => {
    detailRequest.current?.abort();
    const request = new AbortController();
    detailRequest.current = request;
    if (open) setLoadingTest(true);
    try {
      const data = await getInboxTest(id, request.signal);
      if (request.signal.aborted) return;
      setTest(data);
      setDetailError("");
      if (open) {
        setShowForm(false);
        setSelected(new Set());
        setSendErrors({});
      }
    } catch (error) { if (!request.signal.aborted) setDetailError(message(error)); }
    finally { if (detailRequest.current === request) detailRequest.current = null; if (!request.signal.aborted) setLoadingTest(false); }
  }, []);
  useEffect(() => {
    const request = new AbortController();
    void loadOverview(request.signal);
    return () => { request.abort(); detailRequest.current?.abort(); };
  }, [loadOverview]);
  const testId = test?.id;
  const pending = test?.recipients.some(row => ["queued", "retry", "locked", "sending", "delivered_to_make"].includes(row.status)) ?? false;
  useEffect(() => {
    if (!testId || !pending || sending || saving || deleting || loadingTest || showForm) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !detailRequest.current) void refreshTest(testId);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [testId, pending, sending, saving, deleting, loadingTest, showForm, refreshTest]);

  const updateRecipient = (id: string, field: "email" | "name" | "designation", value: string) => {
    setRecipients(rows => rows.map(row => row.id === id ? { ...row, [field]: value } : row));
  };
  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const payload = { webhookId, subject: subject.trim(), body: body.trim(), recipients: recipients.map(({ email, name, designation }) => {
      const [primary, ...additionalEmails] = email.split(",").map(address => address.trim());
      return { email: primary, name: name.trim(), designation: designation.trim(), additionalEmails };
    }) };
    const fingerprint = JSON.stringify(payload);
    if (createRequest.current?.fingerprint !== fingerprint) createRequest.current = { fingerprint, key: crypto.randomUUID() };
    setSaving(true);
    try {
      const data = await createInboxTest(payload, createRequest.current.key);
      detailRequest.current?.abort();
      setTest(data);
      setSelected(new Set());
      setSendErrors({});
      setDetailError("");
      setShowForm(false);
      createRequest.current = null;
      toast.success("Inbox test created");
      await loadOverview();
    } catch (error) { toast.error("Could not create inbox test", { description: message(error) }); }
    finally { setSaving(false); }
  };
  const handleSend = async (ids: string[]) => {
    if (!test || sending || !ids.length) return;
    setSending(true);
    detailRequest.current?.abort();
    try {
      const result = await sendInboxTest(test.id, ids);
      setTest(result.test);
      setSelected(new Set());
      setSendErrors(Object.fromEntries(result.results.filter(row => !row.queued).map(row => [row.id, row.message || "Could not queue this email"])));
      const count = result.results.filter(row => row.queued).length;
      if (count) toast.success(`${count} test ${count === 1 ? "email" : "emails"} queued`);
      if (count < result.results.length) toast.error("Some emails were not queued. Check the recipient rows.");
    } catch (error) { toast.error("Could not send test emails", { description: message(error) }); }
    finally { setSending(false); }
  };
  const handleDelete = async () => {
    if (!deleteTarget || deleteInFlight.current) return;
    deleteInFlight.current = true;
    const target = deleteTarget;
    setDeleting(true);
    detailRequest.current?.abort();
    try {
      await deleteInboxTest(target.id);
      if (test?.id === target.id) {
        setTest(null);
        setSelected(new Set());
        setSendErrors({});
        setDetailError("");
        setShowForm(true);
        setWebhookId("");
        setSubject(INBOX_TEMPLATE.subject);
        setBody(INBOX_TEMPLATE.body);
        setRecipients([emptyRecipient()]);
        createRequest.current = null;
      }
      setOverview(current => current ? { ...current, tests: current.tests.filter(row => row.id !== target.id), total: Math.max(0, current.total - 1) } : current);
      setDeleteTarget(null);
      toast.success("Inbox test deleted");
      await loadOverview();
    } catch (error) { toast.error("Could not delete inbox test", { description: message(error) }); }
    finally { deleteInFlight.current = false; setDeleting(false); }
  };
  const activeWebhook = Boolean(test?.webhook?.isActive && !test.webhook.deletedAt);
  const busy = saving || sending || deleting || loadingTest;

  return <div className="space-y-6">
    <CampaignPageHeader title="Inbox Testing" description="Test your email sending flow with a template and selected webhook.">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || refreshing} onClick={() => { void loadOverview(); if (test) void refreshTest(test.id); }}><RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />Refresh</Button>
        {!showForm && <Button className="btn-sidebar-noise" onClick={() => { setShowForm(true); createRequest.current = null; }} disabled={busy}><Plus className="h-4 w-4" />New test</Button>}
      </div>
    </CampaignPageHeader>
    {overviewError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{overviewError}</p>}
    {!overview && !overviewError && <p role="status" className="text-sm text-zinc-500">Loading webhooks and inbox tests…</p>}
    {overview && showForm && <form onSubmit={handleCreate} className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
      <fieldset disabled={saving} className="min-w-0 space-y-5">
        <div className="grid gap-4">
          <label className="space-y-2 text-sm font-medium text-zinc-700">Webhook<select aria-label="Webhook" className={selectClassName} value={webhookId} onChange={event => setWebhookId(event.target.value)} required>
            <option value="">Select a webhook</option>
            {(["playground", "normal"] as const).map(flow => <optgroup key={flow} label={flow === "playground" ? "Playground / warm-up" : "Normal campaigns"}>
              {overview.webhooks.filter(row => row.campaignPurpose === flow).map(row => <option key={row.id} value={row.id}>{row.name}{row.campaignPurpose === "normal" ? ` · ${row.departmentLabel}` : ""}{row.isActive ? "" : " (inactive)"}</option>)}
            </optgroup>)}
          </select></label>
        </div>
        {overview.webhooks.find(row => row.id === webhookId) && <p className="break-all text-xs text-zinc-500">{overview.webhooks.find(row => row.id === webhookId)?.webhookUrlMasked}</p>}
        {!overview.webhooks.length && <p className="text-sm text-zinc-500">Add a mail webhook before creating an inbox test.</p>}
        <label className="block space-y-2 text-sm font-medium text-zinc-700">Subject<Input value={subject} onChange={event => setSubject(event.target.value)} required /></label>
        <label className="block space-y-2 text-sm font-medium text-zinc-700">Email template<textarea className="min-h-40 w-full resize-y rounded-lg border border-zinc-300 p-3 text-sm font-normal leading-6 text-zinc-900 focus-visible:outline-2 focus-visible:outline-blue-600" value={body} onChange={event => setBody(event.target.value)} required /></label>
        <p className="text-xs leading-5 text-zinc-500">Fields: {"{{first_name}}, {{full_name}}, {{email}}, {{designation}}, {{company}}"}. The {"{{email}}"} field uses the first address for the lead. Missing names, designations and company details use test data.</p>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-zinc-900">Test recipients</h2><Button type="button" variant="outline" onClick={() => setRecipients(rows => [...rows, emptyRecipient()])}><Plus className="h-4 w-4" />Add lead</Button></div>
        <div className="relative overflow-x-auto"><table className="w-full min-w-[38rem] text-left text-sm"><caption className="sr-only">Leads and their inbox test addresses</caption>
          <thead className="text-xs text-zinc-500"><tr><th scope="col" className="pb-2 pr-3">Emails (comma-separated)</th><th scope="col" className="pb-2 pr-3">Name (optional)</th><th scope="col" className="pb-2 pr-3">Designation (optional)</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>{recipients.map((row, index) => <tr key={row.id}>
            <td className="py-1 pr-3"><Input aria-label={`Test emails for lead ${index + 1}`} type="email" multiple value={row.email} onChange={event => updateRecipient(row.id, "email", event.target.value)} required /></td>
            <td className="py-1 pr-3"><Input aria-label={`Test name ${index + 1}`} value={row.name} onChange={event => updateRecipient(row.id, "name", event.target.value)} maxLength={255} /></td>
            <td className="py-1 pr-3"><Input aria-label={`Test designation ${index + 1}`} value={row.designation} onChange={event => updateRecipient(row.id, "designation", event.target.value)} maxLength={255} /></td>
            <td><Button type="button" variant="ghost" aria-label={`Remove test recipient ${index + 1}`} disabled={recipients.length === 1} onClick={() => setRecipients(rows => rows.filter(item => item.id !== row.id))}><Trash2 className="h-4 w-4" /></Button></td>
          </tr>)}</tbody>
        </table></div>
        <div className="flex flex-wrap items-center justify-end gap-3"><span className="text-xs text-zinc-500">Create the test, review it, then choose which emails to send.</span><Button type="submit" disabled={saving || !webhookId}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Create test</Button></div>
      </fieldset>
    </form>}
    {detailError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{detailError}</p>}
    {loadingTest && <p role="status" className="text-sm text-zinc-500">Opening inbox test…</p>}
    {test && !showForm && <section aria-label="Test results">
      <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="min-w-0 break-words text-lg font-semibold text-zinc-900">{test.subject}</h2><Button variant="outline" disabled={busy} onClick={() => setDeleteTarget({ id: test.id, subject: test.subject })} className="h-9 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" />Delete test</Button></div>
        <p className="mt-1 text-sm text-zinc-500">{test.webhook?.name || "Removed webhook"} · {test.webhook?.campaignPurpose === "playground" ? "Playground" : `Normal · ${test.webhook?.departmentLabel}`}</p>
        <p className="mt-1 text-xs text-zinc-400">{new Date(test.createdAt).toLocaleString()}</p>
        {!activeWebhook && <p role="status" className="mt-3 text-sm text-amber-700">The selected webhook is inactive or deleted. Activate it in its mail webhook list before sending.</p>}
        <p className="mt-3 text-xs leading-5 text-zinc-500">Sent confirms the delivery callback. Check the recipient inbox for placement. Queued emails follow the existing campaign sending schedule.</p>
      </div>
      <InboxTestLeadSheet key={test.id} testId={test.id} recipients={test.recipients} selected={selected} onSelectionChange={setSelected} onSend={ids => void handleSend(ids)} busy={busy} activeWebhook={activeWebhook} sendErrors={sendErrors} />
    </section>}
    {overview && <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-zinc-900">Test history</h2>
      {!overview.tests.length ? <p className="mt-3 text-sm text-zinc-500">Your saved inbox tests will appear here.</p> : <ul className="mt-3 divide-y divide-zinc-100">{overview.tests.map(row => <li key={row.id} className="flex items-center gap-2"><button type="button" disabled={busy} onClick={() => void refreshTest(row.id, true)} className={`flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-3 text-left text-sm transition-colors hover:bg-blue-50 ${test?.id === row.id && !showForm ? "bg-blue-50" : ""}`}><span><span className="block font-medium text-zinc-800">{row.subject}</span><span className="mt-1 block text-xs text-zinc-500">{row.webhookName}</span></span><span className="text-xs text-zinc-400">{new Date(row.createdAt).toLocaleString()}</span></button><Button variant="ghost" size="icon" disabled={busy} onClick={() => setDeleteTarget({ id: row.id, subject: row.subject })} aria-label={`Delete test ${row.subject}`} title="Delete test" className="mr-2 h-8 w-8 shrink-0 border border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button></li>)}</ul>}
      {overview.tests.length < overview.total && <Button variant="outline" className="mt-4" disabled={refreshing} onClick={() => void loadOverview(undefined, overview.tests.length)}>Load more</Button>}
    </section>}
    {deleteTarget && <DeleteInboxTestDialog key={deleteTarget.id} subject={deleteTarget.subject} busy={deleting} onClose={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={() => void handleDelete()} />}
  </div>;
}
