"use client";

import { useEffect, useMemo, useRef, useState, type Ref } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, LoaderCircle, SlidersHorizontal, X } from "lucide-react";
import {
  downloadDashboardLeadExport,
  getDashboardLeadResults,
  startDashboardLeadExport,
  waitForDashboardLeadExport,
  type DashboardLeadFilters,
  type DashboardLeadResults,
  type DepartmentOption,
  type LeadExport,
  type LeadType,
} from "@/lib/dashboardLeadApi";

const PAGE_SIZES = [25, 50, 100];
const NUMBER = new Intl.NumberFormat();
const PERCENT = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const TYPES: { value: LeadType; label: string }[] = [
  { value: "both", label: "Both" },
  { value: "unique", label: "Unique" },
  { value: "repeats", label: "Repeats" },
];
const BUTTON = "inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50";
const PRIMARY = "inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50";
const INPUT = "h-10 w-full min-w-0 rounded-md border border-zinc-300 bg-white pl-3 text-base text-zinc-950 focus-visible:outline-2 focus-visible:outline-blue-600 sm:text-sm";
const SELECT_CHEVRON = "pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-600";
const PAGE_BUTTON = "grid size-9 shrink-0 place-items-center rounded-md border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-blue-600 aria-disabled:opacity-40";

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
    <details className="group relative min-w-0 text-sm">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-md border border-zinc-300 bg-white py-2.5 pr-2.5 pl-3 font-medium focus-visible:outline-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 truncate">{label} · {selected.length ? `${selected.length} selected` : "All"}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-zinc-600 group-open:rotate-180" />
      </summary>
      <fieldset className="z-20 mt-1 max-h-48 w-full min-w-0 overflow-auto rounded-md border border-zinc-200 bg-white p-2 lg:absolute lg:max-h-60 lg:min-w-48 lg:shadow-md">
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
      className="grid grid-cols-2 items-start gap-3 lg:grid-cols-[1fr_1fr_.7fr_1.2fr_auto] lg:items-end"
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
        <div className="relative mt-1">
          <select id="dashboard-results-lead-type" className={`${INPUT} appearance-none pr-8`} value={draft.leadType}
            onChange={(event) => setDraft({ ...draft, leadType: event.target.value as LeadType })}>
            {TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
          <ChevronDown size={16} className={SELECT_CHEVRON} aria-hidden="true" />
        </div>
      </div>
      <label className="text-xs font-medium">
        Name or company
        <input type="search" className={`${INPUT} mt-1 pr-3`} maxLength={120} value={draft.search}
          onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
      </label>
      <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1 lg:flex-nowrap">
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
  const labels = new Map(departments.map((item) => [item.value, item.label]));
  return (
    <>
      <table className="hidden w-full table-fixed border-separate border-spacing-0 text-left text-sm lg:table">
        <caption className="sr-only">Filtered leads</caption>
        <colgroup>
          {["16%", "13%", "20%", "14%", "11%", "8%", "18%"].map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
        <thead className="sticky top-0 z-10 bg-zinc-100 text-xs text-zinc-700">
          <tr>
            {["Lead", "Company", "Contact", "Event", "Department", "Lead type", "Source campaign"].map((column) => (
              <th key={column} scope="col" className="px-3 py-3">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-zinc-100 [&_th]:border-b [&_th]:border-zinc-100">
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
              <td className="px-3 py-3 [overflow-wrap:anywhere]">{labels.get(row.department) ?? row.department}</td>
              <td className="px-3 py-3">{row.leadType === "unique" ? "Unique" : "Repeat"}</td>
              <td className="max-w-48 px-3 py-3 [overflow-wrap:anywhere]">{row.campaign || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden" aria-label="Filtered leads">
        {rows.map((row) => (
          <li key={row.id} className="min-w-0 rounded-lg border border-zinc-200 bg-white p-3.5 text-sm [overflow-wrap:anywhere]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-zinc-950">{row.name || "Unnamed lead"}</h3>
                {row.title ? <p className="mt-0.5 text-xs text-zinc-600">{row.title}</p> : null}
              </div>
              <span className={row.leadType === "unique"
                ? "shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800"
                : "shrink-0 rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900"}>
                {row.leadType === "unique" ? "Unique" : "Repeat"}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-zinc-100 pt-3">
              <div><dt className="text-xs text-zinc-600">Company</dt><dd>{row.company || "—"}</dd></div>
              <div><dt className="text-xs text-zinc-600">Department</dt><dd>{labels.get(row.department) ?? row.department}</dd></div>
              <div><dt className="text-xs text-zinc-600">Event</dt><dd>{row.eventName}</dd></div>
              <div><dt className="text-xs text-zinc-600">Source campaign</dt><dd>{row.campaign || "—"}</dd></div>
              <div className="col-span-2">
                <dt className="text-xs text-zinc-600">Contact</dt>
                <dd>
                  {row.email ? <span className="block">{row.email}</span> : null}
                  {row.phone ? <span className="block">{row.phone}</span> : null}
                  {!row.email && !row.phone ? "—" : null}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function LeadSheetHeader({
  filters, total, titleRef, onClose,
}: {
  filters: DashboardLeadFilters;
  total: number | undefined;
  titleRef: Ref<HTMLHeadingElement>;
  onClose: () => void;
}) {
  const activeExport = useRef<AbortController | null>(null);
  const retryExport = useRef<{ filterKey: string; job: LeadExport } | null>(null);
  const [progress, setProgress] = useState<{ text: string; rows: number } | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => () => activeExport.current?.abort(), []);

  async function start() {
    if (!total || activeExport.current) return;
    const controller = new AbortController();
    activeExport.current = controller;
    const { signal } = controller;
    const filterKey = JSON.stringify(filters);
    const existing = retryExport.current?.filterKey === filterKey ? retryExport.current.job : null;
    let failureMessage: string | undefined;
    setProgress({ text: "Preparing Excel report…", rows: total });
    setMessage("");
    try {
      const job = existing ?? await startDashboardLeadExport(filters, signal);
      signal.throwIfAborted();
      if (job) {
        retryExport.current = { filterKey, job };
        failureMessage = "Could not check Excel progress. Select Download Excel to retry.";
        const completed = await waitForDashboardLeadExport(job, signal, (update) => {
          retryExport.current = { filterKey, job: update };
          setProgress({
            text: update.state === "queued" ? "Excel export queued…"
              : `Preparing Excel · ${NUMBER.format(update.rowsWritten)} of ${NUMBER.format(update.rowCount)} records`,
            rows: update.rowCount,
          });
        });
        if (completed.state === "failed") {
          retryExport.current = null;
          setMessage("Could not prepare the Excel report. Select Download Excel to retry.");
          return;
        }
        retryExport.current = { filterKey, job: completed };
        failureMessage = "Could not download the Excel report. Select Download Excel to retry.";
        setProgress({ text: "Downloading Excel report…", rows: completed.rowCount });
        await downloadDashboardLeadExport(completed.id, signal);
      }
      retryExport.current = null;
      setMessage("Excel download started.");
    } catch (error) {
      if (signal.aborted) return;
      if ((error as { status?: number }).status === 404) {
        retryExport.current = null;
        setMessage("The Excel report expired. Select Download Excel to start a new export.");
      } else {
        setMessage(failureMessage ?? (error instanceof Error ? error.message : "Could not start the Excel export."));
      }
    } finally {
      activeExport.current = null;
      if (!signal.aborted) setProgress(null);
    }
  }

  const displayedTotal = progress?.rows ?? total;
  const count = displayedTotal === undefined ? undefined : NUMBER.format(displayedTotal);
  const status = progress?.text ?? message;

  return (
    <header className="shrink-0 border-b border-zinc-200 px-3 pt-[max(.75rem,env(safe-area-inset-top))] pb-3 sm:px-5 sm:py-4">
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="min-w-0">
          <h2 ref={titleRef} id="dashboard-lead-results-heading" tabIndex={-1} className="text-lg font-semibold">Lead sheet</h2>
          <p className="mt-0.5 text-xs text-zinc-600">Shared campaign leads. Repeats are counted within each event for the selected departments.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button className={`${PRIMARY} h-10 whitespace-nowrap tabular-nums`} type="button"
            aria-label={count === undefined ? "Download Excel" : `Download Excel, ${count} records`}
            title="Download Excel" onClick={() => void start()} disabled={Boolean(progress) || !total}
            aria-busy={Boolean(progress)}>
            {progress ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />
              : <Download size={16} aria-hidden="true" />} {count ?? "—"}
          </button>
          <button type="button" aria-label="Close lead sheet" onClick={onClose} className={`${BUTTON} size-10 shrink-0 p-0`}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p role="status" className={`text-right text-xs text-zinc-700 ${status ? "mt-2" : ""}`}>{status}</p>
    </header>
  );
}

function PageArrow({
  label, icon: Icon, disabled, onClick,
}: {
  label: string;
  icon: typeof ChevronLeft;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={PAGE_BUTTON} aria-label={label} title={label}
      aria-disabled={disabled} onClick={() => { if (!disabled) onClick(); }}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}

function LeadPagination({
  page, pageSize, total, rowCount, loading, error, onPage, onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  rowCount: number;
  loading: boolean;
  error: boolean;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  const [jump, setJump] = useState<{ page: number; value: string } | null>(null);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const value = jump?.page === page ? jump.value : String(page);
  const canGoBack = !loading && page > 1;
  const canGoForward = !loading && page < pages;

  function goTo(next: number) {
    setJump(null);
    if (next !== page) onPage(next);
  }

  return (
    <footer className="shrink-0 border-t border-zinc-200 bg-white px-3 pt-2.5 pb-[max(.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-3">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 lg:justify-between">
        <div className="flex w-full items-center justify-between gap-2 text-xs text-zinc-700 lg:w-auto lg:gap-5">
          <span role="status" className="tabular-nums">
            {loading ? `Loading page ${NUMBER.format(page)}…` : error ? "Results unavailable" : rowCount ? (
              <>{NUMBER.format(from)}–{NUMBER.format(from + rowCount - 1)} of <strong>{NUMBER.format(total)}</strong> leads</>
            ) : "0 leads"}
          </span>
          <label className="flex shrink-0 items-center gap-1.5">
            Rows per page
            <span className="relative shrink-0">
              <select aria-label="Rows per page" value={pageSize}
                className="h-9 w-[4.5rem] appearance-none rounded-md border border-zinc-300 bg-white pr-8 pl-2 text-base text-zinc-900 focus-visible:outline-2 focus-visible:outline-blue-600 sm:text-sm"
                onChange={(event) => {
                  setJump(null);
                  onPageSize(Number(event.target.value));
                }}>
                {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
              <ChevronDown size={16} className={SELECT_CHEVRON} aria-hidden="true" />
            </span>
          </label>
        </div>
        <nav aria-label="Lead sheet pagination" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <div className="flex gap-1">
            <PageArrow label="First page" icon={ChevronsLeft} disabled={!canGoBack} onClick={() => goTo(1)} />
            <PageArrow label="Previous page" icon={ChevronLeft} disabled={!canGoBack} onClick={() => goTo(page - 1)} />
          </div>
          <form className="flex items-center gap-1.5 whitespace-nowrap text-xs tabular-nums"
            onSubmit={(event) => {
              event.preventDefault();
              const next = Number(value);
              if (!loading && Number.isInteger(next) && next >= 1 && next <= pages) goTo(next);
            }}>
            <input aria-label="Go to page" title="Enter a page number and press Enter" enterKeyHint="go"
              type="number" inputMode="numeric" min={1} max={pages} required
              value={value} disabled={pages === 1 && page === 1}
              className="h-9 w-12 appearance-none rounded-md border border-zinc-300 px-1 text-center text-base focus-visible:outline-2 focus-visible:outline-blue-600 sm:w-16 sm:text-sm [&::-webkit-inner-spin-button]:appearance-none"
              onChange={(event) => setJump({ page, value: event.target.value })} />
            <span className="text-zinc-600">of {NUMBER.format(pages)}</span>
          </form>
          <div className="flex gap-1">
            <PageArrow label="Next page" icon={ChevronRight} disabled={!canGoForward} onClick={() => goTo(page + 1)} />
            <PageArrow label="Last page" icon={ChevronsRight} disabled={!canGoForward} onClick={() => goTo(pages)} />
          </div>
        </nav>
      </div>
    </footer>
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
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [pagination, setPagination] = useState({ filters, page: 1 });
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [revision, setRevision] = useState(0);
  const page = pagination.filters === filters ? pagination.page : 1;
  const request = useMemo(() => ({ filters, page, pageSize, revision }), [filters, page, pageSize, revision]);
  const [success, setSuccess] = useState<{ request: typeof request; data: DashboardLeadResults } | null>(null);
  const [failedRequest, setFailedRequest] = useState<typeof request | null>(null);
  const result = success?.request === request ? success.data : undefined;
  const summary = success?.request.filters === filters ? success.data : undefined;
  const error = failedRequest === request;
  const loading = !result && !error;

  useEffect(() => {
    const element = dialog.current;
    if (!visible || !element) return;
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    title.current?.focus({ preventScroll: true });
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus({ preventScroll: true });
      } else {
        document.getElementById("dashboard-open-leads")?.focus({ preventScroll: true });
      }
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const offset = (request.page - 1) * request.pageSize;
    getDashboardLeadResults(request.filters, offset, request.pageSize, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.total / request.pageSize));
        setSuccess({ request, data });
        setFailedRequest(null);
        if (request.page > lastPage) setPagination({ filters: request.filters, page: lastPage });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedRequest(request);
      });
    return () => controller.abort();
  }, [request, visible]);

  const activeEvents = filters.eventKeys.map((key) => events.find((event) => event.canonicalEventKey === key)?.canonicalEventName ?? key);
  const activeDepartments = filters.departments.map((key) => departments.find((item) => item.value === key)?.label ?? key);
  const total = summary?.total ?? 0;

  function apply(next: DashboardLeadFilters) {
    if (showFilters && filterButton.current?.offsetParent) filterButton.current.focus({ preventScroll: true });
    setShowFilters(false);
    scroll.current?.scrollTo({ top: 0 });
    onApply(next);
  }

  function changePage(next: number) {
    setPagination({ filters, page: next });
    if (results.current) scroll.current?.scrollTo({ top: results.current.offsetTop });
  }

  return (
    <dialog ref={dialog} id="dashboard-lead-results" aria-labelledby="dashboard-lead-results-heading"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/45 sm:h-[min(54rem,calc(100dvh-2rem))] sm:w-[calc(100%-2rem)] sm:max-w-7xl sm:rounded-2xl">
      <div className="flex h-full min-h-0 flex-col">
        <LeadSheetHeader filters={filters} total={summary?.total} titleRef={title} onClose={onClose} />

        <div ref={scroll} role="region" aria-label="Lead sheet results" tabIndex={0}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-zinc-50 px-3 pb-4 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 sm:px-5">
          <div className="space-y-3 py-3">
            <button ref={filterButton} type="button" aria-expanded={showFilters} aria-controls="dashboard-lead-filters"
              className={`${BUTTON} lg:hidden`} onClick={() => setShowFilters((current) => !current)}>
              <SlidersHorizontal size={16} aria-hidden="true" /> Filters
            </button>
            <div id="dashboard-lead-filters" className={showFilters ? "block" : "hidden lg:block"}>
              <LeadFilterForm filters={filters} events={events} departments={departments}
                defaultEventKey={defaultEventKey} onApply={apply} />
            </div>
            <p className="text-xs text-zinc-700 [overflow-wrap:anywhere]">
              {activeEvents.join(", ") || "All events"} · {activeDepartments.join(", ") || "All departments"} · {TYPES.find((type) => type.value === filters.leadType)?.label}
              {filters.search ? ` · Search: ${filters.search}` : ""}
            </p>
            {summary ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <button type="button" className={`${BUTTON} aria-pressed:border-blue-600 aria-pressed:text-blue-700`} aria-pressed={filters.leadType === "both"}
                  onClick={() => apply({ ...filters, leadType: "both" })}>{NUMBER.format(summary.rawLeads)} {summary.rawLeads === 1 ? "row" : "rows"}</button>
                <button type="button" className={`${BUTTON} aria-pressed:border-blue-600 aria-pressed:text-blue-700`} aria-pressed={filters.leadType === "unique"}
                  onClick={() => apply({ ...filters, leadType: "unique" })}>{NUMBER.format(summary.uniqueLeads)} unique</button>
                <button type="button" className={`${BUTTON} aria-pressed:border-blue-600 aria-pressed:text-blue-700`} aria-pressed={filters.leadType === "repeats"}
                  onClick={() => apply({ ...filters, leadType: "repeats" })}>{NUMBER.format(summary.repeatLeads)} {summary.repeatLeads === 1 ? "repeat" : "repeats"}</button>
                <span className="text-xs text-zinc-600">{PERCENT.format(summary.repeatRate)} repeat rate</span>
              </div>
            ) : null}
          </div>

          <div ref={results} aria-busy={loading} className="min-w-0">
            {error ? (
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-zinc-200 bg-white p-4 text-sm" role="alert">
                Could not load the filtered leads.
                <button type="button" className={BUTTON} onClick={() => setRevision((value) => value + 1)}>Retry</button>
              </div>
            ) : null}
            {loading ? <p className="p-4 text-sm text-zinc-600">Loading leads…</p> : null}
            {result?.items.length && !error ? <LeadRows rows={result.items} departments={departments} /> : null}
            {result && !error && !result.items.length ? (
              <p className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-600">No leads match the applied filters.</p>
            ) : null}
          </div>
        </div>

        <LeadPagination key={JSON.stringify(filters)} page={page} pageSize={pageSize} total={total} rowCount={result?.items.length ?? 0}
          loading={loading} error={error} onPage={changePage} onPageSize={(size) => {
            setPageSize(size);
            changePage(1);
          }} />
      </div>
    </dialog>
  );
}
