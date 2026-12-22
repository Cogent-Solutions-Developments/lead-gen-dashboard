export type EmailRecipientDelivery = {
  email: string;
  stage: number;
  status: string;
};

export function campaignLeadEmails(primary: unknown, channels: unknown): string[] {
  const entries = channels && typeof channels === "object" && "emails" in channels && Array.isArray(channels.emails)
    ? channels.emails : [];
  const emails = new Map<string, string>();
  for (const raw of [primary, ...entries.map((item) => item?.value)]) {
    if (typeof raw !== "string") continue;
    const email = raw.trim();
    if (email && !emails.has(email.toLowerCase())) emails.set(email.toLowerCase(), email);
  }
  return [...emails.values()];
}

export function normalizeEmailRecipientDeliveries(raw: unknown): EmailRecipientDelivery[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item.email !== "string" || !item.email.trim() ||
      !Number.isInteger(item.stage) || item.stage < 0 || typeof item.status !== "string") return [];
    return [{ email: item.email.trim(), stage: item.stage, status: item.status }];
  });
}

export function emailTrackingRows(
  emails: string[],
  deliveries: EmailRecipientDelivery[],
  primary: string,
  legacyStatus?: string,
) {
  const rows = new Map(emails.map((email) => [email.toLowerCase(), { email, isCurrent: true, deliveries: [] as EmailRecipientDelivery[] }]));
  const hasInitialTracking = deliveries.some(({ stage }) => stage === 0);
  for (const delivery of deliveries) {
    const key = delivery.email.toLowerCase();
    const row = rows.get(key);
    if (row) row.deliveries.push(delivery);
    else rows.set(key, { email: delivery.email, isCurrent: false, deliveries: [delivery] });
  }
  return [...rows.values()].map(({ email, isCurrent, deliveries }) => {
    if (isCurrent && !deliveries.some(({ stage }) => stage === 0)) {
      const status = !hasInitialTracking && email.toLowerCase() === primary.trim().toLowerCase()
        ? legacyStatus || "pending" : "pending";
      deliveries.push({ email, stage: 0, status });
    }
    return { email, isCurrent, deliveries: deliveries.sort((left, right) => left.stage - right.stage) };
  });
}

export const recipientStatusLabels: Record<string, [string, string]> = {
  pending: ["Pending", "bg-zinc-300"],
  queued: ["Queued", "bg-amber-400"],
  locked: ["Queued", "bg-amber-400"],
  submitting: ["Sending", "bg-amber-400"],
  sending: ["Sending", "bg-amber-400"],
  awaiting_callback: ["Awaiting confirmation", "bg-amber-400"],
  delivered_to_make: ["Awaiting confirmation", "bg-amber-400"],
  uncertain: ["Needs reconciliation", "bg-amber-500"],
  retry: ["Retry scheduled", "bg-amber-400"],
  sent: ["Sent", "bg-blue-500"],
  failed: ["Failed", "bg-rose-500"],
  skipped: ["Skipped", "bg-zinc-400"],
  suppressed: ["Suppressed", "bg-zinc-400"],
  cancelled: ["Cancelled", "bg-zinc-400"],
  ready: ["Ready", "bg-zinc-300"],
};

export function initialEmailSummary(rows: ReturnType<typeof emailTrackingRows>) {
  const current = rows.filter((row) => row.isCurrent);
  const sent = current.filter((row) => row.deliveries.some((delivery) => delivery.stage === 0 && delivery.status === "sent")).length;
  return { sent, total: current.length };
}
