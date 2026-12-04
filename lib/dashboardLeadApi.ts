import { apiClient } from "@/lib/apiClient";
import { downloadProtectedFile } from "@/lib/auth";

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
const FILE_NAME = "dashboard-leads.xlsx";

export async function getDashboardLeadResults(
  filters: DashboardLeadFilters, offset: number, limit: number, signal: AbortSignal,
) {
  const { data } = await apiClient.post<DashboardLeadResults>(`${BASE}/results`, filters, {
    params: { offset, limit }, signal,
  });
  return data;
}

export async function startDashboardLeadExport(filters: DashboardLeadFilters): Promise<LeadExport | null> {
  try {
    const { data, status } = await apiClient.post<Blob>(`${BASE}/exports`, filters, {
      responseType: "blob",
    });
    if (status === 202) return JSON.parse(await data.text()) as LeadExport;
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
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

export async function getDashboardLeadExport(id: string, signal: AbortSignal) {
  const { data } = await apiClient.get<LeadExport>(`${BASE}/exports/${encodeURIComponent(id)}`, { signal });
  return data;
}

export function downloadDashboardLeadExport(id: string) {
  return downloadProtectedFile(`${BASE}/exports/${encodeURIComponent(id)}/download`, FILE_NAME);
}
