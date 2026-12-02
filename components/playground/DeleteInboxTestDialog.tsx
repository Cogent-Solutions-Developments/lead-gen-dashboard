"use client";

import { useEffect, useRef } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteInboxTestDialog({ subject, busy, onClose, onConfirm }: {
  subject: string; busy: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else onClose(); }} aria-labelledby="delete-inbox-test-title" aria-describedby="delete-inbox-test-description" className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-zinc-300 bg-white p-6 shadow-xl backdrop:bg-black/40">
    <div className="flex items-start gap-3"><span className="rounded-full border border-red-100 bg-red-50 p-2 text-red-600"><Trash2 className="h-5 w-5" /></span><div className="min-w-0"><h2 id="delete-inbox-test-title" className="text-lg font-semibold text-zinc-900">Delete inbox test?</h2><p className="mt-2 break-words text-sm font-medium text-zinc-700">{subject}</p></div></div>
    <p id="delete-inbox-test-description" className="mt-4 text-sm leading-6 text-zinc-600">This removes the test and its recipients from Inbox Testing. Queued emails will be cancelled. Emails already handed off cannot be recalled.</p>
    <div className="mt-5 flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={onConfirm} className="bg-red-600 text-white hover:bg-red-700">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}Delete test</Button></div>
  </dialog>;
}
