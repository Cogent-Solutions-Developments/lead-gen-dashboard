import { scopePlaygroundRequest } from "@/lib/playgroundScope";
﻿import axios from "axios";
import { attachAuthToken } from "@/lib/auth";
import { invalidateCampaignPagesAfterMutation } from "./campaignPageCache";
import { getLocalDevNgrokHeaders } from "@/lib/devNgrok";
import type {
  CampaignImportSummary,
  CampaignEmailTemplateDeleteResponse,
  CampaignEmailTemplateDeleteFallbackDrafts,
  CampaignEmailTemplatePayload,
  CampaignEmailTemplateResponse,
  CampaignEmailTemplateSaveResponse,
  CampaignInfo,
  CampaignInfoResponse,
  CampaignDetail,
  CampaignListItem,
  CampaignListParams,
  CampaignListResponse,
  CreateCampaignRequest,
  CreateCampaignResponse,
  DeleteBlockedDetail,
  DeleteCampaignResponse,
  DashboardKpiLeaderboard,
  DashboardPeriod,
  DashboardPersonalSummary,
  DashboardStats,
  DeleteCampaignResult,
  DeleteBlocker,
  EventLeadCreateRequest,
  EventLeadCreateResponse,
  EventLeadListParams,
  EventLeadListResponse,
  EventSummaryResponse,
  ForceDeleteCampaignResponse,
  GlobalLeadSearchParams,
  GlobalLeadSearchResponse,
  LeadContentGenerationRequest,
  LeadContentGenerationResponse,
  LeadContentPlatform,
  LeadEmailGenerationRequest,
  LeadEmailGenerationResponse,
  LeadTemplateValidationResponse,
  LeadItem,
  LeadOwnerHistoryResponse,
  MessageStatus,
  NizoAiChatRequest,
  NizoAiChatResponse,
  NizoAiLeadContext,
  NizoAiLeadSearchItem,
  NizoAiLeadSearchResult,
  NizoAiMention,
  NizoAiMentionSearchResponse,
  NizoAiSource,
  RecentCampaign,
  ReplyNotification,
  StopCampaignResponse,
  UploadCommonAttachmentResponse,
  ApproveSelectedLeadsRequest,
  ApproveSelectedLeadsResponse,
  CancelContentGenerationJobResponse,
  GenerateCampaignLeadContentRequest,
  GenerateSelectedLeadContentRequest,
  GenerateSelectedLeadContentResponse,
  ResetLeadContentResponse,
  ResetSelectedLeadContentRequest,
  ResetSelectedLeadContentResponse,
  SendSelectedLeadsRequest,
  SendSelectedLeadsResponse,
  CreateWhatsAppOptOutRequest,
  CreateWhatsAppOptOutResponse,
  SendAllCampaignRequest,
  SendAllCampaignResponse,
  UploadCampaignRequest,
  UploadCampaignResponse,
  ListWhatsAppOptOutsResponse,
  UploadWhatsAppOptOutCsvResponse,
  DisableLeadWhatsAppResponse,
  WorkflowStatus,
  WorkflowStatusDefinitionItem,
  WorkflowStatusDefinitionsResponse,
  WorkflowStatusHistoryResponse,
  WorkflowStatusUpdateResponse,
} from "./api";

