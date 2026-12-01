"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import CampaignUploadForm from "@/components/campaigns/CampaignUploadForm";

export function PlaygroundUploadDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else onClose(); }} aria-label="Upload Playground campaign" className="m-auto w-[min(95vw,1100px)] max-h-[95dvh] overflow-auto rounded-2xl border border-slate-300 bg-white p-6 shadow-xl backdrop:bg-black/40">
    <button type="button" onClick={onClose} disabled={busy} className="mb-3 rounded border px-3 py-1">Close</button>
    <CampaignUploadForm playground onBusyChange={setBusy} onUploaded={id => { onClose(); router.push(`/playground/campaigns/${id}`); }} />
  </dialog>;
}
