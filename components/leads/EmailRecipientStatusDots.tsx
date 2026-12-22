import { recipientStatusLabels, type emailTrackingRows } from "@/lib/campaignEmailTracking";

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