export type {
  CampaignImportSummary,
  CampaignEmailTemplateDeleteResponse,
  CampaignEmailTemplateDeleteFallbackDrafts,
  CampaignEmailTemplatePayload,
  CampaignEmailTemplateResponse,
  CampaignEmailTemplateSaveResponse,
  CampaignInfo,
  CampaignInfoResponse,
  CampaignDetail,
  CampaignListItem,
  CampaignListParams,
  CampaignListResponse,
  CreateCampaignRequest,
  CreateCampaignResponse,
  DeleteBlockedDetail,
  DeleteCampaignResponse,
  DashboardKpiLeaderboard,
  DashboardPeriod,
  DashboardPersonalSummary,
  DashboardStats,
  DeleteCampaignResult,
  DeleteBlocker,
  EventLeadCreateRequest,
  EventLeadCreateResponse,
  EventLeadListParams,
  EventLeadListResponse,
  EventSummaryResponse,
  ForceDeleteCampaignResponse,
  GlobalLeadSearchParams,
  GlobalLeadSearchResponse,
  LeadContentGenerationRequest,
  LeadContentGenerationResponse,
  LeadContentPlatform,
  LeadEmailGenerationRequest,
  LeadEmailGenerationResponse,
  LeadTemplateValidationResponse,
  LeadItem,
  LeadOwnerHistoryResponse,
  MessageStatus,
  NizoAiChatRequest,
  NizoAiChatResponse,
  NizoAiMention,
  NizoAiMentionSearchResponse,
  NizoAiSource,
  NizoAiLeadContext,
  NizoAiLeadSearchItem,
  NizoAiLeadSearchResult,
  RecentCampaign,
  ReplyNotification,
  StopCampaignResponse,
  UploadCommonAttachmentResponse,
  ApproveSelectedLeadsRequest,
  ApproveSelectedLeadsResponse,
  GenerateSelectedLeadContentRequest,
  GenerateSelectedLeadContentResponse,
  SendSelectedLeadsRequest,
  SendSelectedLeadsResponse,
  CreateWhatsAppOptOutRequest,
  CreateWhatsAppOptOutResponse,
  SendAllCampaignRequest,
  SendAllCampaignResponse,
  UploadCampaignRequest,
  UploadCampaignResponse,
  ListWhatsAppOptOutsResponse,
  UploadWhatsAppOptOutCsvResponse,
  DisableLeadWhatsAppResponse,
  WorkflowStatus,
  WorkflowStatusDefinitionItem,
  WorkflowStatusDefinitionsResponse,
  WorkflowStatusHistoryResponse,
  WorkflowStatusUpdateResponse,
};

const LEAD_CONTENT_GENERATION_TIMEOUT_MS = 180000;

const apiClientDelegate = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 60000,
  headers: {
    ...getLocalDevNgrokHeaders(),
  },
  withCredentials: true,
});

apiClientDelegate.interceptors.request.use(attachAuthToken);

type ApiError = Error & {
  status?: number;
  data?: unknown;
};

// Clean error messages
apiClientDelegate.interceptors.response.use(
  invalidateCampaignPagesAfterMutation,
  (err) => {
    const msg =
      err?.response?.data
        ? typeof err.response.data === "string"
          ? err.response.data
          : JSON.stringify(err.response.data)
        : err.message || "Request failed";
    const wrapped = new Error(msg) as ApiError;
    wrapped.status = err?.response?.status;
    wrapped.data = err?.response?.data;
    return Promise.reject(wrapped);
  }
);

export async function getDashboardStats() {
  const { data } = await apiClientDelegate.get<DashboardStats>(
    "/api/delegates/dashboard/stats"
  );
  return data;
}

