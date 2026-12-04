import { scopePlaygroundRequest } from "@/lib/playgroundScope";
import axios, { type AxiosInstance } from "axios";
import { apiClient } from "./apiClient";
import { invalidateCampaignPagesAfterMutation } from "./campaignPageCache";
import { attachAuthToken, downloadProtectedFile, getAuthHeader } from "@/lib/auth";
import { getLocalDevNgrokHeaders } from "@/lib/devNgrok";
import type { DepartmentOption } from "@/lib/dashboardLeadApi";

const LEAD_CONTENT_GENERATION_TIMEOUT_MS = 180000;


export type DashboardStats = {
  activeCampaigns: number;
  totalLeads: number;
  pendingReview: number;
  leadsContacted: number;
};

export type DashboardLeadInventoryDepartment = {
  rawLeads: number;
  uniqueLeads: number;
};

export type DashboardLeadInventoryItem = {
  canonicalEventKey: string;
  canonicalEventName: string;
  eventRegistryId?: string | null;
  rawLeads: number;
  uniqueLeads: number;
  duplicateLeads: number;
  departments: Record<"sales" | "delegate_sales" | "delegate" | "production", DashboardLeadInventoryDepartment>;
};

export type DashboardLeadInventory = {
  totals: {
    rawLeads: number;
    uniqueLeads: number;
    duplicateLeads: number;
    eventUniqueLeads: number;
    crossEventRepeats: number;
    eventCount: number;
  };
  items: DashboardLeadInventoryItem[];
  departmentOptions?: DepartmentOption[];
  counting: {
    uniqueIdentity: string;
    departmentScope: string;
  };
  generatedAt?: string | null;
};

export type DashboardOutreachTrackingItem = {
  campaignId: string;
  campaignName: string;
  sentEmailCount: number;
  contactedLeadCount: number;
  initialEmailCount: number;
  followUpEmailCount: number;
  firstFollowUpEmailCount: number;
  secondFollowUpEmailCount: number;
  thirdFollowUpEmailCount: number;
  finalFollowUpEmailCount: number;
};

export type DashboardOutreachTracking = {
  date?: string | null;
  startDate: string;
  endDate: string;
  timezone: string;
  totals: {
    campaignCount: number;
    sentEmailCount: number;
    contactedLeadCount: number;
    initialEmailCount: number;
    followUpEmailCount: number;
    firstFollowUpEmailCount: number;
    secondFollowUpEmailCount: number;
    thirdFollowUpEmailCount: number;
    finalFollowUpEmailCount: number;
  };
  dailyActivity: Array<{
    date: string;
    sentEmailCount: number;
    contactedLeadCount: number;
    campaignCount: number;
    followUpEmailCount: number;
  }>;
  items: DashboardOutreachTrackingItem[];
  events?: Array<{
    canonicalEventKey: string;
    canonicalEventName: string;
    totals: DashboardOutreachTracking["totals"];
    dailyActivity: DashboardOutreachTracking["dailyActivity"];
    items: DashboardOutreachTrackingItem[];
  }>;
  generatedAt?: string | null;
};

export type DashboardPersonalStatsItem = {
  event: EventSummaryItem;
  statusCounts: Record<string, number>;
};

export type DashboardPeriod = "daily" | "weekly" | "monthly" | "yearly";

export type DashboardPersonalSummary = {
  pipeline?: string;
  period?: DashboardPeriod;
  date?: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  generatedAt?: string | null;
  statuses: WorkflowStatusDefinitionItem[];
  items: DashboardPersonalStatsItem[];
};

export type DashboardKpiRunner = {
  id: string;
  name: string;
  initials: string;
  username?: string;
  fullName?: string;
  avatarUrl?: string | null;
  avatarStorageObjectId?: string | null;
  proposalCount: number;
};

export type DashboardKpiLeaderboard = {
  pipeline?: string;
  period?: DashboardPeriod;
  date?: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  generatedAt?: string | null;
  runners: DashboardKpiRunner[];
};

export type RecentCampaign = {
  id: string;
  name: string;
  eventRegistryId?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  leadsCount: number;
  status: string;
  campaignType?: CampaignType;
  manualUpload?: boolean;
  campaignSource?: string | null;
  createdByUserId?: string | null;
  createdByUsername?: string | null;
  createdByUserDisplayName?: string | null;
};

export type CampaignType = "manual_upload" | "generated";

export type CampaignListItem = {
  id: string;
  name: string;
  icpPreview: string;
  info?: CampaignInfo | null;
  eventRegistryId?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  status: string;
  campaignType?: CampaignType;
  campaignKind?: import("./campaignNavigation").CampaignKind;
  manualUpload?: boolean;
  campaignSource?: string | null;
  createdByUserId?: string | null;
  createdByUsername?: string | null;
  createdByUserDisplayName?: string | null;
  category?: string | null;
  location?: string | null;
  date?: string | null;
  progress: number;
  totalLeads: number;
  toApprove: number;
  contentGenerationJob?: ContentGenerationJob | null;
  createdAt: string;
};

export type ContentGenerationJob = {
  id: string;
  type: string;
  state: string;
  pct: number;
  step?: string | null;
  message?: string | null;
  cancelRequested?: boolean;
  pauseRequested?: boolean;
  budgetExhausted?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  finishedAt?: string | null;
};

export type CampaignListParams = {
  campaignKind?: import("./campaignNavigation").CampaignKind;
  eventRegistryId?: string;
  eventYear?: number;
  eventDateFrom?: string;
  eventDateTo?: string;
  createdDate?: string;
  status?: string;
  limit?: number;
  offset?: number;
  search?: string;
  category?: string;
  categories?: string[];
  date?: string;
  timezone?: string;
  includeCategories?: boolean;
};

export type CampaignListResponse = {
  campaigns: CampaignListItem[];
  total: number;
  hasMore: boolean;
  campaignKind?: import("./campaignNavigation").CampaignKind;
  categories?: string[];
};

export type CampaignDetail = {
  id: string;
  name: string;
  icpPreview: string;
  eventRegistryId?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  status: string;
  campaignType?: CampaignType;
  campaignKind?: import("./campaignNavigation").CampaignKind;
  manualUpload?: boolean;
  campaignSource?: string | null;
  createdByUserId?: string | null;
  createdByUsername?: string | null;
  createdByUserDisplayName?: string | null;
  category?: string | null;
  location?: string | null;
  date?: string | null;
  createdAt: string;
  stats: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suppressed: number;
    sendableApproved: number;
  };
};

export type CreateCampaignRequest = {
  icp: string;
  name?: string;
  location?: string;
  date?: string;
  category?: string;
  eventRegistryId?: string;
};

export type CreateCampaignResponse = {
  id: string;
  name: string;
  icpPreview: string;
  eventRegistryId?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  status: string;
  campaignType?: CampaignType;
  campaignKind?: import("./campaignNavigation").CampaignKind;
  manualUpload?: boolean;
  campaignSource?: string | null;
  createdByUserId?: string | null;
  createdByUsername?: string | null;
  createdByUserDisplayName?: string | null;
  progress: number;
  createdAt: string;
};

export type CampaignImportSummary = {
  fileName: string;
  importedLeads: number;
  companies: number;
  invalidRows: number;
  duplicatesCollapsed: number;
  duplicateLeads?: number;
  newLeads?: number;
  duplicates?: LeadUploadDuplicate[];
  rejectedRows: number;
  categoryCounts?: { category: string; count: number }[];
  categories?: { name: string; rows: number; validRows: number; invalidRows: number }[];
};

export type UploadCampaignRequest = {
  name: string;
  location?: string;
  category?: string;
  date?: string;
  icp?: string;
  eventRegistryId?: string;
  leadType: import("@/lib/leads/leadTypes").LeadType;
  leadSheet: File | Blob;
};

export type RoundtableUploadRequest = Pick<UploadCampaignRequest, "category" | "icp" | "leadType" | "leadSheet"> & {
  campaignKind: "roundtable";
};

export type UploadCampaignResponse = CreateCampaignResponse & {
  importSummary: CampaignImportSummary;
  campaignIds?: string[];
  createdCampaigns?: Array<CreateCampaignResponse & { category?: string | null; importSummary: CampaignImportSummary }>;
};

export type LeadTemplateCategorySummary = {
  name: string;
  rows: number;
  validRows: number;
  invalidRows: number;
};

export type LeadTemplateValidationResponse = {
  ok: boolean;
  fileName: string;
  sheetCount: number;
  rawRows: number;
  importRows: number;
  invalidRows: number;
  duplicatesCollapsed: number;
  duplicateLeads?: number;
  newLeads?: number;
  duplicates?: LeadUploadDuplicate[];
  invalidReasons: string[];
  categories: LeadTemplateCategorySummary[];
  categoryCounts: { category: string; count: number }[];
  expectedHeaders: string[];
};

export type EmailTemplateContentSource = "template" | "generated" | "manual" | "empty" | "unknown";

