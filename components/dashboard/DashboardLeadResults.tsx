"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, X } from "lucide-react";
import {
  downloadDashboardLeadExport,
  getDashboardLeadExport,
  getDashboardLeadResults,
  startDashboardLeadExport,
  type DashboardLeadFilters,
  type DashboardLeadResults,
  type DepartmentOption,
  type LeadExport,
  type LeadType,
} from "@/lib/dashboardLeadApi";

const PAGE_SIZE = 50;
const NUMBER = new Intl.NumberFormat();
const PERCENT = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const TYPES: { value: LeadType; label: string }[] = [
  { value: "both", label: "Both" },
  { value: "unique", label: "Unique" },
  { value: "repeats", label: "Repeats" },
];
const BUTTON = "inline-flex min-h-9 items-center justify-center gap-2 border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50";
const PRIMARY = "inline-flex min-h-9 items-center justify-center gap-2 bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50";
const INPUT = "mt-1 h-10 w-full rounded-none border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus-visible:outline-2 focus-visible:outline-blue-600";

type EventOption = { canonicalEventKey: string; canonicalEventName: string };

function OptionFilter<T extends string>({
  label, options, selected, limit, onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: T[];
  limit: number;
  onChange: (values: T[]) => void;
}) {
  return (
    <details className="relative min-w-0 text-sm">
      <summary className="min-h-10 cursor-pointer truncate border border-zinc-300 bg-white px-3 py-2.5 font-medium focus-visible:outline-2 focus-visible:outline-blue-600">
        {label} · {selected.length ? `${selected.length} selected` : "All"}
      </summary>
      <fieldset className="absolute z-20 mt-1 max-h-60 w-full min-w-48 overflow-auto border border-zinc-200 bg-white p-2 shadow-md">
        <legend className="sr-only">{label}</legend>
        <button type="button" onClick={() => onChange([])} className="mb-1 w-full px-2 py-1.5 text-left font-semibold text-blue-700 hover:bg-blue-50">
          All {label.toLowerCase()}
        </button>
        {options.map((option) => {
          const checked = selected.includes(option.value);
          return (
            <label key={option.value} className="flex cursor-pointer items-start gap-2 px-2 py-1.5 hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && selected.length >= limit}
                onChange={() => onChange(checked ? selected.filter((value) => value !== option.value) : [...selected, option.value])}
                className="mt-0.5 size-4 accent-blue-600"
              />
              <span>{option.label}</span>
            </label>
          );
        })}
        {selected.length >= limit && selected.length < options.length ? <p className="p-2 text-xs">Up to {limit} can be selected.</p> : null}
      </fieldset>
    </details>
  );
}

function LeadFilterForm({
  filters, events, departments, defaultEventKey, onApply,
}: {
  filters: DashboardLeadFilters;
  events: EventOption[];
  departments: DepartmentOption[];
  defaultEventKey: string;
  onApply: (filters: DashboardLeadFilters) => void;
}) {
  const [selection, setSelection] = useState({ filters, draft: filters });
  const draft = selection.filters === filters ? selection.draft : filters;
  const setDraft = (next: DashboardLeadFilters) => setSelection({ filters, draft: next });
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_.65fr_1.2fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        onApply({ ...draft, search: draft.search.trim() });
        for (const menu of event.currentTarget.querySelectorAll("details[open]")) menu.removeAttribute("open");
      }}
    >
      <OptionFilter label="Events" options={events.map((event) => ({
        value: event.canonicalEventKey, label: event.canonicalEventName,
      }))} selected={draft.eventKeys} limit={100} onChange={(eventKeys) => setDraft({ ...draft, eventKeys })} />
      <OptionFilter label="Departments" options={departments} selected={draft.departments} limit={departments.length}
        onChange={(selected) => setDraft({ ...draft, departments: selected })} />
      <div>
        <label htmlFor="dashboard-results-lead-type" className="text-xs font-medium">Lead type</label>
        <select id="dashboard-results-lead-type" className={INPUT} value={draft.leadType}
          onChange={(event) => setDraft({ ...draft, leadType: event.target.value as LeadType })}>
          {TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
      </div>
      <label className="text-xs font-medium">
        Name or company
        <input type="search" className={INPUT} maxLength={120} value={draft.search}
          onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
      </label>
      <div className="flex gap-2">
        <button type="submit" className={PRIMARY}>Apply filters</button>
        <button type="button" className={BUTTON} onClick={(event) => {
          const defaults: DashboardLeadFilters = { eventKeys: [defaultEventKey], departments: [], leadType: "both", search: "" };
          setDraft(defaults);
          onApply(defaults);
          for (const menu of event.currentTarget.form?.querySelectorAll("details[open]") ?? []) menu.removeAttribute("open");
        }}>Reset</button>
      </div>
    </form>
  );
}

