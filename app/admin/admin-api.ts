import { getLocalDevNgrokHeaders } from "@/lib/devNgrok";
import {
  getAuthHeader,
  normalizeAuthRole,
  updateStoredAuthUser as updateBaseStoredAuthUser,
  type AdminEventCreateInput as BaseAdminEventCreateInput,
  type AdminEventItem as BaseAdminEventItem,
  type AdminEventUpdateInput as BaseAdminEventUpdateInput,
  type AuthRole as BaseAuthRole,
  type AuthUser as BaseAuthUser,
} from "@/lib/auth";

export type AuthRole =
  | BaseAuthRole
  | "ceo_user"
  | "sales_manager_user"
  | "delegate_manager_user"
  | "production_manager_user"
  | "client_user"
  | "marketing_user"
  | "operational_user"
  | "finance_user";

export type AuthUser = Omit<BaseAuthUser, "role"> & {
  role: AuthRole;
  email?: string;
  mfaEnabled?: boolean;
};

export type AuthUserCreateInput = {
  username: string;
  password: string;
  role: AuthRole;
  departmentAssignments?: string[];
  fullName?: string;
  isActive?: boolean;
};

export type AuthUserUpdateInput = {
  username?: string;
  role?: AuthRole;
  departmentAssignments?: string[];
  fullName?: string;
  isActive?: boolean;
  lifecycleStatus?: "active" | "inactive" | "resigned" | "terminated";
  deactivationReason?: string;
};

export type AdminEventItem = BaseAdminEventItem & {
  eventType?: "conference" | "boardroom" | string | null;
  websiteUrl?: string | null;
};

export type AdminEventCreateInput = BaseAdminEventCreateInput & {
  eventType?: string;
  websiteUrl?: string;
};

export type AdminEventUpdateInput = BaseAdminEventUpdateInput & {
  eventType?: string;
  websiteUrl?: string;
};

export type AdminClientCredential = {
  id: string;
  userId: string;
  eventRegistryId: string;
  eventType: string;
  companyName: string;
  companyKey: string;
  credentialLabel?: string;
  expiresAt?: string | null;
  isActive: boolean;
  isUsable: boolean;
  revokedAt?: string | null;
  createdByUserId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  lastLoginAt?: string | null;
  notes?: string;
  meta?: Record<string, unknown>;
  user?: Pick<AuthUser, "id" | "username" | "fullName" | "role" | "isActive"> & { email?: string };
  event?: AdminEventItem | null;
};

export type AdminClientCredentialCreateInput = {
  username: string;
  password?: string;
  email?: string;
  fullName?: string;
  eventId: string;
  companyName: string;
  eventType?: string;
  credentialLabel?: string;
  expiresAt?: string;
  isActive?: boolean;
  rotatePassword?: boolean;
  notes?: string;
};

export type AdminClientCredentialUpdateInput = {
  eventId?: string;
  companyName?: string;
  eventType?: string;
  credentialLabel?: string;
  expiresAt?: string;
  clearExpiresAt?: boolean;
  isActive?: boolean;
  notes?: string;
};

export const AUTH_ROLES: AuthRole[] = [
  "super_admin_user",
  "ceo_user",
  "sales_user",
  "sales_manager_user",
  "delegate_user",
  "delegate_manager_user",
  "production_user",
  "production_manager_user",
  "marketing_user",
  "operational_user",
  "finance_user",
  "client_user",
];

const ROLE_ALIASES: Record<string, AuthRole> = {
  super_admin_user: "super_admin_user",
  super_admin: "super_admin_user",
  admin: "super_admin_user",
  ceo: "ceo_user",
  ceo_user: "ceo_user",
  chief_executive: "ceo_user",
  chief_executive_officer: "ceo_user",
  sales_user: "sales_user",
  sales: "sales_user",
  sales_manager: "sales_manager_user",
  sales_manager_user: "sales_manager_user",
  delegate_user: "delegate_user",
  delegate: "delegate_user",
  delegate_manager: "delegate_manager_user",
  delegate_manager_user: "delegate_manager_user",
  production_user: "production_user",
  production: "production_user",
  production_manager: "production_manager_user",
  production_manager_user: "production_manager_user",
  client: "client_user",
  client_user: "client_user",
  event_client: "client_user",
  event_client_user: "client_user",
  marketing: "marketing_user",
  marketing_user: "marketing_user",
  operational: "operational_user",
  operations: "operational_user",
  operational_user: "operational_user",
  finance: "finance_user",
  finance_user: "finance_user",
};

