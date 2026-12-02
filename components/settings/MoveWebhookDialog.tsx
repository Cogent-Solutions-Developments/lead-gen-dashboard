"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DepartmentMailWebhook, MailWebhookDepartment } from "@/lib/api";

export function MoveWebhookDialog({ webhook, busy, onClose, onConfirm }: {
  webhook: DepartmentMailWebhook; busy: boolean; onClose: () => void;
  onConfirm: (department: MailWebhookDepartment) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [department, setDepartment] = useState<MailWebhookDepartment>("sales");
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else onClose(); }} aria-labelledby="move-webhook-title" className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-zinc-300 bg-white p-6 shadow-xl backdrop:bg-black/40">
    <h2 id="move-webhook-title" className="text-lg font-semibold">Move to warm-up</h2>
    <p className="mt-3 text-sm leading-6 text-zinc-600">Choose the Playground department for {webhook.name}. This webhook URL and its department entries will leave the normal flow.</p>
    <div className="mt-4"><label htmlFor="move-webhook-department" className="block text-sm font-medium text-zinc-700">Playground department</label><select id="move-webhook-department" value={department} onChange={event => setDepartment(event.target.value as MailWebhookDepartment)} disabled={busy} className="mt-2 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3"><option value="sales">Sales</option><option value="delegate">Delegate</option><option value="production">Production</option></select></div>
    <div className="mt-5 flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => onConfirm(department)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Move webhook</Button></div>
  </dialog>;
}
