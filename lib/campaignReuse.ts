import { apiClient } from "@/lib/apiClient";
import type { AdminEventItem } from "@/lib/auth";
import type { Persona } from "@/lib/persona";

export type CampaignReuseOptions = {
  events: AdminEventItem[];
  suggestedEventId: string | null;
  category: string | null;
  leadCount: number;
};

export type CampaignReference = {
  id: string;
  name: string;
  category: string | null;
  eventDate: string | null;
  createdAt: string | null;
};

export type CampaignCloneSummary = {
  sourceCampaign: CampaignReference | null;
  cloneCount: number;
  singleCloneId?: string | null;
};

export type CampaignLineage = {
  isClone: boolean;
  sourceCampaign: CampaignReference | null;
  clones: CampaignReference[];
  hasMore: boolean;
};

function campaignPath(id: string, persona: Persona) {
  const prefix = persona === "delegate-sales" ? "/api/delegate-sales"
    : persona === "delegates" ? "/api/delegates"
    : persona === "production" ? "/api/productions" : "/api";
  return `${prefix}/campaigns/${encodeURIComponent(id)}`;
}

export async function getCampaignReuseOptions(id: string, persona: Persona) {
  const { data } = await apiClient.get<CampaignReuseOptions>(`${campaignPath(id, persona)}/reuse-options`);
  return data;
}

export async function getCampaignLineage(id: string, persona: Persona, offset: number, signal?: AbortSignal) {
  const { data } = await apiClient.get<CampaignLineage>(`${campaignPath(id, persona)}/lineage`, {
    params: { offset },
    signal,
  });
  return data;
}

export async function getCampaignListIndex(id: string, persona: Persona, signal: AbortSignal) {
  const { data } = await apiClient.get<{ index: number }>(`${campaignPath(id, persona)}/list-position`, { signal });
  return data.index;
}

export async function reuseCampaign(id: string, persona: Persona, payload: {
  eventRegistryId: string;
  category?: string;
  requestId: string;
  allowDuplicate?: boolean;
}) {
  try {
    const { data } = await apiClient.post<{ id: string; reusedLeads: number }>(
      `${campaignPath(id, persona)}/reuse`, payload,
    );
    return { type: "created" as const, ...data };
  } catch (error) {
    const { status, data } = error as { status?: number; data?: { detail?: unknown } };
    const detail = data?.detail as { code?: string; existingCampaign?: CampaignReference } | undefined;
    if (status === 409 && detail?.code === "campaign_clone_exists" && detail.existingCampaign) {
      return { type: "existing" as const, campaign: detail.existingCampaign };
    }
    if (typeof detail === "string") throw new Error(detail);
    throw error;
  }
}
