import type { emailTrackingRows } from "@/lib/campaignEmailTracking";

const recipientStatusLabels: Record<string, [string, string]> = {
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

export function EmailRecipientStatusDots({ rows }: { rows: ReturnType<typeof emailTrackingRows> }) {
  return (
  <div className="flex flex-col gap-2">
    {rows.map(({ email, deliveries }) => {
      const latest = deliveries[deliveries.length - 1];
      const [, color] = recipientStatusLabels[latest.status] ?? recipientStatusLabels.pending;
      const description = [email, ...deliveries.map(({ stage, status: state }) => {
        const [label] = recipientStatusLabels[state] ?? recipientStatusLabels.pending;
        return (stage ? "Follow-up " + stage : "Initial email") + " · " + label;
      })].join(" · ");
      return (
        <span
          key={email}
          className={"inline-block h-3 w-3 rounded-full " + color}
          title={description}
          aria-label={description}
        />
      );
    })}
  </div>
  );
}
