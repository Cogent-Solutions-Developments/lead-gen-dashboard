import { apiClient } from "@/lib/apiClient";

export type PlaygroundCounts = {
  campaigns: number;
  leads: number;
  withEmail: number;
  missingEmail: number;
  queued: number;
  awaitingConfirmation: number;
  sent: number;
  failed: number;
  activeWebhooks: number;
};
export type PlaygroundDepartment = PlaygroundCounts & {
  department: "sales" | "delegate_sales" | "delegate" | "production";
  label: string;
};
export type PlaygroundSummary = {
  generatedAt: string;
  totals: PlaygroundCounts;
  departments: PlaygroundDepartment[];
};
export const playgroundPersonas = {
  sales: "sales", delegate_sales: "delegate-sales", delegate: "delegates", production: "production",
} as const;

export async function getPlaygroundSummary(signal: AbortSignal): Promise<PlaygroundSummary> {
  const { data } = await apiClient.get<PlaygroundSummary>("/api/admin/playground/summary", { signal });
  return data;
}