export async function getDashboardPersonalSummary(params?: { date?: string; period?: DashboardPeriod }) {
  const { data } = await apiClientDelegate.get<DashboardPersonalSummary>(
    "/api/delegates/dashboard/personal-summary",
    { params: { date: params?.date, period: params?.period } }
  );
  return {
    ...data,
    statuses: Array.isArray(data.statuses) ? data.statuses : [],
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export async function getDashboardKpiLeaderboard(params?: { date?: string; period?: DashboardPeriod }) {
  const { data } = await apiClientDelegate.get<DashboardKpiLeaderboard>(
    "/api/delegates/dashboard/kpi-leaderboard",
    { params: { date: params?.date, period: params?.period } }
  );
  return {
    ...data,
    runners: Array.isArray(data.runners) ? data.runners : [],
  };
}

export async function getDashboardDistribution() {
  const { data } = await apiClientDelegate.get(
    "/api/delegates/dashboard/distribution"
  );
  return data as { total: number; contacted: number; pending: number; other: number };
}

export async function getRecentCampaigns(limit?: number) {
  const params = typeof limit === "number" ? { limit } : undefined;
  const { data } = await apiClientDelegate.get<{ campaigns: RecentCampaign[] }>(
    "/api/delegates/campaigns/recent",
    { params }
  );
  return data;
}

export async function listCampaigns(params: CampaignListParams) {
  const { data } = await apiClientDelegate.get<CampaignListResponse>(
    "/api/delegates/campaigns",
    { params, paramsSerializer: { indexes: null } }
  );
  return data;
}

export async function createCampaign(payload: string | CreateCampaignRequest) {
  const requestBody = typeof payload === "string" ? { icp: payload } : payload;

  const { data } = await apiClientDelegate.post<CreateCampaignResponse>(
    "/api/delegates/campaigns",
    requestBody
  );
  return data;
}

export async function createCampaignFromUpload(payload: UploadCampaignRequest) {
  const formData = new FormData();
  formData.append("name", payload.name.trim());
  formData.append("location", payload.location?.trim() ?? "");
  formData.append("category", payload.category?.trim() ?? "");
  formData.append("date", payload.date?.trim() ?? "");
  formData.append("eventRegistryId", payload.eventRegistryId?.trim() ?? "");
  formData.append("icp", payload.icp?.trim() ?? "");
  formData.append("leadType", payload.leadType);

  const leadSheetName =
    typeof File !== "undefined" && payload.leadSheet instanceof File && payload.leadSheet.name
      ? payload.leadSheet.name
      : "lead-sheet.csv";

  formData.append("leadSheet", payload.leadSheet, leadSheetName);

  const { data } = await apiClientDelegate.post<UploadCampaignResponse>(
    "/api/delegates/campaigns",
    formData
  );
  return data;
}

export async function validateLeadTemplateUpload(
  file: File | Blob,
  eventRegistryId: string | undefined,
  leadType: UploadCampaignRequest["leadType"]
) {
  const formData = new FormData();
  const fileName =
    typeof File !== "undefined" && file instanceof File && file.name
      ? file.name
      : "lead-upload-template.xlsx";

  formData.append("leadSheet", file, fileName);
  formData.append("leadType", leadType);
  if (eventRegistryId?.trim()) formData.append("eventRegistryId", eventRegistryId.trim());

  const { data } = await apiClientDelegate.post<LeadTemplateValidationResponse>(
    "/api/delegates/campaigns/lead-template/validate",
    formData
  );
  return data;
}

export async function downloadLeadTemplateFile(fileName = "lead-upload-template.xlsx") {
  const { data } = await apiClientDelegate.get<Blob>("/api/delegates/campaigns/lead-template", {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName || "lead-upload-template.xlsx";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 500);
}

export async function getMyRecentCampaigns(limit?: number) {
  const params = typeof limit === "number" ? { limit } : undefined;
  const { data } = await apiClientDelegate.get<{ campaigns: RecentCampaign[] }>(
    "/api/delegates/my-leads/campaigns/recent",
    { params }
  );
  return data;
}

export async function listMyCampaigns(params: { status?: string; limit?: number; offset?: number }) {
  const { data } = await apiClientDelegate.get<{
    campaigns: CampaignListItem[];
    total: number;
    hasMore: boolean;
  }>("/api/delegates/my-leads/campaigns", { params });
  return data;
}

export async function createMyCampaignFromUpload(payload: UploadCampaignRequest) {
  const formData = new FormData();
  formData.append("name", payload.name.trim());
  formData.append("location", payload.location?.trim() ?? "");
  formData.append("category", payload.category?.trim() ?? "");
  formData.append("date", payload.date?.trim() ?? "");
  formData.append("eventRegistryId", payload.eventRegistryId?.trim() ?? "");
  formData.append("icp", payload.icp?.trim() ?? "");
  formData.append("leadType", payload.leadType);

  const leadSheetName =
    typeof File !== "undefined" && payload.leadSheet instanceof File && payload.leadSheet.name
      ? payload.leadSheet.name
      : "lead-sheet.csv";

  formData.append("leadSheet", payload.leadSheet, leadSheetName);

  const { data } = await apiClientDelegate.post<UploadCampaignResponse>(
    "/api/delegates/my-leads/campaigns",
    formData
  );
  return data;
}

export async function validateMyLeadTemplateUpload(
  file: File | Blob,
  eventRegistryId: string | undefined,
  leadType: UploadCampaignRequest["leadType"]
) {
  const formData = new FormData();
  const fileName =
    typeof File !== "undefined" && file instanceof File && file.name
      ? file.name
      : "lead-upload-template.xlsx";

  formData.append("leadSheet", file, fileName);
  formData.append("leadType", leadType);
  if (eventRegistryId?.trim()) formData.append("eventRegistryId", eventRegistryId.trim());

  const { data } = await apiClientDelegate.post<LeadTemplateValidationResponse>(
    "/api/delegates/my-leads/lead-template/validate",
    formData
  );
  return data;
}

export async function downloadMyLeadTemplateFile(fileName = "lead-upload-template.xlsx") {
  const { data } = await apiClientDelegate.get<Blob>("/api/delegates/my-leads/lead-template", {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName || "lead-upload-template.xlsx";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 500);
}

export async function getMyCampaign(id: string) {
  const { data } = await apiClientDelegate.get<CampaignDetail>(
    `/api/delegates/my-leads/campaigns/${id}`
  );
  return data;
}

export function exportMyCampaignCsvUrl(id: string) {
  return `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/delegates/my-leads/campaigns/${id}/export`;
}

export async function getMyCampaignLeads(id: string, status: string = "all") {
  const { data } = await apiClientDelegate.get<{ leads: LeadItem[]; total: number }>(
    `/api/delegates/my-leads/campaigns/${id}/leads`,
    { params: { status } }
  );
  return data;
}

export async function listMyAllLeads() {
  const { data } = await apiClientDelegate.get<{ leads: LeadItem[]; total: number }>(
    "/api/delegates/my-leads/all/leads"
  );
  return data;
}

export async function searchMyLeads(params?: GlobalLeadSearchParams) {
  const { data } = await apiClientDelegate.get<GlobalLeadSearchResponse>("/api/delegates/my-leads/leads/search", {
    params: {
      limit: params?.limit,
      offset: params?.offset,
      search: params?.search,
      approvalStatus: params?.approvalStatus,
      workflowStatus: params?.workflowStatus,
      canonicalEventKey: params?.canonicalEventKey,
      campaignId: params?.campaignId,
      hasEmail: params?.hasEmail,
      hasPhone: params?.hasPhone,
      hasLinkedin: params?.hasLinkedin,
      hasWebsite: params?.hasWebsite,
      sortBy: params?.sortBy,
      sortDir: params?.sortDir,
    },
  });
  return data;
}

export async function listMyEvents() {
  const { data } = await apiClientDelegate.get<EventSummaryResponse>("/api/delegates/my-leads/events");
  return data;
}

export async function listMyEventLeads(canonicalEventKey: string, params?: EventLeadListParams) {
  const { data } = await apiClientDelegate.get<EventLeadListResponse>(
    `/api/delegates/my-leads/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    {
      signal: params?.signal,
      params: {
        limit: params?.limit,
        offset: params?.offset,
        search: params?.search,
        department: params?.department,
        workflowStatus: params?.workflowStatus,
        category: params?.category,
        includeManual: params?.includeManual,
        sort: params?.sort,
      },
    }
  );
  return data;
}

export async function addMyEventLead(canonicalEventKey: string, payload: EventLeadCreateRequest) {
  const { data } = await apiClientDelegate.post<EventLeadCreateResponse>(
    `/api/delegates/my-leads/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    payload
  );
  return data;
}

export async function getCampaign(id: string) {
  const { data } = await apiClientDelegate.get<CampaignDetail>(
    `/api/delegates/campaigns/${id}`
  );
  return data;
}

export async function getCampaignInfo(id: string) {
  const { data } = await apiClientDelegate.get<CampaignInfoResponse>(
    `/api/delegates/campaigns/${id}/info`
  );
  return data;
}

export async function getCampaignEmailTemplate(id: string) {
  const { data } = await apiClientDelegate.get<CampaignEmailTemplateResponse>(
    `/api/delegates/campaigns/${id}/email-template`
  );
  return data;
}

export async function saveCampaignEmailTemplate(id: string, payload: CampaignEmailTemplatePayload) {
  const { data } = await apiClientDelegate.post<CampaignEmailTemplateSaveResponse>(
    `/api/delegates/campaigns/${id}/email-template`,
    payload
  );
  return data;
}

export async function deleteCampaignEmailTemplate(id: string) {
  const { data } = await apiClientDelegate.delete<CampaignEmailTemplateDeleteResponse>(
    `/api/delegates/campaigns/${id}/email-template`
  );
  return data;
}

export async function getCampaignLeads(id: string, status: string = "all") {
  const { data } = await apiClientDelegate.get<{ leads: LeadItem[]; total: number }>(
    `/api/delegates/campaigns/${id}/leads`,
    { params: { status } }
  );
  return data;
}

export async function listAllLeads() {
  const { data } = await apiClientDelegate.get<{ leads: LeadItem[]; total: number }>(
    "/api/delegates/all/leads"
  );
  return data;
}

export async function searchLeads(params?: GlobalLeadSearchParams) {
  const { data } = await apiClientDelegate.get<GlobalLeadSearchResponse>("/api/delegates/leads/search", {
    params: {
      limit: params?.limit,
      offset: params?.offset,
      search: params?.search,
      approvalStatus: params?.approvalStatus,
      workflowStatus: params?.workflowStatus,
      canonicalEventKey: params?.canonicalEventKey,
      campaignId: params?.campaignId,
      hasEmail: params?.hasEmail,
      hasPhone: params?.hasPhone,
      hasLinkedin: params?.hasLinkedin,
      hasWebsite: params?.hasWebsite,
      sortBy: params?.sortBy,
      sortDir: params?.sortDir,
    },
  });
  return data;
}

export async function listEvents(params?: { leadGroup?: import("@/lib/leads/leadTypes").LeadGroup }) {
  const { data } = await apiClientDelegate.get<EventSummaryResponse>("/api/delegates/events", { params });
  return data;
}

export async function listEventLeads(canonicalEventKey: string, params?: EventLeadListParams) {
  const { data } = await apiClientDelegate.get<EventLeadListResponse>(
    `/api/delegates/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    {
      signal: params?.signal,
      params: {
        limit: params?.limit,
        offset: params?.offset,
        search: params?.search,
        department: params?.department,
        leadGroup: params?.leadGroup ?? params?.department,
        workflowStatus: params?.workflowStatus,
        category: params?.category,
        includeManual: params?.includeManual,
        sort: params?.sort,
      },
    }
  );
  return data;
}

export async function nizoAiChat(payload: NizoAiChatRequest) {
  const { data } = await apiClientDelegate.post<NizoAiChatResponse>("/api/delegates/nizo-ai/chat", {
    message: payload.message,
    sessionId: payload.sessionId || undefined,
    mentions: payload.mentions || [],
  });
  return data;
}

export async function searchNizoAiMentions(params?: {
  q?: string;
  kind?: "all" | "lead" | "event";
  limit?: number;
}) {
  const { data } = await apiClientDelegate.get<NizoAiMentionSearchResponse>("/api/delegates/nizo-ai/mentions", {
    params: {
      q: params?.q,
      kind: params?.kind,
      limit: params?.limit,
    },
  });
  return data;
}

export async function listWorkflowStatuses() {
  const { data } = await apiClientDelegate.get<WorkflowStatusDefinitionsResponse>(
    "/api/delegates/workflow-statuses"
  );
  return data;
}

export async function createWorkflowStatus(label: string) {
  const { data } = await apiClientDelegate.post<WorkflowStatusDefinitionItem>(
    "/api/delegates/workflow-statuses",
    { label }
  );
  return data;
}

export async function addEventLead(canonicalEventKey: string, payload: EventLeadCreateRequest) {
  const { data } = await apiClientDelegate.post<EventLeadCreateResponse>(
    `/api/delegates/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    payload
  );
  return data;
}

export async function approveLead(id: string) {
  const { data } = await apiClientDelegate.put(`/api/delegates/leads/${id}/approve`);
  return data;
}

export async function rejectLead(id: string) {
  const { data } = await apiClientDelegate.put(`/api/delegates/leads/${id}/reject`);
  return data;
}

export async function updateLeadContent(
  id: string,
  payload: {
    contentEmailSubject: string;
    contentEmail: string;
    contentLinkedin: string;
    contentWhatsapp: string;
  }
) {
  const { data } = await apiClientDelegate.put(`/api/delegates/leads/${id}/content`, payload);
  return data;
}

export async function resetLeadContent(id: string) {
  const { data } = await apiClientDelegate.post<ResetLeadContentResponse>(
    `/api/delegates/leads/${id}/content/reset`
  );
  return data;
}

export async function generateLeadEmailContent(id: string, payload?: LeadEmailGenerationRequest) {
  const { data } = await apiClientDelegate.post<LeadEmailGenerationResponse>(
    `/api/delegates/leads/${id}/email-content/generate`,
    payload ?? {},
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS }
  );
  return data;
}

export async function generateLeadContent(id: string, payload: LeadContentGenerationRequest) {
  const { data } = await apiClientDelegate.post<LeadContentGenerationResponse>(
    `/api/delegates/leads/${id}/content/generate`,
    payload,
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS }
  );
  return data;
}

export async function updateLeadWorkflowStatus(
  id: string,
  workflowStatus: WorkflowStatus,
  comment?: string,
  dealAmountUsd?: string
) {
  const { data } = await apiClientDelegate.put<WorkflowStatusUpdateResponse>(
    `/api/delegates/leads/${id}/workflow-status`,
    { workflowStatus, comment, dealAmountUsd }
  );
  return data;
}

export async function getLeadWorkflowStatusHistory(id: string) {
  const { data } = await apiClientDelegate.get<WorkflowStatusHistoryResponse>(
    `/api/delegates/leads/${id}/workflow-status-history`
  );
  return data;
}

export async function getLeadOwnerHistory(id: string) {
  const { data } = await apiClientDelegate.get<LeadOwnerHistoryResponse>(
    `/api/delegates/leads/${id}/owner-history`
  );
  return data;
}

export async function approveAllCampaign(id: string) {
  const { data } = await apiClientDelegate.put(
    `/api/delegates/campaigns/${id}/approve-all`
  );
  return data;
}

export async function startOutreach(id: string) {
  const { data } = await apiClientDelegate.post(
    `/api/delegates/campaigns/${id}/start-outreach`
  );
  return data;
}

export function exportCampaignCsvUrl(id: string) {
  return `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/delegates/campaigns/${id}/export`;
}

export async function stopCampaign(id: string) {
  const { data } = await apiClientDelegate.post(
    `/api/delegates/campaigns/${id}/stop`
  );
  return data as StopCampaignResponse;
}

export async function cancelCampaignContentGenerationJob(campaignId: string, jobId: string) {
  const { data } = await apiClientDelegate.post<CancelContentGenerationJobResponse>(
    `/api/delegates/campaigns/${campaignId}/content/jobs/${jobId}/cancel`
  );
  return data;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function getDetailMessage(data: unknown, fallback: string) {
  const detail = asRecord(data)?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function getApiErrorMessage(detail: unknown, fallback: string) {
  if (typeof detail === "string") return detail;
  const message = asRecord(detail)?.message;
  return typeof message === "string" ? message : fallback;
}

function createApiActionError(status: number, detail: unknown, fallback: string) {
  const error = new Error(getApiErrorMessage(detail, fallback)) as Error & {
    status?: number;
    detail?: unknown;
  };
  error.status = status;
  error.detail = detail;
  return error;
}

export async function deleteCampaign(id: string) {
  const response = await apiClientDelegate.delete(`/api/delegates/campaigns/${id}`, {
    validateStatus: () => true,
  });

  const data = response.data;
  const detail = asRecord(asRecord(data)?.detail);

  if (response.status === 409 && detail?.code === "campaign_delete_blocked") {
    return {
      ok: false,
      blocked: true,
      detail: detail as DeleteBlockedDetail,
    } satisfies DeleteCampaignResult;
  }

  if (response.status < 200 || response.status >= 300) {
    throw new Error(getDetailMessage(data, "Failed to delete campaign"));
  }

  return {
    ok: true,
    blocked: false,
    data: data as DeleteCampaignResponse,
  } satisfies DeleteCampaignResult;
}

export async function forceDeleteCampaign(id: string) {
  const response = await apiClientDelegate.post(
    `/api/delegates/campaigns/${id}/force-delete`,
    { confirm: true, mode: "force" },
    { validateStatus: () => true }
  );

  const data = response.data;

  if (response.status < 200 || response.status >= 300) {
    throw createApiActionError(
      response.status,
      asRecord(data)?.detail ?? data,
      "Force delete failed"
    );
  }

  return data as ForceDeleteCampaignResponse;
}

export async function sendAllCampaignLeads(payload: SendAllCampaignRequest) {
  const { campaignId, channels = "both", file } = payload;
  const query = new URLSearchParams();
  query.set("channels", channels);

  const formData = new FormData();
  if (file) {
    const filename =
      typeof File !== "undefined" && file instanceof File && file.name
        ? file.name
        : "attachment";
    formData.append("file", file, filename);
  }

  const { data } = await apiClientDelegate.post<SendAllCampaignResponse>(
    `/api/delegates/campaigns/${campaignId}/send-all?${query.toString()}`,
    formData
  );
  return data;
}

export async function uploadCampaignCommonAttachment(campaignId: string, file: File | Blob) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClientDelegate.post<UploadCommonAttachmentResponse>(
    `/api/delegates/campaigns/${campaignId}/upload-common-attachment`,
    formData
  );
  return data;
}

export async function approveSelectedCampaignLeads(payload: ApproveSelectedLeadsRequest) {
  const { campaignId, leadIds } = payload;
  const { data } = await apiClientDelegate.post<ApproveSelectedLeadsResponse>(
    `/api/delegates/campaigns/${campaignId}/approve-selected-leads`,
    leadIds
  );
  return data;
}

export async function generateSelectedCampaignLeadContent(payload: GenerateSelectedLeadContentRequest) {
  const { campaignId, leadIds, feedback, signal } = payload;
  const { data } = await apiClientDelegate.post<GenerateSelectedLeadContentResponse>(
    `/api/delegates/campaigns/${campaignId}/content/generate-selected`,
    { leadIds, feedback },
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS, signal }
  );
  return data;
}

export async function generateCampaignLeadContent(payload: GenerateCampaignLeadContentRequest) {
  const { campaignId, leadIds, feedback, signal } = payload;
  const { data } = await apiClientDelegate.post<GenerateSelectedLeadContentResponse>(
    `/api/delegates/campaigns/${campaignId}/content/generate`,
    { leadIds, feedback },
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS, signal }
  );
  return data;
}

export async function resetSelectedCampaignLeadContent(payload: ResetSelectedLeadContentRequest) {
  const { campaignId, leadIds } = payload;
  const { data } = await apiClientDelegate.post<ResetSelectedLeadContentResponse>(
    `/api/delegates/campaigns/${campaignId}/content/reset-selected`,
    { leadIds }
  );
  return data;
}

export async function sendSelectedCampaignLeads(payload: SendSelectedLeadsRequest) {
  const { campaignId, leadIds, attachmentId, channel } = payload;
  const query = new URLSearchParams();
  if (attachmentId) query.set("attachment_id", attachmentId);
  const queryText = query.toString();
  const endpoint =
    channel === "email"
      ? "send-selected-email"
      : channel === "whatsapp"
        ? "send-selected-whatsapp"
        : "send-selected-leads";

  const { data } = await apiClientDelegate.post<SendSelectedLeadsResponse>(
    `/api/delegates/campaigns/${campaignId}/${endpoint}${queryText ? `?${queryText}` : ""}`,
    leadIds
  );
  return data;
}

export async function listWhatsAppOptOuts(params?: {
  limit?: number;
  activeOnly?: boolean;
}) {
  const { data } = await apiClientDelegate.get<ListWhatsAppOptOutsResponse>(
    "/api/marketing/opt-outs",
    {
      params: {
        limit: params?.limit,
        active_only:
          typeof params?.activeOnly === "boolean"
            ? params.activeOnly
            : undefined,
      },
    }
  );
  return data;
}

export async function uploadWhatsAppOptOutCsv(file: File | Blob) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClientDelegate.post<UploadWhatsAppOptOutCsvResponse>(
    "/api/marketing/opt-outs/upload",
    formData
  );
  return data;
}

