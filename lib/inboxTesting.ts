import type { EmailRecipientDelivery } from "@/lib/campaignEmailTracking";
import { apiClient } from "@/lib/apiClient";
import type { DepartmentMailWebhook } from "@/lib/api";

export type InboxRecipientInput = { email: string; name: string; designation: string; additionalEmails?: string[] };
export type InboxTestRecipient = InboxRecipientInput & {
  id: string; subject: string; body: string; status: string; error: string | null;
  dueAt: string | null; updatedAt: string | null;
  emailAddresses?: string[];
  emailRecipientDeliveries?: (EmailRecipientDelivery & { retryable?: boolean })[];
};
export type InboxTest = {
  id: string; subject: string; body: string; createdAt: string;
  webhook: DepartmentMailWebhook | null; recipients: InboxTestRecipient[];
};
export type InboxTestOverview = {
  webhooks: DepartmentMailWebhook[];
  tests: { id: string; subject: string; webhookName: string; createdAt: string }[];
  total: number;
};
export const INBOX_TEMPLATE = {
  subject: "Inbox delivery test for {{first_name}}",
  body: "Hi {{first_name}},\n\nThis is a test email to check our mail sending flow. Please confirm that you received it.\n\nThank you,\nThe outreach team",
} as const;
export const INBOX_STATUS_LABELS: Record<string, string> = {
  ready: "Ready", queued: "Queued", retry: "Retrying", locked: "Processing", sending: "Sending",
  delivered_to_make: "Awaiting confirmation", sent: "Sent", partial: "Partially sent", failed: "Failed", cancelled: "Cancelled",
};
export function inboxRecipientEmails(recipient: InboxTestRecipient): string[] {
  return recipient.emailAddresses?.length ? recipient.emailAddresses : [recipient.email];
}

export function canSendInboxRecipient(recipient: InboxTestRecipient): boolean {
  if (recipient.emailRecipientDeliveries?.length) {
    return ["sent", "failed"].includes(recipient.status)
      && recipient.emailRecipientDeliveries.some(row => row.retryable);
  }
  return ["ready", "failed", "cancelled"].includes(recipient.status);
}

export async function getInboxTestingOverview(signal?: AbortSignal, offset = 0) {
  return (await apiClient.get<InboxTestOverview>("/api/admin/playground/inbox-testing", { signal, params: { offset } })).data;
}
export async function getInboxTest(id: string, signal?: AbortSignal) {
  return (await apiClient.get<InboxTest>(`/api/admin/playground/inbox-testing/${encodeURIComponent(id)}`, { signal })).data;
}
export async function createInboxTest(payload: { webhookId: string; subject: string; body: string; recipients: InboxRecipientInput[] }, key: string) {
  return (await apiClient.post<InboxTest>("/api/admin/playground/inbox-testing", payload, { headers: { "Idempotency-Key": key } })).data;
}
export async function deleteInboxTest(id: string) {
  return (await apiClient.delete<{ ok: boolean; deleted: boolean; id: string; cancelledEmails: number }>(
    `/api/admin/playground/inbox-testing/${encodeURIComponent(id)}`
  )).data;
}

export async function sendInboxTest(id: string, leadIds: string[]) {
  return (await apiClient.post<{ test: InboxTest; results: { id: string; queued: boolean; message?: string }[] }>(
    `/api/admin/playground/inbox-testing/${encodeURIComponent(id)}/send`, { leadIds }
  )).data;
}
