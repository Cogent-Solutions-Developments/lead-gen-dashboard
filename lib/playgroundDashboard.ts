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
export type PlaygroundSummary = {
  generatedAt: string;
  totals: PlaygroundCounts;
};

export async function getPlaygroundSummary(signal: AbortSignal): Promise<PlaygroundSummary> {
  const { data } = await apiClient.get<PlaygroundSummary>("/api/admin/playground/summary", { signal });
  return data;
}
