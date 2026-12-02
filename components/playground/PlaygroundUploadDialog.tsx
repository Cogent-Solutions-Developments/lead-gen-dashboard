"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { playgroundHref } from "@/lib/playgroundScope";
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
  return <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else onClose(); }} aria-label="Upload Playground campaign" className="m-auto w-[min(95vw,1100px)] max-h-[95dvh] overflow-auto xl:overflow-visible rounded-2xl border border-slate-300 bg-white p-6 shadow-xl backdrop:bg-black/40">
    <CampaignUploadForm playground onClose={onClose} onBusyChange={setBusy} onUploaded={id => { onClose(); router.push(playgroundHref(`/campaigns/${id}`)); }} />
  </dialog>;
}