export async function createWhatsAppOptOut(payload: CreateWhatsAppOptOutRequest) {
  const body = {
    phone: payload.phone?.trim() || undefined,
    email: payload.email?.trim() || undefined,
    leadId: payload.leadId?.trim() || undefined,
    reason: payload.reason?.trim() || undefined,
    source: payload.source?.trim() || undefined,
  };
  const { data } = await apiClientDelegate.post<CreateWhatsAppOptOutResponse>(
    "/api/marketing/opt-outs",
    body
  );
  return data;
}

export async function disableLeadWhatsApp(leadId: string, reason?: string) {
  const { data } = await apiClientDelegate.post<DisableLeadWhatsAppResponse>(
    `/api/leads/${leadId}/marketing/disable`,
    null,
    {
      params: reason?.trim() ? { reason: reason.trim() } : undefined,
    }
  );
  return data;
}

export async function listReplyNotifications(params?: {
  campaignId?: string;
  unreadOnly?: boolean;
  limit?: number;
}) {
  const { data } = await apiClientDelegate.get<{
    notifications?: Array<{
      id?: string;
      providerMessageId?: string | null;
      fromPhone?: string | null;
      contactName?: string | null;
      text?: string | null;
      receivedAt?: string;
    }>;
  }>("/api/whatsapp/notifications", {
    params: {
      limit: params?.limit,
      unread_only: params?.unreadOnly ? true : undefined,
    },
  });

  const replies: ReplyNotification[] = (data.notifications || []).map((n) => ({
    id: String(n.id || ""),
    campaignId: null,
    messageId: n.providerMessageId || null,
    channel: "whatsapp",
    text: String(n.text || ""),
    receivedAt: n.receivedAt || new Date().toISOString(),
    isRead: false,
    recipient: {
      leadId: null,
      leadName: n.contactName || null,
      title: null,
      company: null,
      email: null,
      phone: n.fromPhone || null,
      linkedinUrl: null,
    },
  }));

  return {
    replies,
    total: replies.length,
    unread: replies.length,
  };
}

export async function listMessageStatuses(params?: {
  campaignId?: string;
  leadId?: string;
  limit?: number;
}) {
  void params;
  return { statuses: [] as MessageStatus[] };
}

export async function markReplyAsRead(id: string) {
  return { id, isRead: true };
}

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 60000,
  headers: {
    ...getLocalDevNgrokHeaders(),
  },
});

api.interceptors.response.use(invalidateCampaignPagesAfterMutation);

api.interceptors.request.use((config) => {
  attachAuthToken(config);
  const url = config.url || "";
  if (!url.startsWith("/api/admin/playground/") && url.startsWith("/api/") && !url.startsWith("/api/delegates/")) {
    config.url = url.replace(/^\/api\//, "/api/delegates/");
  }
  return scopePlaygroundRequest(config);
});

apiClientDelegate.interceptors.request.use(scopePlaygroundRequest);