export type CampaignEmailTemplate = {
  id: string;
  campaignId: string;
  emailSubject: string;
  emailBody: string;
  uploadedByUserId?: string | null;
  isActive: boolean;
  meta: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type CampaignEmailTemplatePayload = {
  emailSubject: string;
  emailBody: string;
};

export type CampaignEmailTemplateFallbackDrafts = {
  created: number;
  updated: number;
  skipped: number;
  templateId?: string | null;
};

export type CampaignEmailTemplateDeleteFallbackDrafts = {
  deleted: number;
  deletedQueueRows: number;
};

export type CampaignEmailTemplateResponse = {
  ok: boolean;
  campaignId: string;
  template: CampaignEmailTemplate | null;
};

export type CampaignEmailTemplateSaveResponse = CampaignEmailTemplateResponse & {
  fallbackDrafts: CampaignEmailTemplateFallbackDrafts;
};

export type CampaignEmailTemplateDeleteResponse = {
  ok: boolean;
  campaignId: string;
  deleted: boolean;
  fallbackDrafts?: CampaignEmailTemplateDeleteFallbackDrafts;
};

export type SendAllCampaignChannels = "email" | "whatsapp" | "both";
export type OutreachRequestChannel = "email" | "whatsapp";
export type RequestedOutreachChannels = OutreachRequestChannel[];

export type SendAllCampaignRequest = {
  campaignId: string;
  leadIds?: string[];
  channels?: SendAllCampaignChannels;
  file?: File | Blob;
};

export type SendAllCampaignResponse = {
  ok: boolean;
  campaignId: string;
  pendingFound: number;
  approved: number;
  suppressedOptOut: number;
  skippedNoChannel?: number;
  queuedEmail: number;
  queuedWhatsapp: number;
  attachmentsCreated?: number;
  attachmentOriginalName?: string | null;
  requestedChannels?: RequestedOutreachChannels;
  message: string;
};

export type StopCampaignResponse = {
  campaignId: string;
  status: "cancelled";
  message: string;
};

export type DeleteCampaignResponse = {
  campaignId: string;
  status: "deleted";
  message: string;
  deleteReady: true;
};

export type ForceDeleteCampaignResponse = {
  campaignId: string;
  status: "deleted";
  forced: true;
  message: string;
  preparation: {
    cancelledJobs: number;
    failedQueueItems: number;
    progressCleaned: boolean;
  };
};

export type DeleteBlocker = {
  code:
    | "campaign_not_terminal"
    | "progress_running"
    | "content_generation_active"
    | "profile_batch_active"
    | "jobs_active"
    | "send_queue_active";
  message: string;
  status?: string;
  count?: number;
};

export type DeleteBlockedDetail = {
  code: "campaign_delete_blocked";
  message: string;
  campaignId: string;
  status: string;
  deleteReady: false;
  blockers: DeleteBlocker[];
  checks: {
    progressStatus: string;
    doneTotal: number;
    targetTotal: number;
    contentInProgress: boolean;
    batchInProgress: boolean;
    stopRequested: boolean;
    activeJobCount: number;
    activeSendQueueCount: number;
  };
  nextAction: string;
};

export type DeleteCampaignResult =
  | {
      ok: true;
      blocked: false;
      data: DeleteCampaignResponse;
    }
  | {
      ok: false;
      blocked: true;
      detail: DeleteBlockedDetail;
    };

export type UploadCommonAttachmentResponse = {
  message: string;
  attachment_id: string;
};

export type ApproveSelectedLeadsRequest = {
  campaignId: string;
  leadIds: string[];
};

export type ApproveSelectedLeadsResponse = {
  message: string;
  approvedLeadIds?: string[];
  suppressedLeadIds?: string[];
  approvedCount?: number;
  suppressedCount?: number;
};

export type GenerateSelectedLeadContentRequest = {
  campaignId: string;
  leadIds: string[];
  feedback?: string;
  signal?: AbortSignal;
};

export type GenerateCampaignLeadContentRequest = {
  campaignId: string;
  leadIds?: string[];
  feedback?: string;
  signal?: AbortSignal;
};

export type GenerateSelectedLeadContentResponse = {
  message: string;
  campaignId: string;
  requestedCount: number;
  generatedCount: number;
  generatedLeadIds: string[];
  suppressedCount: number;
  suppressedLeadIds: string[];
  missingLeadIds?: string[];
  failedCount: number;
  failed?: Array<{
    leadId: string;
    error: string;
    stage?: string;
    status?: string;
    details?: string[];
    metrics?: Array<{ label: string; actual: string; expected: string; status?: string }>;
  }>;
  generationMode?: string | null;
  queued?: boolean;
  reusedActiveRun?: boolean;
  state?: string;
  jobId?: string | null;
  taskId?: string | null;
  queue?: string | null;
  batchSize?: number;
  totalBatches?: number;
};

export type CancelContentGenerationJobResponse = {
  ok: boolean;
  campaignId: string;
  jobId: string;
  status: string;
  state?: string | null;
};

export type ResetSelectedLeadContentRequest = {
  campaignId: string;
  leadIds: string[];
};

export type ResetLeadContentResponse = {
  id: string;
  draftId?: string | null;
  draftStatus?: string | null;
  draftMeta?: Record<string, unknown> | null;
  contentEmailSubject: string | null;
  contentEmail: string | null;
  contentLinkedin: string | null;
  contentWhatsapp: string | null;
  contentSource?: string | null;
  templateFallback?: boolean | null;
  approvalStatus?: string | null;
  reviewStatus?: string | null;
  isSuppressed?: boolean | null;
  suppression?: SuppressionMeta | null;
  contactReadOnly?: boolean | null;
  sendable?: boolean | null;
  channelCapabilities?: ChannelCapabilities | null;
  updatedAt?: string | null;
};

export type ResetSelectedLeadContentResponse = {
  message: string;
  campaignId: string;
  requestedCount: number;
  resetCount: number;
  resetLeadIds: string[];
  leads: ResetLeadContentResponse[];
  missingLeadIds?: string[];
  failedCount: number;
  failed?: Array<{
    leadId: string;
    error: string;
    stage?: string;
    status?: string;
    details?: string[];
    metrics?: Array<{ label: string; actual: string; expected: string; status?: string }>;
  }>;
};

export type SendSelectedLeadsRequest = {
  campaignId: string;
  leadIds: string[];
  attachmentId?: string;
  channel?: OutreachRequestChannel;
};

export type SendSelectedLeadsResponse = {
  message: string;
  queuedLeads?: number;
  queuedEmail?: number;
  queuedWhatsapp?: number;
  suppressedOptOut?: number;
  skippedNoChannel?: number;
  requestedChannels?: RequestedOutreachChannels;
};

export type LeadAttachment = {
  id: string;
  name: string;
  url?: string | null;
  mime?: string | null;
  sizeBytes?: number | null;
  channel?: string | null;
};

export type ChannelCapability = {
  sendable?: boolean;
  attachmentsSupported?: boolean;
  delivery?: string | null;
  usesDraftContent?: boolean;
  requiresApprovedDraft?: boolean;
  mode?: string | null;
  enabled?: boolean;
  templateConfigured?: boolean;
  campaignConfigured?: boolean;
};

export type ChannelCapabilities = {
  email?: ChannelCapability | null;
  whatsapp?: ChannelCapability | null;
  linkedin?: ChannelCapability | null;
};

export type SuppressionMeta = {
  active?: boolean;
  scope?: string | null;
  matchedBy?: string | null;
  source?: string | null;
  reason?: string | null;
  provider?: string | null;
  phoneE164?: string | null;
  email?: string | null;
  personId?: string | null;
  campaignId?: string | null;
  identifiers?: Record<string, unknown> | null;
  legacy?: boolean;
};

export type OutreachDepartment = "sales" | "delegate" | "production";
export type MailWebhookDepartment = OutreachDepartment | "status-outreach";

export type DepartmentMailWebhook = {
  id: string;
  campaignPurpose?: "normal" | "playground";
  department: MailWebhookDepartment;
  departmentLabel: string;
  name: string;
  senderEmail?: string | null;
  webhookUrlMasked: string;
  isActive: boolean;
  selectionCount: number;
  lastSelectedAt: string | null;
  source: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DepartmentMailWebhookDepartmentSummary = {
  value: MailWebhookDepartment;
  label: string;
  webhookCount: number;
  activeWebhookCount: number;
  suggestedWebhookName: string;
};

export type ListDepartmentMailWebhooksResponse = {
  ok: boolean;
  departments: DepartmentMailWebhookDepartmentSummary[];
  items: DepartmentMailWebhook[];
};

export type CreateDepartmentMailWebhookRequest = {
  department: MailWebhookDepartment;
  name: string;
  webhookUrl: string;
  isActive: boolean;
  senderEmail?: string;
};

export type UpdateDepartmentMailWebhookRequest = {
  department?: MailWebhookDepartment;
  name?: string;
  webhookUrl?: string;
  isActive?: boolean;
  senderEmail?: string;
};

export type DepartmentMailWebhookMutationResponse = {
  ok: boolean;
  webhook: DepartmentMailWebhook;
};

export type DeleteDepartmentMailWebhookResponse = DepartmentMailWebhookMutationResponse & {
  deleted: boolean;
};

export type WhatsAppOptOutItem = {
  id: string;
  scope?: string | null;
  identityType?: string | null;
  identityValue?: string | null;
  phoneE164?: string | null;
  email?: string | null;
  isActive: boolean;
  source: string | null;
  reason: string | null;
  provider: string | null;
  personId: string | null;
  campaignId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ListWhatsAppOptOutsResponse = {
  ok: boolean;
  items: WhatsAppOptOutItem[];
};

export type UploadWhatsAppOptOutCsvResponse = {
  ok: boolean;
  filename: string;
  totalRows: number;
  phoneRows: number;
  emailRows: number;
  effectiveRows: number;
  created: number;
  updated: number;
  invalid: number;
};

export type CreateWhatsAppOptOutRequest = {
  phone?: string;
  email?: string;
  leadId?: string;
  reason?: string;
  source?: string;
};

export type CreateWhatsAppOptOutResponse = {
  ok: boolean;
  created: boolean;
  suppressionId?: string;
  isActive: boolean;
  source: string;
  reason: string | null;
  phoneE164: string | null;
  email: string | null;
  personId: string | null;
  campaignId: string | null;
};

export type DisableLeadWhatsAppResponse = {
  ok: boolean;
  created: boolean;
  leadId: string;
  phoneE164: string | null;
  email: string | null;
  isActive: boolean;
  source: string;
  reason: string | null;
};

export type SendAdminLeadSmsResponse = {
  ok: boolean;
  leadId: string;
  campaignId?: string | null;
  draftId?: string | null;
  to?: string | null;
  provider: "twilio";
  providerMessageId?: string | null;
  providerStatus?: string | null;
  statusCode?: number;
  sentAt?: string | null;
};

export type CampaignInfo = {
  campaignId: string;
  name: string | null;
  location: string | null;
  category: string | null;
  date: string | null;
  heyreachCampaignId?: string | null;
  linkedinTemplateBody?: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CampaignInfoResponse = {
  campaignId: string;
  eventRegistryId?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  campaignType?: CampaignType;
  manualUpload?: boolean;
  campaignSource?: string | null;
  info: CampaignInfo;
};

export type WorkflowStatus = string;

export type LeadDepartmentTag = {
  department: string;
  label: string;
};

export type LeadOwnerSummary = {
  ownerType: "system" | "user" | string;
  ownerUserId?: string | null;
  ownerUsername?: string | null;
  ownerDisplayName?: string | null;
  ownerFirstName?: string | null;
  label: string;
};

export type LeadOriginHistoryItem = {
  sequence: number;
  isFirst?: boolean;
  eventId?: string | null;
  eventType?: "lead_source_recorded" | "lead_profile_updated" | string;
  sourceSequence?: number | null;
  personId?: string | null;
  icpRunId?: string | null;
  department: string;
  departmentLabel?: string | null;
  sourceType: string;
  ownerUserId?: string | null;
  ownerUsername?: string | null;
  ownerDisplayName?: string | null;
  ownerFirstName?: string | null;
  ownerLabel: string;
  actorUserId?: string | null;
  actorUsername?: string | null;
  actorDisplayName?: string | null;
  actorFirstName?: string | null;
  actorLabel?: string | null;
  occurredAt?: string | null;
  editVersion?: number | null;
  changedFields?: string[];
  fieldChanges?: Array<{
    field: string;
    oldValue?: string | null;
    newValue?: string | null;
  }>;
  sourceEmail?: string | null;
  sourcePhone?: string | null;
  sourceLinkedinUrl?: string | null;
  sourceCompanyUrl?: string | null;
  leadType?: import("@/lib/leads/leadTypes").LeadType | null;
  leadTypeLabel?: string | null;
  isMediaPartner?: boolean;
  leadRequestId?: string | null;
  leadRequestEventName?: string | null;
  leadRequestUploadedByDisplayName?: string | null;
};

export type LeadOriginSource = {
  sourceType: string;
  ownerUserId?: string | null;
  ownerUsername?: string | null;
  ownerDisplayName?: string | null;
  ownerFirstName?: string | null;
  department?: string | null;
  departmentLabel?: string | null;
  firstOwnedAt?: string | null;
  occurrenceCount?: number | null;
  label?: string | null;
  leadType?: import("@/lib/leads/leadTypes").LeadType | null;
  leadTypeLabel?: string | null;
  isMediaPartner?: boolean;
};

export type LeadUploadDuplicate = {
  leadIdentityKey: string;
  rowNumber: number;
  employeeName?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  departments: string[];
  departmentTags: LeadDepartmentTag[];
  owners: LeadOwnerSummary[];
  originSources: LeadOriginSource[];
  originHistory: LeadOriginHistoryItem[];
  existingOccurrenceCount: number;
  nextOwnerSequence: number;
  uploadOwner?: {
    ownerUserId?: string | null;
    ownerUsername?: string | null;
    ownerDisplayName?: string | null;
    ownerFirstName?: string | null;
    department?: string | null;
  } | null;
  message: string;
};

export type LeadOwnerHistoryResponse = {
  id: string;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  departments: string[];
  departmentTags: LeadDepartmentTag[];
  owners: LeadOwnerSummary[];
  originSources: LeadOriginSource[];
  history: LeadOriginHistoryItem[];
  total: number;
};

export type LeadItem = {
  id: string;
  campaignId?: string | null;
  batchId: string;
  employeeName: string;
  title: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  phone2?: string | null;
  linkedinUrl: string | null;
  companyUrl: string | null;
  category?: string | null;
  contentEmailSubject: string | null;
  contentEmail: string | null;
  contentLinkedin: string | null;
  contentWhatsapp: string | null;
  draftId?: string | null;
  draftStatus?: string | null;
  draftMeta?: Record<string, unknown> | null;
  eventName?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
  leadIdentityKey?: string | null;
  workflowStatus?: WorkflowStatus | null;
  workflowStatusLabel?: string | null;
  workflowComment?: string | null;
  workflowCommentUpdatedAt?: string | null;
  workflowCommentUpdatedByUserId?: string | null;
  workflowCommentUpdatedByUsername?: string | null;
  workflowCommentUpdatedByUserDisplayName?: string | null;
  workflowCommentHistoryCount?: number | null;
  hostIcpRunId?: string | null;
  isManualLead?: boolean | null;
  manualLeadAddedByUserId?: string | null;
  manualLeadAddedByUsername?: string | null;
  manualLeadAddedAt?: string | null;
  originSources?: LeadOriginSource[];
  reviewStatus?: string | null;
  approvalStatus: "pending" | "approved" | "rejected" | "suppressed";
  outreachStatus?: string | Record<string, unknown> | null;
  isSuppressed?: boolean;
  suppression?: SuppressionMeta | null;
  contactReadOnly?: boolean;
  sendable?: boolean;
  channelCapabilities?: ChannelCapabilities | null;
  emailAttachments?: LeadAttachment[];
  whatsappAttachments?: LeadAttachment[];
  contentSource?: EmailTemplateContentSource | string | null;
  templateFallback?: boolean | null;
  leadEditVersion?: number | null;
  leadPermissions?: MyLeadEditPermissions | null;
};

export type MyLeadEditPermissions = {
  canEdit: boolean;
  canDelete: boolean;
};

export type MyLeadUpdateRequest = {
  expectedVersion: number;
  fullName?: string;
  title?: string;
  companyName?: string;
  companyUrl?: string;
  email?: string;
  phone?: string;
  phone2?: string;
  linkedinUrl?: string;
  category?: string;
};

export type MyLeadUpdateResponse = {
  id: string;
  campaignId: string;
  employeeName: string;
  title?: string | null;
  company?: string | null;
  companyUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  phone2?: string | null;
  linkedinUrl?: string | null;
  category?: string | null;
  leadIdentityKey: string;
  previousLeadIdentityKey: string;
  leadEditVersion: number;
  leadPermissions: MyLeadEditPermissions;
  changedFields: string[];
  contentReviewRequired: boolean;
  updatedAt: string;
};

export type WorkflowStatusUpdateResponse = {
  id: string;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  workflowStatus: WorkflowStatus;
  workflowStatusLabel?: string | null;
  workflowComment?: string | null;
  workflowCommentUpdatedAt?: string | null;
  workflowCommentUpdatedByUserId?: string | null;
  workflowCommentUpdatedByUsername?: string | null;
  workflowCommentUpdatedByUserDisplayName?: string | null;
  workflowCommentHistoryCount: number;
  dealAmountUsd?: number | string | null;
  updatedAt?: string | null;
};

export type WorkflowStatusHistoryItem = {
  id: string;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  workflowStatus: WorkflowStatus;
  workflowStatusLabel?: string | null;
  comment?: string | null;
  updatedByUserId?: string | null;
  updatedByUsername?: string | null;
  updatedByUserDisplayName?: string | null;
  updatedByUserIsActive?: boolean | null;
  taskOwnerUserId?: string | null;
  taskOwnerUsername?: string | null;
  taskOwnerDisplayName?: string | null;
  taskOwnerIsActive?: boolean | null;
  isTakeoverExecution?: boolean | null;
  dealAmountUsd?: number | string | null;
  createdAt?: string | null;
};

export type WorkflowStatusHistoryResponse = {
  id: string;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  history: WorkflowStatusHistoryItem[];
  total: number;
};

export type EventSummaryItem = {
  canonicalEventKey: string;
  canonicalEventName: string;
  eventRegistryId?: string | null;
  logoStorageObjectId?: string | null;
  logoUrl?: string | null;
  location?: string | null;
  date?: string | null;
  leadCount: number;
  campaignCount: number;
  relatedCampaignNames: string[];
  hostIcpRunId?: string | null;
  categoryCounts?: EventLeadCategoryCount[];
  departments?: string[];
  departmentTags?: LeadDepartmentTag[];
  departmentCounts?: Array<{ department: string; label: string; count: number }>;
  leadGroups?: string[];
  leadGroupTags?: Array<{ leadGroup: string; label: string }>;
  leadGroupCounts?: Record<string, number>;
};

export type EventLeadCategoryCount = {
  category: string;
  count: number;
};

export type EventSummaryResponse = {
  events: EventSummaryItem[];
  total: number;
  filterLabel?: string;
  filterKey?: string;
  availableLeadGroups?: Array<{ leadGroup: string; value: string; label: string }>;
  availableDepartments?: Array<{ department: string; value: string; label: string }>;
};

export type EventLeadListItem = {
  id: string;
  eventName?: string | null;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  employeeName: string;
  title?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  phone2?: string | null;
  linkedinUrl?: string | null;
  companyUrl?: string | null;
  category?: string | null;
  workflowStatus: WorkflowStatus;
  workflowStatusLabel?: string | null;
  workflowComment?: string | null;
  workflowCommentUpdatedAt?: string | null;
  workflowCommentUpdatedByUserId?: string | null;
  workflowCommentUpdatedByUsername?: string | null;
  workflowCommentUpdatedByUserDisplayName?: string | null;
  workflowCommentHistoryCount?: number | null;
  isSuppressed?: boolean;
  suppression?: SuppressionMeta | null;
  contactReadOnly?: boolean;
  isManualLead?: boolean | null;
  manualLeadAddedByUserId?: string | null;
  manualLeadAddedByUsername?: string | null;
  manualLeadAddedAt?: string | null;
  primaryDepartment?: string | null;
  departments?: string[];
  departmentTags?: LeadDepartmentTag[];
  owners?: LeadOwnerSummary[];
  originSources?: LeadOriginSource[];
  originHistory?: LeadOriginHistoryItem[];
  ownershipCount?: number | null;
  leadEditVersion?: number | null;
  leadPermissions?: MyLeadEditPermissions | null;
  leadType?: import("@/lib/leads/leadTypes").LeadType | null;
  leadTypeLabel?: string | null;
  leadTypeTag?: { leadType: string; label: string } | null;
  isMediaPartner?: boolean;
  sourceTags?: Array<{ type?: string; value?: string; label: string }>;
};

export type LeadEmailGenerationRequest = {
  feedback?: string;
};

export type LeadContentPlatform = "email" | "whatsapp";

export type LeadContentGenerationRequest = {
  platform: LeadContentPlatform;
  feedback?: string;
};

export type LeadEmailGenerationResponse = {
  id: string;
  contentEmailSubject: string;
  contentEmail: string;
  contentSource?: string | null;
  persisted?: boolean;
  model?: string | null;
  feedbackApplied?: boolean;
  generatedAt?: string | null;
};

export type LeadContentGenerationResponse = {
  id: string;
  platform: LeadContentPlatform;
  contentEmailSubject?: string | null;
  contentEmail?: string | null;
  contentWhatsapp?: string | null;
  contentSource?: string | null;
  persisted?: boolean;
  model?: string | null;
  feedbackApplied?: boolean;
  generatedAt?: string | null;
  rag?: {
    mode?: string | null;
    eventKey?: string | null;
    category?: string | null;
    sources?: Array<Record<string, unknown>>;
  } | null;
};

export type EventDocumentType = "agenda" | "speaker_list" | "delegate_list";

export type EventDocumentItem = {
  id: string;
  eventRegistryId: string;
  documentType: EventDocumentType;
  eventKey?: string | null;
  eventName?: string | null;
  name: string;
  mime?: string | null;
  sizeBytes: number;
  downloadUrl?: string | null;
  uploadedByUserId?: string | null;
  uploadedByUsername?: string | null;
  createdAt?: string | null;
  isLatest?: boolean;
};

export type EventAgendaItem = EventDocumentItem;

export type EventAgendaListResponse = {
  event?: {
    id: string;
    eventKey: string;
    eventName: string;
    location?: string | null;
    date?: string | null;
    isActive?: boolean;
  } | null;
  latest?: EventAgendaItem | null;
  agendas: EventAgendaItem[];
  total: number;
};

export type EventAgendaUploadResponse = {
  event: NonNullable<EventAgendaListResponse["event"]>;
  agenda: EventAgendaItem;
};

export type EventAgendaDeleteResponse = {
  ok: boolean;
  agenda: EventAgendaItem;
  fileDeleted?: boolean;
};

export type EventDocumentListResponse = {
  event?: EventAgendaListResponse["event"];
  documentType: EventDocumentType;
  latest?: EventDocumentItem | null;
  documents: EventDocumentItem[];
  total: number;
};

export type EventDocumentUploadResponse = {
  event: NonNullable<EventDocumentListResponse["event"]>;
  document: EventDocumentItem;
};

export type EventDocumentDeleteResponse = {
  ok: boolean;
  document: EventDocumentItem;
  fileDeleted?: boolean;
};

export type EventLeadListParams = {
  signal?: AbortSignal;
  limit?: number;
  offset?: number;
  search?: string;
  department?: "sales" | "delegate" | "production";
  workflowStatus?: WorkflowStatus;
  category?: string;
  includeManual?: boolean;
  sort?: string;
  leadGroup?: import("@/lib/leads/leadTypes").LeadGroup;
};

export type EventLeadListResponse = {
  event: EventSummaryItem;
  items: EventLeadListItem[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  availableDepartments?: LeadDepartmentTag[];
  availableLeadGroups?: Array<{
    leadGroup: import("@/lib/leads/leadTypes").LeadGroup;
    value: import("@/lib/leads/leadTypes").LeadGroup;
    label: string;
  }>;
  filterLabel?: string;
  filterKey?: string;
};

export type GlobalLeadSearchParams = {
  limit?: number;
  offset?: number;
  search?: string;
  approvalStatus?: string;
  workflowStatus?: WorkflowStatus;
  canonicalEventKey?: string;
  campaignId?: string;
  hasEmail?: boolean;
  hasPhone?: boolean;
  hasLinkedin?: boolean;
  hasWebsite?: boolean;
  sortBy?: string;
  sortDir?: "asc" | "desc";
};

export type GlobalLeadSearchResponse = {
  items: LeadItem[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

export type NizoAiMention = {
  id: string;
  type: "lead" | "event" | "campaign" | "doc";
  label?: string | null;
  description?: string | null;
};

export type NizoAiChatRequest = {
  message: string;
  sessionId?: string | null;
  mentions?: NizoAiMention[];
};

export type NizoAiSource = {
  documentId?: string | null;
  chunkId?: string | null;
  title?: string | null;
  documentType?: string | null;
  fileName?: string | null;
  pageNumber?: number | null;
  heading?: string | null;
  score?: number | null;
};

export type NizoAiLeadContext = {
  id: string;
  name?: string | null;
  title?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  companyUrl?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  canonicalEventKey?: string | null;
  canonicalEventName?: string | null;
};


export type NizoAiLeadSearchItem = NizoAiMention & {
  type: "lead";
  name?: string | null;
  title?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  companyUrl?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  canonicalEventName?: string | null;
  matchReason?: string | null;
};

export type NizoAiLeadSearchResult = {
  query?: string | null;
  total: number;
  limit: number;
  offset?: number;
  items: NizoAiLeadSearchItem[];
};

export type NizoAiChatResponse = {
  mode?: "chat" | "lead_search";
  sessionId: string;
  answer: string;
  sources: NizoAiSource[];
  leadContext: NizoAiLeadContext[];
  leadSearch?: NizoAiLeadSearchResult | null;
};

export type NizoAiMentionSearchResponse = {
  items: NizoAiMention[];
  total: number;
};

export type NizoAiKnowledgeCollection = {
  value: string;
  label: string;
};

export type NizoAiKnowledgeDocument = {
  id: string;
  title: string;
  sourceType?: string | null;
  documentType: string;
  fileName: string;
  storagePath?: string | null;
  contentHash?: string | null;
  pipelineScope: string;
  status: string;
  error?: string | null;
  meta?: Record<string, unknown>;
  createdByUserId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  chunkCount?: number;
  sizeBytes?: number;
};

export type NizoAiKnowledgeListResponse = {
  documents: NizoAiKnowledgeDocument[];
  total: number;
  limit: number;
  offset: number;
  collections?: NizoAiKnowledgeCollection[];
};

export type NizoAiKnowledgeUploadParams = {
  file: File;
  scope?: string;
  documentType?: string;
  eventKey?: string;
  category?: string;
};

export type WorkflowStatusDefinitionItem = {
  id: string;
  ownerUserId?: string | null;
  pipeline?: string | null;
  statusKey: string;
  label: string;
  isSystemDefault: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type WorkflowStatusDefinitionsResponse = {
  statuses: WorkflowStatusDefinitionItem[];
  total: number;
};

export type EventLeadCreateRequest = {
  eventRegistryId?: string;
  fullName: string;
  category: string;
  title: string;
  companyName?: string;
  companyUrl?: string;
  email?: string;
  phone?: string;
  phone2?: string;
  linkedinUrl?: string;
};

export type EventLeadCreateResponse = {
  id: string;
  hostIcpRunId?: string | null;
  canonicalEventKey: string;
  canonicalEventName: string;
  leadIdentityKey: string;
  workflowStatus: WorkflowStatus;
  workflowStatusLabel?: string | null;
  employeeName: string;
  title?: string | null;
  company?: string | null;
  companyUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  phone2?: string | null;
  linkedinUrl?: string | null;
  isManualLead?: boolean | null;
  manualLeadAddedByUserId?: string | null;
  manualLeadAddedByUsername?: string | null;
  manualLeadAddedAt?: string | null;
  duplicate?: boolean;
  existingOccurrenceCount?: number | null;
  sourceSequence?: number | null;
  departments?: string[];
  departmentTags?: LeadDepartmentTag[];
  owners?: LeadOwnerSummary[];
  originSources?: LeadOriginSource[];
  originHistory?: LeadOriginHistoryItem[];
  ownershipCount?: number | null;
};

export type MessageChannel = "email" | "whatsapp" | "linkedin" | "other";

export type MessageDeliveryStatus =
  | "pending"
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "failed"
  | "replied";

export type MessageRecipient = {
  leadId: string | null;
  leadName: string | null;
  title: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
};

export type ReplyNotification = {
  id: string;
  campaignId: string | null;
  messageId: string | null;
  channel: MessageChannel | string;
  text: string;
  receivedAt: string;
  isRead: boolean;
  recipient: MessageRecipient;
};

export type MessageStatus = {
  id: string;
  campaignId: string | null;
  leadId: string | null;
  channel: MessageChannel | string;
  status: MessageDeliveryStatus | string;
  sentAt: string | null;
  deliveredAt: string | null;
  repliedAt: string | null;
  failedReason: string | null;
};

export type WhatsAppInbound = {
  id: string;
  providerMessageId: string | null;
  fromPhone: string | null;
  contactName: string | null;
  messageType: string | null;
  text: string | null;
  contextMessageId: string | null;
  sendQueueId: string | null;
  personId: string | null;
  receivedAt: string;
};

export type WhatsAppMessagesResponse = {
  ok?: boolean;
  personId?: string;
  messages: WhatsAppInbound[];
  nextSince: string | null;
};

export type WhatsAppNotificationsResponse = {
  ok?: boolean;
  notifications: WhatsAppInbound[];
};

type FetchMessagesParams = {
  personId: string;
  since?: string | null;
  limit?: number;
};

type StartWhatsAppPollingOptions = {
  onPollSuccess?: (data: WhatsAppMessagesResponse) => void;
  onError?: (error: unknown) => void;
};

function getWhatsAppBaseUrl() {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim();
  if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  return base.replace(/\/+$/, "");
}

function getWhatsAppHeaders() {
  const headers: Record<string, string> = {};
  Object.assign(headers, getAuthHeader());
  Object.assign(headers, getLocalDevNgrokHeaders());
  return headers;
}

export async function getDashboardStats() {
  const { data } = await apiClient.get<DashboardStats>("/api/dashboard/stats");
  return data;
}

export async function getDashboardLeadInventory() {
  const { data } = await apiClient.get<DashboardLeadInventory>("/api/dashboard/lead-inventory");
  return {
    ...data,
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export async function getDashboardOutreachTracking(params: {
  date?: string;
  startDate?: string;
  endDate?: string;
  timezone: string;
}) {
  const { data } = await apiClient.get<DashboardOutreachTracking>("/api/dashboard/outreach-tracking", {
    params,
  });
  return {
    ...data,
    dailyActivity: Array.isArray(data.dailyActivity) ? data.dailyActivity : [],
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export async function getDashboardPersonalSummary(params?: { date?: string; period?: DashboardPeriod }) {
  const { data } = await apiClient.get<DashboardPersonalSummary>("/api/dashboard/personal-summary", {
    params: { date: params?.date, period: params?.period },
  });
  return {
    ...data,
    statuses: Array.isArray(data.statuses) ? data.statuses : [],
    items: Array.isArray(data.items) ? data.items : [],
  };
}

export async function getDashboardKpiLeaderboard(params?: { date?: string; period?: DashboardPeriod }) {
  const { data } = await apiClient.get<DashboardKpiLeaderboard>("/api/dashboard/kpi-leaderboard", {
    params: { date: params?.date, period: params?.period },
  });
  return {
    ...data,
    runners: Array.isArray(data.runners) ? data.runners : [],
  };
}

export async function getDashboardDistribution() {
  const { data } = await apiClient.get("/api/dashboard/distribution");
  return data as { total: number; contacted: number; pending: number; other: number };
}

export async function getRecentCampaigns(limit?: number) {
  const params = typeof limit === "number" ? { limit } : undefined;
  const { data } = await apiClient.get<{ campaigns: RecentCampaign[] }>(
    "/api/campaigns/recent",
    { params }
  );
  return data;
}

export async function listCampaigns(params: CampaignListParams) {
  const { data } = await apiClient.get<CampaignListResponse>(
    "/api/campaigns",
    { params, paramsSerializer: { indexes: null } }
  );
  if (params.campaignKind === "roundtable" && data.campaignKind !== "roundtable") {
    throw new Error("Roundtable is unavailable on the current Sales API.");
  }
  return data;
}

export async function createCampaign(payload: string | CreateCampaignRequest) {
  const requestBody = typeof payload === "string" ? { icp: payload } : payload;

  const { data } = await apiClient.post<CreateCampaignResponse>("/api/campaigns", requestBody);
  return data;
}

export async function createCampaignFromUpload(payload: UploadCampaignRequest | RoundtableUploadRequest) {
  const isRoundtable = "campaignKind" in payload;
  const formData = new FormData();
  if (!isRoundtable) {
    formData.append("name", payload.name.trim());
    formData.append("location", payload.location?.trim() ?? "");
    formData.append("date", payload.date?.trim() ?? "");
    formData.append("eventRegistryId", payload.eventRegistryId?.trim() ?? "");
  }
  formData.append("category", payload.category?.trim() ?? "");
  formData.append("icp", payload.icp?.trim() ?? "");
  formData.append("leadType", payload.leadType);

  const leadSheetName =
    typeof File !== "undefined" && payload.leadSheet instanceof File && payload.leadSheet.name
      ? payload.leadSheet.name
      : "lead-sheet.csv";

  formData.append("leadSheet", payload.leadSheet, leadSheetName);

  const path = isRoundtable ? "/api/campaigns/roundtable" : "/api/campaigns";
  const { data } = await apiClient.post<UploadCampaignResponse>(path, formData);
  return data;
}

export async function validateLeadTemplateUpload(
  file: File | Blob,
  eventRegistryId: string | undefined,
  leadType: import("@/lib/leads/leadTypes").LeadType
) {
  const formData = new FormData();
  const fileName =
    typeof File !== "undefined" && file instanceof File && file.name
      ? file.name
      : "lead-upload-template.xlsx";

  formData.append("leadSheet", file, fileName);
  formData.append("leadType", leadType);
  if (eventRegistryId?.trim()) formData.append("eventRegistryId", eventRegistryId.trim());

  const { data } = await apiClient.post<LeadTemplateValidationResponse>(
    "/api/campaigns/lead-template/validate",
    formData
  );
  return data;
}

export async function downloadLeadTemplateFile(fileName = "lead-upload-template.xlsx") {
  const { data } = await apiClient.get<Blob>("/api/campaigns/lead-template", {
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
  const { data } = await apiClient.get<{ campaigns: RecentCampaign[] }>("/api/my-leads/campaigns/recent", {
    params,
  });
  return data;
}

export async function listMyCampaigns(params: { status?: string; limit?: number; offset?: number }) {
  const { data } = await apiClient.get<{ campaigns: CampaignListItem[]; total: number; hasMore: boolean }>(
    "/api/my-leads/campaigns",
    { params }
  );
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

  const { data } = await apiClient.post<UploadCampaignResponse>("/api/my-leads/campaigns", formData);
  return data;
}

export async function validateMyLeadTemplateUpload(
  file: File | Blob,
  eventRegistryId: string | undefined,
  leadType: import("@/lib/leads/leadTypes").LeadType
) {
  const formData = new FormData();
  const fileName =
    typeof File !== "undefined" && file instanceof File && file.name
      ? file.name
      : "lead-upload-template.xlsx";

  formData.append("leadSheet", file, fileName);
  formData.append("leadType", leadType);
  if (eventRegistryId?.trim()) formData.append("eventRegistryId", eventRegistryId.trim());

  const { data } = await apiClient.post<LeadTemplateValidationResponse>(
    "/api/my-leads/lead-template/validate",
    formData
  );
  return data;
}

export async function downloadMyLeadTemplateFile(fileName = "lead-upload-template.xlsx") {
  const { data } = await apiClient.get<Blob>("/api/my-leads/lead-template", {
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
  const { data } = await apiClient.get<CampaignDetail>(`/api/my-leads/campaigns/${id}`);
  return data;
}

export function exportMyCampaignCsvUrl(id: string) {
  return `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/my-leads/campaigns/${id}/export`;
}

export async function getMyCampaignLeads(id: string, status: string = "all") {
  const { data } = await apiClient.get<{ leads: LeadItem[]; total: number }>(
    `/api/my-leads/campaigns/${id}/leads`,
    { params: { status } }
  );
  return data;
}

export async function listMyAllLeads() {
  const { data } = await apiClient.get<{ leads: LeadItem[]; total: number }>("/api/my-leads/all/leads");
  return data;
}

export async function searchMyLeads(params?: GlobalLeadSearchParams) {
  const { data } = await apiClient.get<GlobalLeadSearchResponse>("/api/my-leads/leads/search", {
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
  const { data } = await apiClient.get<EventSummaryResponse>("/api/my-leads/events");
  return data;
}

export async function listMyEventLeads(canonicalEventKey: string, params?: EventLeadListParams) {
  const { data } = await apiClient.get<EventLeadListResponse>(
    `/api/my-leads/events/${encodeURIComponent(canonicalEventKey)}/leads`,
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
  const { data } = await apiClient.post<EventLeadCreateResponse>(
    `/api/my-leads/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    payload
  );
  return data;
}

export async function getCampaign(id: string) {
  const { data } = await apiClient.get<CampaignDetail>(`/api/campaigns/${id}`);
  return data;
}

export async function getCampaignInfo(id: string) {
  const { data } = await apiClient.get<CampaignInfoResponse>(`/api/campaigns/${id}/info`);
  return data;
}

export async function getCampaignEmailTemplate(id: string) {
  const { data } = await apiClient.get<CampaignEmailTemplateResponse>(`/api/campaigns/${id}/email-template`);
  return data;
}

export type RoundtableEmailSenders = {
  allowedSenderEmails: string[];
  availableSenderEmails: string[];
};

export async function getRoundtableEmailSenders(campaignId: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<RoundtableEmailSenders>(
    `/api/campaigns/${encodeURIComponent(campaignId)}/email-senders`, { signal },
  );
  return data;
}

export async function saveRoundtableEmailSenders(campaignId: string, allowedSenderEmails: string[]) {
  const { data } = await apiClient.put<RoundtableEmailSenders>(
    `/api/campaigns/${encodeURIComponent(campaignId)}/email-senders`, { allowedSenderEmails },
  );
  return data;
}

export async function saveCampaignEmailTemplate(id: string, payload: CampaignEmailTemplatePayload) {
  const { data } = await apiClient.post<CampaignEmailTemplateSaveResponse>(
    `/api/campaigns/${id}/email-template`,
    payload
  );
  return data;
}

export async function deleteCampaignEmailTemplate(id: string) {
  const { data } = await apiClient.delete<CampaignEmailTemplateDeleteResponse>(`/api/campaigns/${id}/email-template`);
  return data;
}

export async function getCampaignLeads(id: string, status: string = "all") {
  const { data } = await apiClient.get<{ leads: LeadItem[]; total: number }>(
    `/api/campaigns/${id}/leads`,
    { params: { status } }
  );
  return data;
}

export async function listAllLeads() {
  const { data } = await apiClient.get<{ leads: LeadItem[]; total: number }>("/api/all/leads");
  return data;
}

export async function searchLeads(params?: GlobalLeadSearchParams) {
  const { data } = await apiClient.get<GlobalLeadSearchResponse>("/api/leads/search", {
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
  const { data } = await apiClient.get<EventSummaryResponse>("/api/events", { params });
  return data;
}

export async function listEventLeads(canonicalEventKey: string, params?: EventLeadListParams) {
  const { data } = await apiClient.get<EventLeadListResponse>(
    `/api/events/${encodeURIComponent(canonicalEventKey)}/leads`,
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

function normalizeEventDocument(
  raw: unknown,
  fallbackType: EventDocumentType = "agenda"
): EventDocumentItem {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawType = String(source.documentType || fallbackType);
  const documentType: EventDocumentType =
    rawType === "speaker_list" || rawType === "delegate_list" ? rawType : "agenda";
  return {
    id: String(source.id || ""),
    eventRegistryId: String(source.eventRegistryId || ""),
    documentType,
    eventKey: source.eventKey == null ? null : String(source.eventKey),
    eventName: source.eventName == null ? null : String(source.eventName),
    name: String(source.name || "Agenda.pdf"),
    mime: source.mime == null ? null : String(source.mime),
    sizeBytes: Number(source.sizeBytes || 0),
    downloadUrl: source.downloadUrl == null ? null : String(source.downloadUrl),
    uploadedByUserId: source.uploadedByUserId == null ? null : String(source.uploadedByUserId),
    uploadedByUsername: source.uploadedByUsername == null ? null : String(source.uploadedByUsername),
    createdAt: source.createdAt == null ? null : String(source.createdAt),
    isLatest: Boolean(source.isLatest),
  };
}

function normalizeEventAgenda(raw: unknown): EventAgendaItem {
  return normalizeEventDocument(raw, "agenda");
}

export async function listEventAgendas(params: { eventId?: string | null; eventKey?: string | null }) {
  const query = new URLSearchParams();
  const eventId = String(params.eventId || "").trim();
  const eventKey = String(params.eventKey || "").trim();
  if (eventId) query.set("eventId", eventId);
  if (!eventId && eventKey) query.set("eventKey", eventKey);
  const suffix = query.toString() ? "?" + query.toString() : "";
  const { data } = await apiClient.get<EventAgendaListResponse>("/api/event-agendas" + suffix);
  const agendas = Array.isArray(data.agendas) ? data.agendas.map(normalizeEventAgenda) : [];
  return {
    ...data,
    agendas,
    latest: data.latest ? normalizeEventAgenda(data.latest) : agendas[0] ?? null,
    total: Number(data.total ?? agendas.length),
  };
}

const AGENDA_UPLOAD_MIN_TIMEOUT_MS = 60000;
const AGENDA_UPLOAD_MAX_TIMEOUT_MS = 300000;
const AGENDA_UPLOAD_TIMEOUT_PER_MB_MS = 15000;

function getAgendaUploadTimeoutMs(file: File) {
  const sizeMb = Math.ceil(file.size / (1024 * 1024));
  return Math.min(
    AGENDA_UPLOAD_MAX_TIMEOUT_MS,
    Math.max(AGENDA_UPLOAD_MIN_TIMEOUT_MS, sizeMb * AGENDA_UPLOAD_TIMEOUT_PER_MB_MS)
  );
}

export async function uploadEventAgenda(eventId: string, file: File) {
  const formData = new FormData();
  formData.append("eventId", eventId);
  formData.append("file", file);
  const { data } = await apiClient.post<EventAgendaUploadResponse>("/api/admin/event-agendas", formData, {
    timeout: getAgendaUploadTimeoutMs(file),
  });
  return {
    ...data,
    agenda: normalizeEventAgenda(data.agenda),
  };
}

export async function deleteEventAgenda(agendaId: string) {
  const { data } = await apiClient.delete<EventAgendaDeleteResponse>(
    "/api/admin/event-agendas/" + encodeURIComponent(agendaId)
  );
  return {
    ...data,
    agenda: normalizeEventAgenda(data.agenda),
  };
}

export async function downloadEventAgendaFile(agendaId: string, fileName = "agenda.pdf") {
  await downloadProtectedFile(
    "/api/event-agendas/" + encodeURIComponent(agendaId) + "/download",
    fileName || "agenda.pdf",
    "/api/event-agendas/" + encodeURIComponent(agendaId) + "/download-url"
  );
}

export async function listEventDocuments(params: {
  eventId?: string | null;
  eventKey?: string | null;
  documentType: EventDocumentType;
}) {
  const query = new URLSearchParams({ documentType: params.documentType });
  const eventId = String(params.eventId || "").trim();
  const eventKey = String(params.eventKey || "").trim();
  if (eventId) query.set("eventId", eventId);
  if (!eventId && eventKey) query.set("eventKey", eventKey);
  const { data } = await apiClient.get<EventDocumentListResponse>(
    "/api/event-documents?" + query.toString()
  );
  const documents = Array.isArray(data.documents)
    ? data.documents.map((item) => normalizeEventDocument(item, params.documentType))
    : [];
  return {
    ...data,
    documentType: params.documentType,
    documents,
    latest: data.latest
      ? normalizeEventDocument(data.latest, params.documentType)
      : documents[0] ?? null,
    total: Number(data.total ?? documents.length),
  };
}

export async function uploadEventDocument(
  eventId: string,
  documentType: EventDocumentType,
  file: File
) {
  const formData = new FormData();
  formData.append("eventId", eventId);
  formData.append("documentType", documentType);
  formData.append("file", file);
  const { data } = await apiClient.post<EventDocumentUploadResponse>(
    "/api/admin/event-documents",
    formData,
    { timeout: getAgendaUploadTimeoutMs(file) }
  );
  return {
    ...data,
    document: normalizeEventDocument(data.document, documentType),
  };
}

export async function deleteEventDocument(documentId: string) {
  const { data } = await apiClient.delete<EventDocumentDeleteResponse>(
    "/api/admin/event-documents/" + encodeURIComponent(documentId)
  );
  return {
    ...data,
    document: normalizeEventDocument(data.document),
  };
}

export async function downloadEventDocumentFile(
  documentId: string,
  fileName = "event-document"
) {
  await downloadProtectedFile(
    "/api/event-documents/" + encodeURIComponent(documentId) + "/download",
    fileName || "event-document",
    "/api/event-documents/" + encodeURIComponent(documentId) + "/download-url"
  );
}

function normalizeNizoAiKnowledgeDocument(raw: unknown): NizoAiKnowledgeDocument {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const meta = source.meta && typeof source.meta === "object" ? (source.meta as Record<string, unknown>) : {};
  return {
    id: String(source.id || ""),
    title: String(source.title || source.fileName || "Knowledge document"),
    sourceType: source.sourceType == null ? null : String(source.sourceType),
    documentType: String(source.documentType || "general"),
    fileName: String(source.fileName || "knowledge.md"),
    storagePath: source.storagePath == null ? null : String(source.storagePath),
    contentHash: source.contentHash == null ? null : String(source.contentHash),
    pipelineScope: String(source.pipelineScope || "global"),
    status: String(source.status || "indexed"),
    error: source.error == null ? null : String(source.error),
    meta,
    createdByUserId: source.createdByUserId == null ? null : String(source.createdByUserId),
    createdAt: source.createdAt == null ? null : String(source.createdAt),
    updatedAt: source.updatedAt == null ? null : String(source.updatedAt),
    chunkCount: Number(source.chunkCount || 0),
    sizeBytes: source.sizeBytes == null ? undefined : Number(source.sizeBytes || 0),
  };
}

export async function listNizoAiKnowledge(params?: {
  scope?: string;
  documentType?: string;
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const { data } = await apiClient.get<NizoAiKnowledgeListResponse>("/api/admin/nizo-ai/knowledge", {
    params: {
      scope: params?.scope || undefined,
      documentType: params?.documentType || undefined,
      status: params?.status || "all",
      search: params?.search || undefined,
      limit: params?.limit,
      offset: params?.offset,
    },
  });
  const documents = Array.isArray(data.documents) ? data.documents.map(normalizeNizoAiKnowledgeDocument) : [];
  return {
    ...data,
    documents,
    total: Number(data.total ?? documents.length),
    limit: Number(data.limit ?? params?.limit ?? 50),
    offset: Number(data.offset ?? params?.offset ?? 0),
    collections: Array.isArray(data.collections) ? data.collections : [],
  };
}

export async function uploadNizoAiKnowledge(params: NizoAiKnowledgeUploadParams) {
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("scope", params.scope || "global");
  formData.append("documentType", params.documentType || "auto");
  formData.append("eventKey", params.eventKey || "");
  formData.append("category", params.category || "");
  const { data } = await apiClient.post<{
    document: NizoAiKnowledgeDocument;
    collections?: NizoAiKnowledgeCollection[];
  }>("/api/admin/nizo-ai/knowledge", formData);
  return {
    ...data,
    document: normalizeNizoAiKnowledgeDocument(data.document),
    collections: Array.isArray(data.collections) ? data.collections : [],
  };
}

export async function archiveNizoAiKnowledge(documentId: string) {
  const { data } = await apiClient.post<{ document: NizoAiKnowledgeDocument; archived: boolean }>(
    "/api/admin/nizo-ai/knowledge/" + encodeURIComponent(documentId) + "/archive"
  );
  return { ...data, document: normalizeNizoAiKnowledgeDocument(data.document) };
}

export async function downloadNizoAiKnowledgeFile(documentId: string, fileName = "knowledge.md") {
  await downloadProtectedFile(
    "/api/admin/nizo-ai/knowledge/" + encodeURIComponent(documentId) + "/download",
    fileName || "knowledge.md",
    "/api/admin/nizo-ai/knowledge/" + encodeURIComponent(documentId) + "/download-url"
  );
}

export async function nizoAiChat(payload: NizoAiChatRequest) {
  const { data } = await apiClient.post<NizoAiChatResponse>("/api/nizo-ai/chat", {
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
  const { data } = await apiClient.get<NizoAiMentionSearchResponse>("/api/nizo-ai/mentions", {
    params: {
      q: params?.q,
      kind: params?.kind,
      limit: params?.limit,
    },
  });
  return data;
}

export async function listWorkflowStatuses() {
  const { data } = await apiClient.get<WorkflowStatusDefinitionsResponse>("/api/workflow-statuses");
  return data;
}

export async function createWorkflowStatus(label: string) {
  const { data } = await apiClient.post<WorkflowStatusDefinitionItem>("/api/workflow-statuses", {
    label,
  });
  return data;
}

export async function addEventLead(canonicalEventKey: string, payload: EventLeadCreateRequest) {
  const { data } = await apiClient.post<EventLeadCreateResponse>(
    `/api/events/${encodeURIComponent(canonicalEventKey)}/leads`,
    payload
  );
  return data;
}

export async function approveLead(id: string) {
  const { data } = await apiClient.put(`/api/leads/${id}/approve`);
  return data;
}

export async function rejectLead(id: string) {
  const { data } = await apiClient.put(`/api/leads/${id}/reject`);
  return data;
}

export async function updateLeadContent(id: string, payload: {
  contentEmailSubject: string;
  contentEmail: string;
  contentLinkedin: string;
  contentWhatsapp: string;
}) {
  const { data } = await apiClient.put(`/api/leads/${id}/content`, payload);
  return data;
}

export async function resetLeadContent(id: string) {
  const { data } = await apiClient.post<ResetLeadContentResponse>(`/api/leads/${id}/content/reset`);
  return data;
}

export async function generateLeadEmailContent(id: string, payload?: LeadEmailGenerationRequest) {
  const { data } = await apiClient.post<LeadEmailGenerationResponse>(
    `/api/leads/${id}/email-content/generate`,
    payload ?? {},
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS }
  );
  return data;
}

export async function generateLeadContent(id: string, payload: LeadContentGenerationRequest) {
  const { data } = await apiClient.post<LeadContentGenerationResponse>(
    `/api/leads/${id}/content/generate`,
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
  const { data } = await apiClient.put<WorkflowStatusUpdateResponse>(
    `/api/leads/${id}/workflow-status`,
    { workflowStatus, comment, dealAmountUsd }
  );
  return data;
}

export async function getLeadWorkflowStatusHistory(id: string) {
  const { data } = await apiClient.get<WorkflowStatusHistoryResponse>(
    `/api/leads/${id}/workflow-status-history`
  );
  return data;
}

export async function getLeadOwnerHistory(id: string) {
  const { data } = await apiClient.get<LeadOwnerHistoryResponse>(`/api/leads/${id}/owner-history`);
  return data;
}

export async function approveAllCampaign(id: string) {
  const { data } = await apiClient.put(`/api/campaigns/${id}/approve-all`);
  return data;
}

export async function startOutreach(id: string) {
  const { data } = await apiClient.post(`/api/campaigns/${id}/start-outreach`);
  return data;
}

export function exportCampaignCsvUrl(id: string) {
  return `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/campaigns/${id}/export`;
}

export async function stopCampaign(id: string) {
  const { data } = await apiClient.post(`/api/campaigns/${id}/stop`);
  return data as StopCampaignResponse;
}

export async function cancelCampaignContentGenerationJob(campaignId: string, jobId: string) {
  const { data } = await apiClient.post<CancelContentGenerationJobResponse>(
    `/api/campaigns/${campaignId}/content/jobs/${jobId}/cancel`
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

async function requestCampaignDelete(
  client: AxiosInstance,
  url: string
): Promise<DeleteCampaignResult> {
  const response = await client.delete(url, {
    validateStatus: () => true,
  });

  const data = response.data;
  const detail = asRecord(asRecord(data)?.detail);

  if (response.status === 409 && detail?.code === "campaign_delete_blocked") {
    return {
      ok: false,
      blocked: true,
      detail: detail as DeleteBlockedDetail,
    };
  }

  if (response.status < 200 || response.status >= 300) {
    throw new Error(getDetailMessage(data, "Failed to delete campaign"));
  }

  return {
    ok: true,
    blocked: false,
    data: data as DeleteCampaignResponse,
  };
}

export async function deleteCampaign(id: string) {
  return requestCampaignDelete(apiClient, `/api/campaigns/${id}`);
}

async function requestCampaignForceDelete(
  client: AxiosInstance,
  url: string
): Promise<ForceDeleteCampaignResponse> {
  const response = await client.post(
    url,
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

export async function forceDeleteCampaign(id: string) {
  return requestCampaignForceDelete(apiClient, `/api/campaigns/${id}/force-delete`);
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

  const { data } = await apiClient.post<SendAllCampaignResponse>(
    `/api/campaigns/${campaignId}/send-all?${query.toString()}`,
    formData
  );
  return data;
}

export async function uploadCampaignCommonAttachment(campaignId: string, file: File | Blob) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<UploadCommonAttachmentResponse>(
    `/api/campaigns/${campaignId}/upload-common-attachment`,
    formData
  );
  return data;
}

export async function approveSelectedCampaignLeads(payload: ApproveSelectedLeadsRequest) {
  const { campaignId, leadIds } = payload;
  const { data } = await apiClient.post<ApproveSelectedLeadsResponse>(
    `/api/campaigns/${campaignId}/approve-selected-leads`,
    leadIds
  );
  return data;
}

export async function generateSelectedCampaignLeadContent(payload: GenerateSelectedLeadContentRequest) {
  const { campaignId, leadIds, feedback, signal } = payload;
  const { data } = await apiClient.post<GenerateSelectedLeadContentResponse>(
    `/api/campaigns/${campaignId}/content/generate-selected`,
    { leadIds, feedback },
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS, signal }
  );
  return data;
}

export async function generateCampaignLeadContent(payload: GenerateCampaignLeadContentRequest) {
  const { campaignId, leadIds, feedback, signal } = payload;
  const { data } = await apiClient.post<GenerateSelectedLeadContentResponse>(
    `/api/campaigns/${campaignId}/content/generate`,
    { leadIds, feedback },
    { timeout: LEAD_CONTENT_GENERATION_TIMEOUT_MS, signal }
  );
  return data;
}

export async function resetSelectedCampaignLeadContent(payload: ResetSelectedLeadContentRequest) {
  const { campaignId, leadIds } = payload;
  const { data } = await apiClient.post<ResetSelectedLeadContentResponse>(
    `/api/campaigns/${campaignId}/content/reset-selected`,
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

  const { data } = await apiClient.post<SendSelectedLeadsResponse>(
    `/api/campaigns/${campaignId}/${endpoint}${queryText ? `?${queryText}` : ""}`,
    leadIds
  );
  return data;
}

export async function listWhatsAppOptOuts(params?: {
  limit?: number;
  activeOnly?: boolean;
}) {
  const { data } = await apiClient.get<ListWhatsAppOptOutsResponse>(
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

export async function listDepartmentMailWebhooks(params?: {
  department?: MailWebhookDepartment;
  includeDeleted?: boolean;
}) {
  const { data } = await apiClient.get<ListDepartmentMailWebhooksResponse>(
    "/api/admin/settings/outreach/mail-webhooks",
    {
      params: {
        department: params?.department,
        includeDeleted:
          typeof params?.includeDeleted === "boolean"
            ? params.includeDeleted
            : undefined,
      },
    }
  );
  return data;
}

export async function createDepartmentMailWebhook(
  payload: CreateDepartmentMailWebhookRequest
) {
  const { data } = await apiClient.post<DepartmentMailWebhookMutationResponse>(
    "/api/admin/settings/outreach/mail-webhooks",
    {
      department: payload.department,
      name: payload.name.trim(),
      webhookUrl: payload.webhookUrl.trim(),
      isActive: payload.isActive,
      senderEmail: payload.senderEmail,
    }
  );
  return data;
}

export async function updateDepartmentMailWebhook(
  webhookId: string,
  payload: UpdateDepartmentMailWebhookRequest
) {
  const body = {
    ...payload,
    name:
      typeof payload.name === "string"
        ? payload.name.trim()
        : undefined,
    webhookUrl:
      typeof payload.webhookUrl === "string"
        ? payload.webhookUrl.trim()
        : undefined,
  };
  const { data } = await apiClient.patch<DepartmentMailWebhookMutationResponse>(
    `/api/admin/settings/outreach/mail-webhooks/${encodeURIComponent(webhookId)}`,
    body
  );
  return data;
}

export async function moveDepartmentMailWebhook(webhookId: string, targetPurpose: "normal" | "playground", department?: MailWebhookDepartment) {
  const { data } = await apiClient.post<DepartmentMailWebhookMutationResponse & { movedEntries: number }>(
    `/api/admin/settings/outreach/mail-webhooks/${encodeURIComponent(webhookId)}/move`,
    { targetPurpose, ...(department ? { department } : {}) }
  );
  return data;
}

export async function deleteDepartmentMailWebhook(webhookId: string) {
  const { data } = await apiClient.delete<DeleteDepartmentMailWebhookResponse>(
    `/api/admin/settings/outreach/mail-webhooks/${encodeURIComponent(webhookId)}`
  );
  return data;
}

export async function uploadWhatsAppOptOutCsv(file: File | Blob) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<UploadWhatsAppOptOutCsvResponse>(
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
  const { data } = await apiClient.post<CreateWhatsAppOptOutResponse>(
    "/api/marketing/opt-outs",
    body
  );
  return data;
}

export async function disableLeadWhatsApp(leadId: string, reason?: string) {
  const { data } = await apiClient.post<DisableLeadWhatsAppResponse>(
    `/api/leads/${leadId}/marketing/disable`,
    null,
    {
      params: reason?.trim() ? { reason: reason.trim() } : undefined,
    }
  );
  return data;
}

export async function sendAdminLeadSms(leadId: string, message: string) {
  const { data } = await apiClient.post<SendAdminLeadSmsResponse>(
    `/api/admin/leads/${encodeURIComponent(leadId)}/send-sms`,
    { message }
  );
  return data;
}

export async function listReplyNotifications(params?: {
  campaignId?: string;
  unreadOnly?: boolean;
  limit?: number;
}) {
  const { data } = await apiClient.get<{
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

// Backend contract:
// GET /api/whatsapp/messages?person_id=<uuid>&since=<iso>&limit=50
export async function fetchMessages(params: FetchMessagesParams) {
  const { personId, since = null, limit = 50 } = params;
  const base = getWhatsAppBaseUrl();
  const headers = getWhatsAppHeaders();

  const url = new URL(`${base}/api/whatsapp/messages`);
  url.searchParams.set("person_id", personId);
  url.searchParams.set("limit", String(limit));
  if (since) url.searchParams.set("since", since);

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    throw new Error(`messages fetch failed ${res.status}`);
  }

  const data = await res.json();
  const result = {
    ok: data?.ok,
    personId: data?.personId,
    messages: Array.isArray(data?.messages) ? (data.messages as WhatsAppInbound[]) : [],
    nextSince: typeof data?.nextSince === "string" ? data.nextSince : null,
  } as WhatsAppMessagesResponse;
  return result;
}

// Backward compatibility alias.
export async function fetchInbound(personId: string, limit = 50) {
  const data = await fetchMessages({ personId, since: null, limit });
  return data.messages;
}

// GET /api/whatsapp/notifications?limit=50&unread_only=true
export async function fetchWhatsAppNotifications(params?: { limit?: number; unreadOnly?: boolean }) {
  const base = getWhatsAppBaseUrl();
  const headers = getWhatsAppHeaders();
  const url = new URL(`${base}/api/whatsapp/notifications`);
  url.searchParams.set("limit", String(params?.limit ?? 50));
  if (params?.unreadOnly) url.searchParams.set("unread_only", "true");

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    throw new Error(`notifications fetch failed ${res.status}`);
  }

  const data = await res.json();
  const result = {
    ok: data?.ok,
    notifications: Array.isArray(data?.notifications)
      ? (data.notifications as WhatsAppInbound[])
      : [],
  } as WhatsAppNotificationsResponse;

  return result;
}

// Poll /messages every 2s and append only new messages.
export function startWhatsAppPolling(
  personId: string,
  onNewMessages: (messages: WhatsAppInbound[]) => void,
  options?: StartWhatsAppPollingOptions
) {
  let nextSince: string | null = null;
  let stopped = false;

  const tick = async () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }

    try {
      const data = await fetchMessages({ personId, since: nextSince });
      if (stopped) return;

      options?.onPollSuccess?.(data);

      if (data.messages?.length) {
        onNewMessages(data.messages);
        nextSince = data.nextSince;
      } else if (!nextSince && data.nextSince) {
        nextSince = data.nextSince;
      }
    } catch (error) {
      if (stopped) return;
      options?.onError?.(error);
      console.error("poll error", error);
    }
  };

  void tick();
  const timer = setInterval(() => {
    void tick();
  }, 2000);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

// GET /api/whatsapp/unread-count?person_id=<uuid>
export async function fetchUnreadCount(personId: string) {
  const base = getWhatsAppBaseUrl();
  const headers = getWhatsAppHeaders();

  const url = new URL(`${base}/api/whatsapp/unread-count`);
  url.searchParams.set("person_id", personId);

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    throw new Error(`unread count failed ${res.status}`);
  }

  const data = await res.json();
  const result = {
    unreadCount: Number(data?.unreadCount || 0),
  } as { unreadCount: number };
  return result;
}

// POST /api/whatsapp/mark-read?person_id=<uuid>&up_to=<iso>
export async function markRead(personId: string, upToIso?: string | null) {
  const base = getWhatsAppBaseUrl();
  const headers = getWhatsAppHeaders();

  const url = new URL(`${base}/api/whatsapp/mark-read`);
  url.searchParams.set("person_id", personId);
  if (upToIso) url.searchParams.set("up_to", upToIso);

  const res = await fetch(url.toString(), {
    method: "POST",
    headers,
  });

  if (!res.ok) {
    throw new Error(`mark read failed ${res.status}`);
  }

  const data = await res.json();
  return data;
}




export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
    ...getLocalDevNgrokHeaders(),
  },
});

api.interceptors.request.use(attachAuthToken);
api.interceptors.response.use(invalidateCampaignPagesAfterMutation);

api.interceptors.request.use(scopePlaygroundRequest);
