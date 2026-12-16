import { apiClient } from "@/lib/apiClient";

export type LeadType = "both" | "unique" | "repeats";
export type Department = "sales" | "delegate_sales" | "delegate" | "production" | "other";
export type DashboardLeadFilters = {
  eventKeys: string[];
  departments: Department[];
  leadType: LeadType;
  search: string;
};

export type DepartmentOption = { value: Department; label: string };

export type DashboardLeadResults = {
  rawLeads: number;
  uniqueLeads: number;
  repeatLeads: number;
  repeatRate: number;
  total: number;
  items: {
    id: string;
    name: string;
    title: string;
    company: string;
    email: string;
    phone: string;
    linkedinUrl: string;
    eventName: string;
    department: Department;
    leadType: "unique" | "repeat";
    campaign: string;
  }[];
};

export type LeadExport = {
  id: string;
  state: "queued" | "running" | "ready" | "failed";
  rowCount: number;
  rowsWritten: number;
  expiresAt: string;
};

const BASE = "/api/dashboard/lead-inventory";
const FILE_NAME = "lead-inventory-report.xlsx";
const REPEAT_RATE_FORMAT = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

export function formatLeadRepeatRate(rate: number) {
  return REPEAT_RATE_FORMAT.format(rate);
}

export async function getDashboardLeadResults(
  filters: DashboardLeadFilters, offset: number, limit: number, signal: AbortSignal,
) {
  const { data } = await apiClient.post<DashboardLeadResults>(`${BASE}/results`, filters, {
    params: { offset, limit }, signal,
  });
  return data;
}

function saveWorkbook(data: Blob) {
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function startDashboardLeadExport(
  filters: DashboardLeadFilters, signal: AbortSignal,
): Promise<LeadExport | null> {
  try {
    const { data, status } = await apiClient.post<Blob>(`${BASE}/exports`, filters, {
      responseType: "blob",
      signal,
    });
    if (status === 202) return JSON.parse(await data.text()) as LeadExport;
    signal.throwIfAborted();
    saveWorkbook(data);
    return null;
  } catch (error) {
    const data = (error as { data?: unknown }).data;
    if (data instanceof Blob && data.type.includes("application/json")) {
      const decoded: { detail?: unknown } = await data.text().then(JSON.parse).catch(() => ({}));
      if (typeof decoded.detail === "string") throw new Error(decoded.detail);
    }
    throw new Error("Could not start the Excel export. Try again.");
  }
}

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort() {
      window.clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

export async function waitForDashboardLeadExport(
  job: LeadExport,
  signal: AbortSignal,
  onProgress: (job: LeadExport) => void,
) {
  let current = job;
  let failures = 0;
  while (current.state === "queued" || current.state === "running") {
    signal.throwIfAborted();
    onProgress(current);
    await delay(document.hidden ? 15_000 : Math.min(2_000 * 2 ** failures, 15_000), signal);
    try {
      const { data } = await apiClient.get<LeadExport>(`${BASE}/exports/${encodeURIComponent(job.id)}`, { signal });
      current = data;
      failures = 0;
    } catch (error) {
      const status = (error as { status?: number }).status;
      const retryable = !status || status === 429 || status >= 500;
      if (signal.aborted || !retryable || ++failures > 3) throw error;
    }
  }
  return current;
}

export async function downloadDashboardLeadExport(id: string, signal: AbortSignal) {
  const { data } = await apiClient.get<Blob>(`${BASE}/exports/${encodeURIComponent(id)}/download`, {
    responseType: "blob", signal,
  });
  signal.throwIfAborted();
  saveWorkbook(data);
}
