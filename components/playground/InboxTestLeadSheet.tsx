"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ban, CheckCircle, ChevronLeft, ChevronRight, Clock, Copy, Download, Eye, Filter, Loader2, Mail, Search, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LeadSheetPanel, LeadSheetFilterButtons, leadSheetToolbarClassName } from "@/components/leads/LeadSheetPresentation";
import { CampaignLeadContactDialog, CampaignLeadContactSummary, CampaignLeadSentSummary } from "@/components/leads/CampaignLeadContactDetails";
import { emailTrackingRows } from "@/lib/campaignEmailTracking";
import { canSendInboxRecipient, inboxRecipientEmails, INBOX_STATUS_LABELS, type InboxTestRecipient } from "@/lib/inboxTesting";

type LeadFilter = "new" | "sent" | "failed";
const PAGE_SIZES = [15, 25, 50, 100];
const actionClassName = "h-8 rounded-md border border-zinc-300/80 bg-white/82 px-2.5 text-[11px] font-semibold text-zinc-700 shadow-none hover:border-zinc-300 hover:bg-white hover:text-zinc-900";
const thClassName = "px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-zinc-400";

function EmailReview({ recipient, onClose }: { recipient: InboxTestRecipient; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="inbox-review-title" className="m-auto h-[calc(100dvh-1.5rem)] max-h-[52rem] w-[min(95vw,64rem)] overflow-hidden rounded-2xl border border-zinc-300 bg-white p-0 shadow-[0_22px_36px_-26px_rgba(2,10,27,0.62)] backdrop:bg-black/40 sm:h-[88vh]">
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-zinc-100 bg-white px-6 py-5">
        <div><h2 id="inbox-review-title" className="text-xl font-semibold tracking-tight text-zinc-900">Review Content</h2><p className="mt-1 text-xs text-zinc-500">{recipient.name} - {recipient.designation}</p></div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close email review" className="h-8 w-8 rounded-md border border-zinc-300 bg-white text-zinc-400 hover:text-zinc-900"><X className="h-5 w-5" /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-white p-4 sm:p-5">
        <div className="flex min-h-full flex-col rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><div className="rounded-md border border-zinc-300 bg-white p-1.5"><Mail className="h-4 w-4 text-zinc-900" /></div><span className="text-sm font-semibold text-zinc-900">Cold Email</span></div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Email subject</p><p className="mt-2 break-words rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900">{recipient.subject}</p>
          <p className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Email body</p><div className="min-h-60 flex-1 whitespace-pre-wrap break-words rounded-lg border border-zinc-200 p-3 text-sm leading-6 text-zinc-700">{recipient.body}</div>
        </div>
      </div>
      <div className="flex justify-end border-t border-zinc-100 px-6 py-4"><Button variant="outline" onClick={onClose} className="analytics-frost-btn h-9 min-w-24 px-3">Close</Button></div>
    </div>
  </dialog>;
}

function inboxEmailTracking(recipient: InboxTestRecipient) {
  return emailTrackingRows(inboxRecipientEmails(recipient), recipient.emailRecipientDeliveries ?? [], recipient.email, recipient.status);
}

function DeliveryBadge({ recipient }: { recipient: InboxTestRecipient }) {
  const state = recipient.status === "sent" && recipient.emailRecipientDeliveries?.some(row => ["failed", "skipped"].includes(row.status))
    ? "partial" : recipient.status;
  const Icon = state === "sent" || state === "ready" ? CheckCircle : state === "failed" ? XCircle : state === "cancelled" ? Ban : state === "sending" || state === "locked" ? Loader2 : Clock;
  const tone = state === "sent" || state === "ready"
    ? "bg-sidebar-primary/10 text-emerald-900 border-sidebar-primary/20 dark:border-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300"
    : state === "failed" ? "border-rose-200 bg-rose-50 text-rose-700"
    : "bg-zinc-100 text-zinc-500 border-zinc-300 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
  return <Badge className={`w-fit gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold normal-case tracking-normal shadow-sm ${tone}`}><Icon className={`h-3.5 w-3.5 shrink-0 ${state === "sending" || state === "locked" ? "animate-spin" : ""}`} />{INBOX_STATUS_LABELS[state] || state}</Badge>;
}

export function InboxTestLeadSheet({ recipients, selected, onSelectionChange, onSend, busy, activeWebhook, sendErrors, testId }: {
  recipients: InboxTestRecipient[];
  selected: Set<string>;
  onSelectionChange: (ids: Set<string>) => void;
  onSend: (ids: string[]) => void;
  busy: boolean;
  activeWebhook: boolean;
  sendErrors: Record<string, string>;
  testId: string;
}) {
  const [leadFilter, setLeadFilter] = useState<LeadFilter>("new");
  const [search, setSearch] = useState("");
  const [bulkSelect, setBulkSelect] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [jobTitle, setJobTitle] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [contactId, setContactId] = useState<string | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const reviewedRecipient = recipients.find(row => row.id === reviewId);
  const contactRecipient = recipients.find(row => row.id === contactId);
  useEffect(() => {
    if (!filterOpen) return;
    const outside = (event: MouseEvent) => { if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setFilterOpen(false); filterButton.current?.focus(); } };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [filterOpen]);
  const tabs = [
    { key: "new" as const, label: "New", count: recipients.filter(row => row.status !== "sent" && row.status !== "failed").length },
    { key: "sent" as const, label: "Sent", count: recipients.filter(row => row.status === "sent").length },
    { key: "failed" as const, label: "Failed", count: recipients.filter(row => row.status === "failed").length },
  ];
  const filtered = useMemo(() => recipients.filter(row => {
    const inTab = leadFilter === "new" ? row.status !== "sent" && row.status !== "failed" : row.status === leadFilter;
    return inTab && (!deliveryStatus || row.status === deliveryStatus)
      && row.designation.toLowerCase().includes(jobTitle.trim().toLowerCase())
      && `${row.name} ${inboxRecipientEmails(row).join(" ")} ${row.designation} Inbox Testing Company`.toLowerCase().includes(search.trim().toLowerCase());
  }), [recipients, leadFilter, deliveryStatus, jobTitle, search]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectable = visible.filter(canSendInboxRecipient);
  const selectedIds = bulkSelect ? recipients.filter(row => selected.has(row.id) && canSendInboxRecipient(row)).map(row => row.id) : [];
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => Math.min(Math.max(1, currentPage - 2), Math.max(1, totalPages - 4)) + index);
  const hasFilters = Boolean(jobTitle || deliveryStatus);
  const setPageSelection = (checked: boolean) => {
    const next = new Set(selected);
    for (const row of selectable) { if (checked) next.add(row.id); else next.delete(row.id); }
    onSelectionChange(next);
  };
  const exportCsv = () => {
    const cell = (value: string) => `"${(/^[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
    const data = [["Name", "Designation", "Email", "Subject", "Status"], ...filtered.map(row => [row.name, row.designation, inboxRecipientEmails(row).join(", "), row.subject, INBOX_STATUS_LABELS[row.status] || row.status])];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + data.map(row => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `inbox-test-${testId}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  const copyText = async (text: string, message: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(message); }
    catch { toast.error("Could not copy details"); }
  };
  const copyLead = (recipient: InboxTestRecipient) =>
    copyText([recipient.name, recipient.designation, ...inboxRecipientEmails(recipient)].join("\n"), "Lead details copied");

  return <LeadSheetPanel>
    <div className="relative z-[6] flex flex-col gap-2 px-6 pt-0.5 xl:flex-row xl:items-center xl:justify-between">
      <div className={leadSheetToolbarClassName}>
        <LeadSheetFilterButtons items={tabs} value={leadFilter} onChange={next => { setLeadFilter(next); setPage(1); }} />
        <span className="mx-1.5 h-4 w-px bg-zinc-300/80" aria-hidden="true" />
        <button type="button" aria-pressed={bulkSelect} onClick={() => { setBulkSelect(value => !value); onSelectionChange(new Set()); }} disabled={busy} className={`px-2 py-1 text-[11px] font-semibold transition-colors ${bulkSelect ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800"}`}>Select</button>
        <button type="button" onClick={() => onSend(selectedIds)} disabled={busy || !activeWebhook || !selectedIds.length} title={selectedIds.length ? `Send email for ${selectedIds.length} selected leads` : "Select leads with unsent email"} className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-sidebar-primary transition-colors hover:text-sidebar-primary/85 disabled:cursor-not-allowed disabled:text-zinc-300">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}Email Selected</button>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 xl:ml-auto xl:w-auto xl:flex-nowrap">
        <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" /><Input aria-label="Search test leads" placeholder={`Search ${leadFilter} leads`} value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} className="h-8 border-zinc-300/85 bg-white/88 pl-8 text-xs text-zinc-700 placeholder:text-zinc-400" /></div>
        <div className="flex items-center gap-1.5">
          <div ref={filterRef} className="relative">
            <Button ref={filterButton} type="button" onClick={() => setFilterOpen(value => !value)} aria-expanded={filterOpen} className={actionClassName}><Filter className="mr-1.5 h-3.5 w-3.5" />Filter{hasFilters && <span className="ml-1 rounded-full bg-zinc-900/12 px-1.5 py-0.5 text-[10px]">On</span>}</Button>
            {filterOpen && <div role="group" aria-label="Lead filters" className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-zinc-300/85 bg-white/96 p-3 shadow-[0_16px_24px_-14px_rgba(2,10,27,0.24)] backdrop-blur-[8px]">
              <label htmlFor="inbox-title-filter" className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Job Title</label><Input id="inbox-title-filter" value={jobTitle} onChange={event => { setJobTitle(event.target.value); setPage(1); }} className="mb-3 mt-1 h-8 text-xs" />
              <label htmlFor="inbox-status-filter" className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Email status</label><select id="inbox-status-filter" value={deliveryStatus} onChange={event => { setDeliveryStatus(event.target.value); setPage(1); }} className="mt-1 h-8 w-full rounded-md border border-zinc-300 bg-white px-2 text-xs"><option value="">All statuses</option>{Object.entries(INBOX_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              <div className="mt-3 flex justify-between"><button type="button" onClick={() => { setJobTitle(""); setDeliveryStatus(""); setPage(1); }} className="text-xs text-zinc-500 hover:text-zinc-900">Clear filters</button><button type="button" onClick={() => setFilterOpen(false)} className="text-xs font-semibold text-zinc-900">Done</button></div>
            </div>}
          </div>
          <Button type="button" onClick={exportCsv} disabled={!filtered.length} className={actionClassName}><Download className="mr-1.5 h-3.5 w-3.5" />CSV</Button>
        </div>
      </div>
    </div>
    <div className="relative z-[2] overflow-x-auto px-4 pb-2 pt-3">
      <table className="min-w-[1000px] w-full"><caption className="sr-only">Inbox test recipients and email delivery status</caption>
        <thead className="border-b border-zinc-100/85 bg-white/70 dark:border-zinc-700 dark:bg-zinc-800"><tr>
          {bulkSelect && <th scope="col" className="w-10 px-3 py-3 text-center"><input type="checkbox" aria-label="Select all on current page" checked={selectable.length > 0 && selectable.every(row => selected.has(row.id))} onChange={event => setPageSelection(event.target.checked)} disabled={busy || !selectable.length} className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" /></th>}
          <th scope="col" className={`w-16 ${thClassName}`}>No.</th><th scope="col" className={thClassName}>Profile</th><th scope="col" className={thClassName}>Contact Info</th><th scope="col" className={thClassName}>Content</th><th scope="col" className={thClassName}>Status</th><th scope="col" className="px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-zinc-400">Sent</th><th scope="col" className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-zinc-400">Quick Actions</th>
        </tr></thead>
        <tbody className="divide-y divide-zinc-100/70 dark:divide-zinc-700">
          {!visible.length && <tr><td colSpan={bulkSelect ? 8 : 7} className="px-6 py-10 text-center text-sm text-zinc-500">No {leadFilter} leads found.</td></tr>}
          {visible.map((row, index) => <tr key={row.id} className="group transition-colors hover:bg-white/46 [&>td]:align-middle">
            {bulkSelect && <td className="px-3 py-3.5 text-center align-top"><input type="checkbox" aria-label={`Select ${row.email}`} checked={selected.has(row.id)} disabled={busy || !canSendInboxRecipient(row)} onChange={event => { const next = new Set(selected); if (event.target.checked) next.add(row.id); else next.delete(row.id); onSelectionChange(next); }} className="mt-0.5 h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" /></td>}
            <td className="px-4 py-3.5 align-top"><span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-zinc-200 bg-white/80 px-2 text-xs font-semibold text-zinc-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">{(currentPage - 1) * pageSize + index + 1}</span></td>
            <td className="px-4 py-3.5"><div className="flex flex-col"><span className="font-semibold text-zinc-900">{row.name}</span><span className="text-xs text-zinc-500">{row.designation}</span><span className="mt-0.5 text-xs text-zinc-400">Inbox Testing Company</span></div></td>
            <td className="px-4 py-3.5"><CampaignLeadContactSummary emails={inboxRecipientEmails(row)} phones={[]} onOpen={() => setContactId(row.id)} /></td>
            <td className="px-4 py-3.5 align-top"><div className="inline-flex overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-[0_6px_14px_-12px_rgba(2,10,27,0.45)] dark:border-zinc-600 dark:bg-zinc-800"><Button variant="outline" size="sm" className="h-7 rounded-none border-0 px-2.5 text-[11px] font-semibold text-zinc-600 shadow-none" onClick={() => setReviewId(row.id)} title="Review email content"><Eye className="mr-1.5 h-3 w-3" />Review</Button></div></td>
            <td className="max-w-xs px-4 py-3.5 align-top"><div className="grid grid-rows-[1fr_auto_1fr] gap-y-0.5"><div className="row-start-2"><DeliveryBadge recipient={row} /></div><div className="row-start-3"><span className="pl-1 text-[10px] leading-4 text-zinc-500">{row.dueAt && ["queued", "retry"].includes(row.status) ? `Next attempt: ${new Date(row.dueAt).toLocaleString()}` : row.status === "ready" ? "Review: approved" : row.status === "delivered_to_make" ? "Waiting for callback" : ""}</span>{(sendErrors[row.id] || row.error) && <p role="alert" className="text-[10px] leading-4 text-red-700">{sendErrors[row.id] || row.error}</p>}</div></div></td>
            <td className="px-4 py-3.5"><div className="flex justify-center"><CampaignLeadSentSummary emailRows={inboxEmailTracking(row)} onOpen={() => setContactId(row.id)} /></div></td>
            <td className="px-4 py-3.5 text-right"><div className="flex min-w-[140px] justify-end gap-2"><Button variant="ghost" size="icon" className="h-8 w-8 rounded-md border border-zinc-300/80 bg-white/82 text-zinc-500 hover:bg-white hover:text-zinc-900" onClick={() => void copyLead(row)} aria-label={`Copy details for ${row.email}`} title="Copy lead details"><Copy className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 rounded-md border border-zinc-300/80 bg-white/82 text-zinc-500 hover:bg-white hover:text-zinc-900 disabled:opacity-45" onClick={() => onSend([row.id])} disabled={busy || !activeWebhook || !canSendInboxRecipient(row)} aria-label={`Send test to ${row.email}`} title={row.status === "failed" || row.emailRecipientDeliveries?.some(item => item.retryable) ? "Retry email" : "Send email"}><Mail className="h-3.5 w-3.5" /></Button></div></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <div className="relative z-[2] flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100/85 bg-white/38 px-6 py-3">
      <span className="text-xs text-zinc-500">Showing {filtered.length ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} {leadFilter} leads</span>
      <div className="flex flex-wrap items-center justify-end gap-2"><label className="inline-flex items-center gap-2 rounded-md border border-zinc-300/80 bg-white/82 px-2.5 py-1.5 text-[11px] font-medium text-zinc-600"><span>Rows per page</span><Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}><SelectTrigger size="sm" aria-label="Rows per page" className="h-7 min-w-[4.25rem] border-zinc-300/80 bg-white/95 px-2 text-[11px] font-semibold text-zinc-800 shadow-none"><SelectValue /></SelectTrigger><SelectContent align="end" className="border-zinc-300 bg-white/96 backdrop-blur-[10px]">{PAGE_SIZES.map(size => <SelectItem key={size} value={String(size)} className="text-xs">{size}</SelectItem>)}</SelectContent></Select></label><span className="text-[11px] text-zinc-500">Page {currentPage} / {totalPages}</span><Button variant="ghost" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={currentPage === 1} aria-label="Previous lead page" className="h-8 rounded-md border border-zinc-300/80 bg-white/82 px-2 text-zinc-600 disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" /></Button>{pageNumbers.map(number => <button key={number} type="button" aria-label={`Lead page ${number}`} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)} className={`h-8 min-w-8 rounded-md border px-2 text-xs font-semibold transition-colors ${number === currentPage ? "border-zinc-300 bg-zinc-900 text-white" : "border-zinc-300/80 bg-white/82 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"}`}>{number}</button>)}<Button variant="ghost" onClick={() => setPage(value => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} aria-label="Next lead page" className="h-8 rounded-md border border-zinc-300/80 bg-white/82 px-2 text-zinc-600 disabled:opacity-40"><ChevronRight className="h-3.5 w-3.5" /></Button></div>
    </div>
    {reviewedRecipient && <EmailReview recipient={reviewedRecipient} onClose={() => setReviewId(null)} />}
    {contactRecipient && (
      <CampaignLeadContactDialog
        leadName={contactRecipient.name}
        phones={[]}
        emailRows={inboxEmailTracking(contactRecipient)}
        onCopy={email => void copyText(email, "Copied")}
        onClose={() => setContactId(null)}
      />
    )}
  </LeadSheetPanel>;
}