function getBaseUrl() {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim();
  if (!base) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  return base.replace(/\/+$/, "");
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (response.ok) return data as T;

  const detail = data?.detail;
  const message =
    typeof detail === "string"
      ? detail
      : typeof data?.message === "string"
        ? data.message
        : response.statusText || "Request failed";
  const error = new Error(message) as Error & { status?: number; data?: unknown };
  error.status = response.status;
  error.data = data;
  throw error;
}

async function adminAuthRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && rest.body instanceof FormData;
  const requestHeaders: Record<string, string> = {
    ...(rest.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    ...(auth ? getAuthHeader() : {}),
    ...getLocalDevNgrokHeaders(),
    ...(headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${getBaseUrl()}${path}`, {
    ...rest,
    headers: requestHeaders,
  });
  return parseResponse<T>(response);
}

function normalizeAdminRole(role: unknown): AuthRole {
  const raw = String(role || "").trim().toLowerCase();
  return ROLE_ALIASES[raw] || normalizeAuthRole(role);
}

function normalizeAdminUser(raw: unknown): AuthUser {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fullName = source.fullName ?? source.full_name;
  const designation = source.designation;
  const dateOfBirth = source.dateOfBirth ?? source.date_of_birth;
  const mobilePhone = source.mobilePhone ?? source.mobile_phone;
  const address = source.address;
  const companyJoinedDate = source.companyJoinedDate ?? source.company_joined_date;
  const bio = source.bio ?? "";
  const avatarStorageObjectId = source.avatarStorageObjectId ?? source.avatar_storage_object_id;
  const avatarUrl = source.avatarUrl ?? source.avatar_url;
  const isActive = source.isActive ?? source.is_active;
  const authType = source.authType ?? source.auth_type;
  const createdAt = source.createdAt ?? source.created_at;
  const updatedAt = source.updatedAt ?? source.updated_at;
  const lastLoginAt = source.lastLoginAt ?? source.last_login_at;
  const mfaEnabled = source.mfaEnabled ?? source.mfa_enabled;
  const lifecycleStatus = source.lifecycleStatus ?? source.lifecycle_status;
  const deactivatedAt = source.deactivatedAt ?? source.deactivated_at;
  const deactivationReason = source.deactivationReason ?? source.deactivation_reason;
  const departmentAssignments = source.departmentAssignments ?? source.department_assignments;

  return {
    id: String(source.id || ""),
    username: String(source.username || ""),
    role: normalizeAdminRole(source.role),
    fullName: fullName == null ? "" : String(fullName),
    designation: designation == null ? "" : String(designation),
    dateOfBirth: dateOfBirth == null ? null : String(dateOfBirth),
    mobilePhone: mobilePhone == null ? "" : String(mobilePhone),
    address: address == null ? "" : String(address),
    companyJoinedDate: companyJoinedDate == null ? null : String(companyJoinedDate),
    bio: bio == null ? "" : String(bio),
    avatarStorageObjectId: avatarStorageObjectId == null ? null : String(avatarStorageObjectId),
    avatarUrl: avatarUrl == null ? null : String(avatarUrl),
    isActive: isActive == null ? true : Boolean(isActive),
    authType: authType == null ? "" : String(authType),
    createdAt: createdAt == null ? "" : String(createdAt),
    updatedAt: updatedAt == null ? "" : String(updatedAt),
    lastLoginAt: lastLoginAt == null ? null : String(lastLoginAt),
    email: source.email == null ? "" : String(source.email),
    mfaEnabled: typeof mfaEnabled === "boolean" ? mfaEnabled : undefined,
    lifecycleStatus:
      lifecycleStatus === "inactive" || lifecycleStatus === "resigned" || lifecycleStatus === "terminated"
        ? lifecycleStatus
        : isActive === false
          ? "inactive"
          : "active",
    deactivatedAt: deactivatedAt == null ? null : String(deactivatedAt),
    deactivationReason: deactivationReason == null ? "" : String(deactivationReason),
    departmentAssignments: Array.isArray(departmentAssignments)
      ? departmentAssignments.map((value) => String(value))
      : [],
  };
}

function normalizeAdminEvent(raw: unknown): AdminEventItem {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(source.id || ""),
    eventKey: String(source.eventKey || ""),
    eventName: String(source.eventName || ""),
    location: source.location == null ? null : String(source.location),
    category: source.category == null ? null : String(source.category),
    eventType: source.eventType == null ? null : String(source.eventType),
    websiteUrl: source.websiteUrl == null ? null : String(source.websiteUrl),
    date: source.date == null ? null : String(source.date),
    logoStorageObjectId: source.logoStorageObjectId == null ? null : String(source.logoStorageObjectId),
    logoUrl: source.logoUrl == null ? null : String(source.logoUrl),
    isActive: source.isActive !== false,
    createdByUserId: source.createdByUserId == null ? null : String(source.createdByUserId),
    createdAt: source.createdAt == null ? null : String(source.createdAt),
    updatedAt: source.updatedAt == null ? null : String(source.updatedAt),
  };
}

function normalizeAdminClientCredential(raw: unknown): AdminClientCredential {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const user = source.user && typeof source.user === "object" ? (source.user as Record<string, unknown>) : null;
  const event = source.event && typeof source.event === "object" ? normalizeAdminEvent(source.event) : null;
  return {
    id: String(source.id || ""),
    userId: String(source.userId || ""),
    eventRegistryId: String(source.eventRegistryId || ""),
    eventType: String(source.eventType || "conference"),
    companyName: String(source.companyName || ""),
    companyKey: String(source.companyKey || ""),
    credentialLabel: String(source.credentialLabel || ""),
    expiresAt: source.expiresAt == null ? null : String(source.expiresAt),
    isActive: source.isActive !== false,
    isUsable: Boolean(source.isUsable),
    revokedAt: source.revokedAt == null ? null : String(source.revokedAt),
    createdByUserId: source.createdByUserId == null ? null : String(source.createdByUserId),
    createdAt: source.createdAt == null ? null : String(source.createdAt),
    updatedAt: source.updatedAt == null ? null : String(source.updatedAt),
    lastLoginAt: source.lastLoginAt == null ? null : String(source.lastLoginAt),
    notes: String(source.notes || ""),
    meta: source.meta && typeof source.meta === "object" ? (source.meta as Record<string, unknown>) : {},
    user: user
      ? {
          id: String(user.id || ""),
          username: String(user.username || ""),
          fullName: String(user.fullName || ""),
          email: String(user.email || ""),
          role: normalizeAdminRole(user.role),
          isActive: user.isActive !== false,
        }
      : undefined,
    event,
  };
}

export function getRoleLabel(role: AuthRole | null | undefined) {
  if (role === "super_admin_user") return "Super Admin";
  if (role === "ceo_user") return "CEO";
  if (role === "sales_manager_user") return "Sales Manager";
  if (role === "delegate_manager_user") return "Delegate Manager";
  if (role === "production_manager_user") return "Production Manager";
  if (role === "delegate_sales_manager_user") return "Delegate Sales Manager";
  if (role === "marketing_user") return "Marketing";
  if (role === "operational_user") return "Operations";
  if (role === "finance_user") return "Finance";
  if (role === "client_user") return "Client";
  if (role === "delegate_user") return "Delegate";
  if (role === "production_user") return "Production";
  if (role === "delegate_sales_user") return "Delegate Sales";
  return "Sales";
}

export function isManagerRole(role: AuthRole | string | null | undefined) {
  return role === "sales_manager_user" || role === "delegate_manager_user" || role === "production_manager_user" || role === "delegate_sales_manager_user";
}

export function updateStoredAuthUser(user: AuthUser) {
  updateBaseStoredAuthUser(user as BaseAuthUser);
}

export async function listAuthUsers() {
  const data = await adminAuthRequest<{ users: AuthUser[] }>("/api/auth/users");
  return Array.isArray(data.users) ? data.users.map(normalizeAdminUser) : [];
}

export async function getAuthUser(userId: string) {
  const data = await adminAuthRequest<{ user: AuthUser }>(`/api/auth/users/${encodeURIComponent(userId)}`, {cache: "no-store"});
  if (!Array.isArray(data.user?.departmentAssignments)) throw new Error("The server omitted the saved user permissions.");
  return normalizeAdminUser(data.user);
}

export async function listAuthRoles() {
  const data = await adminAuthRequest<{ roles: AuthRole[] }>("/api/auth/roles");
  return Array.isArray(data.roles) ? data.roles.map(normalizeAdminRole) : [];
}

export async function createAuthUser(payload: AuthUserCreateInput) {
  const data = await adminAuthRequest<{ user: AuthUser }>("/api/auth/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizeAdminUser(data.user);
}

export async function updateAuthUser(userId: string, payload: AuthUserUpdateInput) {
  const data = await adminAuthRequest<{ user: AuthUser }>(`/api/auth/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return normalizeAdminUser(data.user);
}

export async function updateAuthUserDepartmentAssignments(userId: string, departments: string[]) {
  const data = await adminAuthRequest<{ user: AuthUser }>(`/api/auth/users/${userId}/department-assignments`, {
    method: "PUT",
    body: JSON.stringify({ departments }),
  });
  return normalizeAdminUser(data.user);
}

export async function updateAuthUserPassword(userId: string, password: string) {
  const data = await adminAuthRequest<{ user: AuthUser }>(`/api/auth/users/${userId}/password`, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
  return normalizeAdminUser(data.user);
}

export async function resetAuthUserMfa(userId: string) {
  const data = await adminAuthRequest<{ reset: boolean; removedMethods: number; user: AuthUser }>(
    `/api/auth/users/${userId}/mfa/reset`,
    { method: "POST" }
  );
  return { ...data, user: normalizeAdminUser(data.user) };
}

export async function recoverAuthUserAccount(userId: string, password: string) {
  const data = await adminAuthRequest<{ recovered: boolean; mfaRemovedMethods: number; user: AuthUser }>(
    `/api/auth/users/${userId}/account-recovery`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    }
  );
  return { ...data, user: normalizeAdminUser(data.user) };
}

export async function deleteAuthUser(userId: string) {
  const data = await adminAuthRequest<{
    deleted: boolean;
    deactivated?: boolean;
    retained?: boolean;
    user: AuthUser;
  }>(`/api/auth/users/${userId}`, {
    method: "DELETE",
  });
  return { ...data, user: normalizeAdminUser(data.user) };
}

export async function permanentlyDeleteAuthUser(userId: string, confirmation: string) {
  const data = await adminAuthRequest<{
    deleted: true;
    deactivated: false;
    user: AuthUser;
  }>(`/api/auth/users/${encodeURIComponent(userId)}/permanent-delete`, {
    method: "POST",
    body: JSON.stringify({ confirmation }),
  });
  return { ...data, user: normalizeAdminUser(data.user) };
}

export async function listAdminEvents(includeInactive = true) {
  const params = new URLSearchParams();
  if (includeInactive) params.set("includeInactive", "true");
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const data = await adminAuthRequest<{ events: AdminEventItem[] }>(`/api/admin/events${suffix}`);
  return Array.isArray(data.events) ? data.events.map(normalizeAdminEvent) : [];
}

export async function createAdminEvent(payload: AdminEventCreateInput) {
  const data = await adminAuthRequest<{ event: AdminEventItem }>("/api/admin/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizeAdminEvent(data.event);
}

export async function updateAdminEvent(eventId: string, payload: AdminEventUpdateInput) {
  const data = await adminAuthRequest<{ event: AdminEventItem }>(`/api/admin/events/${eventId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return normalizeAdminEvent(data.event);
}

export async function deleteAdminEvent(eventId: string) {
  const data = await adminAuthRequest<{ event: AdminEventItem; deleted: boolean }>(`/api/admin/events/${eventId}`, {
    method: "DELETE",
  });
  return { ...data, event: normalizeAdminEvent(data.event) };
}

export async function uploadAdminEventLogo(eventId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const data = await adminAuthRequest<{ event: AdminEventItem; storageObjectId: string; logoUrl?: string }>(
    `/api/admin/events/${eventId}/logo`,
    {
      method: "POST",
      body: formData,
    }
  );
  return { ...data, event: normalizeAdminEvent(data.event) };
}

export async function deleteAdminEventLogo(eventId: string) {
  const data = await adminAuthRequest<{ event: AdminEventItem; deleted: boolean }>(`/api/admin/events/${eventId}/logo`, {
    method: "DELETE",
  });
  return { ...data, event: normalizeAdminEvent(data.event) };
}

export async function listAdminClientCredentials(params?: {
  eventId?: string;
  userId?: string;
  includeInactive?: boolean;
}) {
  const query = new URLSearchParams();
  if (params?.eventId) query.set("eventId", params.eventId);
  if (params?.userId) query.set("userId", params.userId);
  if (params?.includeInactive) query.set("includeInactive", "true");
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const data = await adminAuthRequest<{ credentials: AdminClientCredential[] }>(`/api/admin/client-credentials${suffix}`);
  return Array.isArray(data.credentials) ? data.credentials.map(normalizeAdminClientCredential) : [];
}

export async function createAdminClientCredential(payload: AdminClientCredentialCreateInput) {
  const data = await adminAuthRequest<{
    credential: AdminClientCredential;
    userCreated: boolean;
    passwordUpdated: boolean;
  }>("/api/admin/client-credentials", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return {
    ...data,
    credential: normalizeAdminClientCredential(data.credential),
  };
}

export async function updateAdminClientCredential(id: string, payload: AdminClientCredentialUpdateInput) {
  const data = await adminAuthRequest<{ credential: AdminClientCredential }>(`/api/admin/client-credentials/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return normalizeAdminClientCredential(data.credential);
}

export async function updateAdminClientCredentialPassword(id: string, password: string) {
  const data = await adminAuthRequest<{ credential: AdminClientCredential; user: AuthUser }>(
    `/api/admin/client-credentials/${id}/password`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    }
  );
  return {
    credential: normalizeAdminClientCredential(data.credential),
    user: data.user ? normalizeAdminUser(data.user) : null,
  };
}

export async function revokeAdminClientCredential(id: string) {
  const data = await adminAuthRequest<{ credential: AdminClientCredential; revoked: boolean }>(
    `/api/admin/client-credentials/${id}`,
    {
      method: "DELETE",
    }
  );
  return { ...data, credential: normalizeAdminClientCredential(data.credential) };
}

export type CampaignEmailRecipient = {
  id: string;
  queueId: string;
  campaignId: string;
  leadId: string;
  leadName: string;
  email: string;
  stage: number | null;
  status: string;
  attempts: number;
  retryable: boolean;
  updatedAt: string;
};

const campaignEmailRecipientsPath = "/api/admin/settings/outreach/campaign-email-recipients";

export function listCampaignEmailRecipients(campaignId: string, offset: number, limit: number, signal: AbortSignal) {
  const query = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  if (campaignId) query.set("campaign_id", campaignId);
  return adminAuthRequest<{ recipients: CampaignEmailRecipient[]; hasMore: boolean }>(
    campaignEmailRecipientsPath + "?" + query.toString(),
    { signal },
  );
}

export function retryCampaignEmailRecipient(queueId: string, deliveryId: string) {
  return adminAuthRequest<{ queued: boolean }>(
    campaignEmailRecipientsPath + "/" + encodeURIComponent(queueId) + "/" + encodeURIComponent(deliveryId) + "/retry",
    { method: "POST" },
  );
}
