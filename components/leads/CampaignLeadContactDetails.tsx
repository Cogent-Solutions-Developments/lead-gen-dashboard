"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { ChevronDown, Copy, Mail, Phone, X } from "lucide-react";
import { initialEmailSummary, recipientStatusLabels, type emailTrackingRows } from "@/lib/campaignEmailTracking";
import { Button } from "@/components/ui/button";

type EmailRows = ReturnType<typeof emailTrackingRows>;
type WhatsAppStatus = "pending" | "queued" | "sending" | "sent" | "failed";

const whatsappStates: Record<WhatsAppStatus, [string, string, string]> = {
  pending: ["Not sent", "bg-zinc-300", "text-zinc-500"],
  queued: ["Queued", "bg-amber-400", "text-amber-700 dark:text-amber-300"],
  sending: ["Sending", "bg-amber-400", "text-amber-700 dark:text-amber-300"],
  sent: ["Sent", "bg-emerald-500", "text-emerald-700 dark:text-emerald-300"],
  failed: ["Failed", "bg-rose-500", "text-rose-700 dark:text-rose-300"],
};

const detailButtonClass = "inline-flex min-h-7 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

export function CampaignLeadContactSummary({ emails, phones, links, onOpen }: {
  emails: string[];
  phones: string[];
  links?: ReactNode;
  onOpen: () => void;
}) {
  const [email] = emails;
  const [phone] = phones;
  const additional = Math.max(0, emails.length - 1) + Math.max(0, phones.length - 1);
  return (
    <div className="flex w-fit max-w-full items-center gap-2">
      {(email || phone) && (
        <div className="w-44 min-w-0 space-y-1">
          {email && (
            <div className="flex items-start gap-1.5 text-xs text-zinc-700 dark:text-zinc-200">
              <Mail className="mt-px h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
              <span className="[overflow-wrap:anywhere]">{email}</span>
            </div>
          )}
          {phone && (
            <div className="flex items-start gap-1.5 text-xs text-zinc-700 dark:text-zinc-200">
              <Phone className="mt-px h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
              <span className="tabular-nums [overflow-wrap:anywhere]">{phone}</span>
            </div>
          )}
        </div>
      )}
      {additional > 0 && (
        <button type="button" aria-haspopup="dialog" aria-label={`Show ${additional} more contact details`}
          onClick={onOpen} className={`${detailButtonClass} shrink-0 whitespace-nowrap`}>
          +{additional} more
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
      {links}
    </div>
  );
}

export function CampaignLeadSentSummary({ emailRows, whatsappStatus, whatsappIcon, onOpen }: {
  emailRows: EmailRows;
  whatsappStatus?: WhatsAppStatus;
  whatsappIcon?: ReactNode;
  onOpen: () => void;
}) {
  const { sent, total } = initialEmailSummary(emailRows);
  const whatsapp = whatsappStatus ? whatsappStates[whatsappStatus] : undefined;
  const emailLabel = total ? `Initial email: ${sent} of ${total} addresses sent.` : "No current email addresses.";
  const states = emailRows.filter(({ isCurrent }) => isCurrent).flatMap(({ deliveries }) => deliveries.map(({ status }) => status));
  const failed = states.includes("failed");
  const uncertain = states.includes("uncertain");
  const needsAttention = failed || uncertain;
  const hasWorkInProgress = states.some((status) => ["queued", "locked", "submitting", "sending", "awaiting_callback", "delivered_to_make", "retry"].includes(status));
  const emailIconColor = failed ? "text-rose-700 dark:text-rose-300"
    : uncertain || hasWorkInProgress || (sent > 0 && sent < total) ? "text-amber-700 dark:text-amber-300"
      : sent > 0 ? "text-blue-700 dark:text-blue-300" : "text-zinc-500";
  const emailNotice = needsAttention ? " Some email deliveries need attention." : "";
  const label = `Delivery details. ${whatsapp ? `WhatsApp: ${whatsapp[0]}. ` : ""}${emailLabel}${emailNotice}`;
  return (
    <button type="button" aria-haspopup="dialog" aria-label={label} title={label}
      className={`${detailButtonClass} whitespace-nowrap`} onClick={onOpen}>
      {whatsapp && (
        <span className={`inline-flex items-center ${whatsapp[2]}`} aria-hidden="true">
          {whatsappIcon}
        </span>
      )}
      <span className={`inline-flex items-center gap-1 ${whatsapp ? "border-l border-zinc-200 pl-1.5 dark:border-zinc-700" : ""}`} aria-hidden="true">
        <Mail className={`h-3.5 w-3.5 ${emailIconColor}`} />
        <span className="tabular-nums">
          {total ? `${sent}/${total}` : "—"}
        </span>
      </span>
      <ChevronDown className="h-3 w-3 text-zinc-500" aria-hidden="true" />
    </button>
  );
}

function DeliveryLabel({ label, color }: { label: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-zinc-700 dark:text-zinc-200">
      <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden="true" />
      <span className={label === "Pending" ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}

function CopyContactValue({ kind, value, onCopy }: {
  kind: "email" | "phone number";
  value: string;
  onCopy: (value: string) => void;
}) {
  return (
    <Button type="button" variant="ghost" size="icon" onClick={() => onCopy(value)}
      aria-label={`Copy ${kind} ${value}`} title={`Copy ${kind}`} className="h-8 w-8 shrink-0 text-zinc-600 dark:text-zinc-300">
      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
    </Button>
  );
}

export function CampaignLeadContactDialog({
  leadName, phones, emailRows, whatsappStatus, whatsappIcon, onCopy, onClose,
}: {
  leadName: string;
  phones: string[];
  emailRows: EmailRows;
  whatsappStatus?: WhatsAppStatus;
  whatsappIcon?: ReactNode;
  onCopy?: (value: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  const whatsapp = whatsappStatus ? whatsappStates[whatsappStatus] : undefined;

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
      <div>
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-zinc-200 bg-white px-5 py-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold">Contact &amp; delivery</h2>
            <p className="mt-0.5 break-words text-sm text-zinc-600 dark:text-zinc-300">{leadName}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close contact and delivery details" onClick={onClose} className="-mr-1 h-8 w-8 shrink-0">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>
        <div className="space-y-5 px-5 py-4 text-sm">
          {emailRows.length > 0 && (
            <section aria-label="Email addresses and delivery">
              <h3 className="font-semibold">Email</h3>
              <ul className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-700 dark:border-zinc-700">
                {emailRows.map(({ email, isCurrent, deliveries }) => {
                  const latest = deliveries[deliveries.length - 1];
                  const [label, color] = recipientStatusLabels[latest.status] ?? ["Unknown", "bg-zinc-300"];
                  const statusLabel = `${latest.stage ? `Follow-up ${latest.stage}` : "Initial email"}: ${label}`;
                  return (
                    <li key={email} className="px-3 py-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="break-all font-medium">{email}</span>
                          {!isCurrent && <span className="ml-2 text-xs text-zinc-600 dark:text-zinc-300">Previous address</span>}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span role="img" aria-label={statusLabel} title={statusLabel} className={`h-2 w-2 rounded-full ${color}`} />
                          {onCopy && <CopyContactValue kind="email" value={email} onCopy={onCopy} />}
                        </div>
                      </div>
                      {deliveries.length > 1 && (
                        <div className="mt-1 space-y-1 pb-1 text-xs">
                          {deliveries.map(({ stage, status }) => {
                            const [stageLabel, stageColor] = recipientStatusLabels[status] ?? ["Unknown", "bg-zinc-300"];
                            return (
                              <div key={stage} className="flex items-center justify-between gap-2">
                                <span className="text-zinc-600 dark:text-zinc-300">{stage ? `Follow-up ${stage}` : "Initial email"}</span>
                                <DeliveryLabel label={stageLabel} color={stageColor} />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {(phones.length > 0 || (whatsapp && whatsappStatus !== "pending")) && (
            <section aria-label="Phone numbers and WhatsApp delivery">
              {phones.length > 0 && (
                <>
                  <h3 className="font-semibold">Phone numbers</h3>
                  <ul className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-700 dark:border-zinc-700">
                    {phones.map((phone) => (
                      <li key={phone} className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="break-all tabular-nums">{phone}</span>
                        {onCopy && <CopyContactValue kind="phone number" value={phone} onCopy={onCopy} />}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {whatsapp && (
                <div aria-label="Lead WhatsApp status" className="mt-2 flex items-center justify-between gap-3 px-1 text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200">{whatsappIcon} WhatsApp</span>
                  <DeliveryLabel label={whatsapp[0]} color={whatsapp[1]} />
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