function LeadRows({ rows, departments }: { rows: DashboardLeadResults["items"]; departments: DepartmentOption[] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Lead results table">
      <table className="w-full min-w-[62rem] border-collapse text-left text-sm">
        <thead className="bg-zinc-50 text-xs text-zinc-700">
          <tr>
            {["Lead", "Company", "Contact", "Event", "Department", "Lead type", "Source campaign"].map((column) => (
              <th key={column} scope="col" className="px-3 py-3">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <tr key={row.id} className="align-top hover:bg-zinc-50">
              <th scope="row" className="max-w-56 px-3 py-3 text-left font-medium [overflow-wrap:anywhere]">
                {row.name || "—"}
                {row.title ? <span className="block text-xs font-normal text-zinc-600">{row.title}</span> : null}
              </th>
              <td className="max-w-52 px-3 py-3 [overflow-wrap:anywhere]">{row.company || "—"}</td>
              <td className="max-w-60 px-3 py-3 [overflow-wrap:anywhere]">
                {row.email ? <span className="block">{row.email}</span> : null}
                {row.phone ? <span className="block text-xs text-zinc-600">{row.phone}</span> : null}
                {!row.email && !row.phone ? "—" : null}
              </td>
              <td className="max-w-48 px-3 py-3 [overflow-wrap:anywhere]">{row.eventName}</td>
              <td className="px-3 py-3">{departments.find((item) => item.value === row.department)?.label ?? row.department}</td>
              <td className="px-3 py-3">{row.leadType === "unique" ? "Unique" : "Repeat"}</td>
              <td className="max-w-48 px-3 py-3 [overflow-wrap:anywhere]">{row.campaign || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeadExportControls({ filters, total }: { filters: DashboardLeadFilters; total: number }) {
  const [job, setJob] = useState<LeadExport | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pollError, setPollError] = useState(false);
  const [exportFilterKey, setExportFilterKey] = useState("");
  const pendingId = job?.state === "queued" || job?.state === "running" ? job.id : null;
  const earlierFilters = Boolean(job && exportFilterKey !== JSON.stringify(filters));

  useEffect(() => {
    if (!pendingId || pollError) return;
    const controller = new AbortController();
    let timer: number;
    async function poll(id: string) {
      try {
        const updated = await getDashboardLeadExport(id, controller.signal);
        if (controller.signal.aborted) return;
        setJob(updated);
        if (updated.state === "queued" || updated.state === "running") {
          timer = window.setTimeout(() => void poll(id), document.hidden ? 15_000 : 3_000);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if ((error as { status?: number }).status === 404) {
          setJob(null);
          setMessage("This Excel export has expired. Start a new export.");
        } else {
          setPollError(true);
        }
      }
    }
    timer = window.setTimeout(() => void poll(pendingId), 2_000);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [pendingId, pollError]);

  async function start() {
    setBusy(true);
    setMessage("");
    setPollError(false);
    try {
      const nextJob = await startDashboardLeadExport(filters);
      setJob(nextJob);
      if (nextJob) setExportFilterKey(JSON.stringify(filters));
      if (!nextJob) setMessage("Excel download started.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the Excel export.");
    } finally {
      setBusy(false);
    }
  }

  async function download(id: string) {
    setBusy(true);
    setMessage("");
    try {
      await downloadDashboardLeadExport(id);
      setMessage("Excel download started.");
    } catch {
      setMessage("Could not download this workbook. It may have expired.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={PRIMARY} type="button" onClick={() => void start()} disabled={busy || Boolean(pendingId) || !total}>
        <Download size={16} aria-hidden="true" /> Download Excel{total ? ` · ${NUMBER.format(total)}` : ""}
      </button>
      {job?.state === "ready" ? (
        <button className={BUTTON} type="button" onClick={() => void download(job.id)} disabled={busy}>
          Download {earlierFilters ? "earlier" : "ready"} workbook · {NUMBER.format(job.rowCount)}
        </button>
      ) : null}
      {pollError ? <button className={BUTTON} type="button" onClick={() => setPollError(false)}>Retry status check</button> : null}
      <span role="status" className="text-xs text-zinc-700">
        {message || (pollError ? "Export status unavailable." : job?.state === "queued" ? "Excel export queued."
          : job?.state === "running" ? `Preparing Excel · ${NUMBER.format(job.rowsWritten)} of ${NUMBER.format(job.rowCount)} rows`
          : job?.state === "failed" ? "Excel export failed. Try again."
          : job?.state === "ready" ? `Available until ${new Date(job.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`
          : busy ? "Preparing Excel…" : "")}
      </span>
    </div>
  );
}

export function DashboardLeadResults({
  filters, events, departments, defaultEventKey, visible, onApply, onClose,
}: {
  filters: DashboardLeadFilters;
  events: EventOption[];
  departments: DepartmentOption[];
  defaultEventKey: string;
  visible: boolean;
  onApply: (filters: DashboardLeadFilters) => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState({ filters, offset: 0 });
  const [revision, setRevision] = useState(0);
  const offset = page.filters === filters ? page.offset : 0;
  const request = useMemo(() => ({ filters, offset, revision }), [filters, offset, revision]);
  const [settled, setSettled] = useState<{
    request: typeof request; data?: DashboardLeadResults; error?: string;
  } | null>(null);
  const result = settled?.request === request ? settled.data : undefined;
  const error = settled?.request === request ? settled.error : undefined;

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    getDashboardLeadResults(request.filters, request.offset, PAGE_SIZE, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSettled({ request, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettled({ request, error: "Could not load the filtered leads." });
      });
    return () => controller.abort();
  }, [request, visible]);

  const activeEvents = filters.eventKeys.map((key) => events.find((event) => event.canonicalEventKey === key)?.canonicalEventName ?? key);
  const activeDepartments = filters.departments.map((key) => departments.find((item) => item.value === key)?.label ?? key);
  const total = result?.total ?? 0;

  return (
    <section hidden={!visible} aria-labelledby="dashboard-lead-results-heading" id="dashboard-lead-results"
      className="scroll-mt-4 space-y-4 border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="dashboard-lead-results-heading" tabIndex={-1} className="font-semibold">Lead results</h2>
          <p className="mt-1 text-xs text-zinc-600">Shared campaign leads. Repeats are counted within each event and selected department scope.</p>
        </div>
        <button type="button" aria-label="Close lead results" onClick={onClose} className={BUTTON}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <LeadFilterForm filters={filters} events={events} departments={departments}
        defaultEventKey={defaultEventKey} onApply={onApply} />
      <p className="break-words text-xs text-zinc-700">
        {activeEvents.join(", ") || "All events"} · {activeDepartments.join(", ") || "All departments"} · {TYPES.find((type) => type.value === filters.leadType)?.label}
        {filters.search ? ` · Search: ${filters.search}` : ""}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-zinc-100 py-3">
        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm">
          {result ? (
            <>
              <button type="button" className={BUTTON} aria-pressed={filters.leadType === "both"}
                onClick={() => onApply({ ...filters, leadType: "both" })}>{NUMBER.format(result.rawLeads)} {result.rawLeads === 1 ? "row" : "rows"}</button>
              <button type="button" className={BUTTON} aria-pressed={filters.leadType === "unique"}
                onClick={() => onApply({ ...filters, leadType: "unique" })}>{NUMBER.format(result.uniqueLeads)} unique</button>
              <button type="button" className={BUTTON} aria-pressed={filters.leadType === "repeats"}
                onClick={() => onApply({ ...filters, leadType: "repeats" })}>{NUMBER.format(result.repeatLeads)} {result.repeatLeads === 1 ? "repeat" : "repeats"}</button>
              <span className="ml-1 text-xs text-zinc-600">{PERCENT.format(result.repeatRate)} repeat rate</span>
            </>
          ) : !error ? "Loading leads…" : null}
        </div>
        <LeadExportControls filters={filters} total={total} />
      </div>
      {error ? (
        <div className="flex items-center gap-3 text-sm" role="alert">
          {error} <button type="button" className={BUTTON} onClick={() => setRevision((value) => value + 1)}>Retry</button>
        </div>
      ) : null}
      {result?.items.length ? <LeadRows rows={result.items} departments={departments} /> : null}
      {result && !result.items.length ? <p className="py-5 text-sm text-zinc-600">
        {total ? "This page has no rows. Return to the first page." : "No leads match the applied filters."}
      </p> : null}
      {result && (total > PAGE_SIZE || offset > 0) ? (
        <nav aria-label="Lead result pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{result.items.length ? `${NUMBER.format(offset + 1)}–${NUMBER.format(offset + result.items.length)} of ` : ""}{NUMBER.format(total)} matching rows</span>
          <div className="flex gap-2">
            <button type="button" className={BUTTON} disabled={!offset}
              onClick={() => setPage({ filters, offset: result.items.length ? Math.max(0, offset - PAGE_SIZE) : 0 })}>
              {result.items.length ? "Previous" : "First page"}
            </button>
            <button type="button" className={BUTTON} disabled={offset + PAGE_SIZE >= total}
              onClick={() => setPage({ filters, offset: offset + PAGE_SIZE })}>Next</button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}
