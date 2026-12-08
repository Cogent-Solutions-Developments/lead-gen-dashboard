"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRightLeft, CheckCircle2, Loader2, PauseCircle, Pencil, PlayCircle, RefreshCw, RotateCw, Trash2, Webhook } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { OutreachDeliverySettings } from "@/components/automated-outreach/OutreachDeliverySettings";
import { SettingsBackButton } from "@/components/settings/SettingsBackButton";
import {
  createDepartmentMailWebhook,
  deleteDepartmentMailWebhook,
  listDepartmentMailWebhooks,
  updateDepartmentMailWebhook,
  moveDepartmentMailWebhook,
  type DepartmentMailWebhook,
  type DepartmentMailWebhookDepartmentSummary,
  type MailWebhookDepartment,
} from "@/lib/apiRouter";

const DEFAULT_DEPARTMENTS: DepartmentMailWebhookDepartmentSummary[] = [
  { value: "sales", label: "Sales", webhookCount: 0, activeWebhookCount: 0, suggestedWebhookName: "Sales Mail Webhook 1" },
  { value: "delegate", label: "Delegate", webhookCount: 0, activeWebhookCount: 0, suggestedWebhookName: "Delegate Mail Webhook 1" },
  { value: "production", label: "Production", webhookCount: 0, activeWebhookCount: 0, suggestedWebhookName: "Production Mail Webhook 1" },
  { value: "status-outreach", label: "Status Outreach", webhookCount: 0, activeWebhookCount: 0, suggestedWebhookName: "Status Outreach Mail Webhook 1" },
];

function formatDateTime(value?: string | null) {
  if (!value) return "Never";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

function getErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const err = error as { response?: { data?: { detail?: string } | string }; message?: string };
    if (typeof err.response?.data === "string") return err.response.data;
    if (typeof err.response?.data === "object" && err.response?.data?.detail) return err.response.data.detail;
    if (typeof err.message === "string" && err.message.trim()) return err.message;
  }
  return "Please try again.";
}

function validateMakeWebhookUrl(value: string) {
  try {
    const parsed = new URL(value.trim());
    const hostname = parsed.hostname.toLowerCase();
    const supportedHost = hostname === "hook.make.com" || (hostname.startsWith("hook.") && hostname.endsWith(".make.com"));
    return parsed.protocol === "https:" && supportedHost && parsed.pathname !== "/";
  } catch {
    return false;
  }
}

function DeleteWebhookDialog({ target, busy, onClose, onConfirm }: {
  target: DepartmentMailWebhook | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <button type="button" aria-label="Close confirmation" className="absolute inset-0 bg-blue-950/35 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="delete-mail-webhook-title" className="admin-modal-panel relative z-[1] w-full max-w-md rounded-2xl border border-zinc-300 bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-red-100 bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-red-600">Delete mail webhook</p>
            <h2 id="delete-mail-webhook-title" className="mt-2 text-xl font-semibold text-slate-900">Remove this webhook?</h2>
            <p className="mt-3 break-words text-sm leading-relaxed text-zinc-600">
              {target.name} will stop receiving {target.departmentLabel.toLowerCase()} mail requests. The record remains available in the backend audit history.
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose} className="h-10 border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50">Cancel</Button>
          <Button type="button" disabled={busy} onClick={onConfirm} className="h-10 bg-red-600 px-4 text-white hover:bg-red-700 disabled:opacity-60">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
            Delete webhook
          </Button>
        </div>
      </div>
    </div>
  );
}

function RenameWebhookDialog({
  target,
  value,
  senderEmail,
  showSenderEmail,
  busy,
  onValueChange,
  onSenderEmailChange,
  onClose,
  onConfirm,
}: {
  target: DepartmentMailWebhook | null;
  value: string;
  senderEmail: string;
  showSenderEmail: boolean;
  busy: boolean;
  onValueChange: (value: string) => void;
  onSenderEmailChange: (email: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!target) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <button type="button" aria-label="Close rename dialog" className="absolute inset-0 bg-blue-950/35 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="rename-mail-webhook-title" className="admin-modal-panel relative z-[1] w-full max-w-md rounded-2xl border border-zinc-300 bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-blue-600"><Pencil className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <h2 id="rename-mail-webhook-title" className="text-xl font-semibold text-slate-900">{showSenderEmail ? "Edit mail webhook" : "Rename mail webhook"}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">Names are unique across all departments and remain reserved for audit history.</p>
          </div>
        </div>
        <div className="mt-5 space-y-1">
          <label className="block text-sm font-medium text-slate-700" htmlFor="rename-mail-webhook-name">Webhook name</label>
          <Input id="rename-mail-webhook-name" value={value} onChange={(event) => onValueChange(event.target.value)} maxLength={120} disabled={busy} autoFocus />
        </div>
        {showSenderEmail ? (
          <div className="mt-4 space-y-1">
            <label className="block text-sm font-medium text-slate-700" htmlFor="edit-mail-webhook-sender">Sender email</label>
            <Input id="edit-mail-webhook-sender" type="email" value={senderEmail} onChange={(event) => onSenderEmailChange(event.target.value)} maxLength={120} disabled={busy} />
            <p className="text-xs text-slate-500">Use the From address configured in the Make scenario.</p>
          </div>
        ) : null}
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose} className="h-10 border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50">Cancel</Button>
          <Button type="button" disabled={busy || value.trim().length < 3 || (value.trim() === target.name && (!showSenderEmail || senderEmail.trim() === (target.senderEmail ?? "")))} onClick={onConfirm} className="h-10 bg-blue-600 px-4 text-white hover:bg-blue-700 disabled:opacity-60">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Pencil className="mr-2 h-4 w-4" />}
            Save webhook
          </Button>
        </div>
      </div>
    </div>
  );
}

export function OutreachMailWebhookSettings({ onBack, initialDepartment = "sales", playground = false }: { playground?: boolean; onBack: () => void; initialDepartment?: MailWebhookDepartment }) {
  const defaults = useMemo(() => playground ? [{ ...DEFAULT_DEPARTMENTS[0], label: "Playground", suggestedWebhookName: "Playground Mail Webhook 1" }] : DEFAULT_DEPARTMENTS, [playground]);
  const [departments, setDepartments] = useState(defaults);
  const [webhooks, setWebhooks] = useState<DepartmentMailWebhook[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<MailWebhookDepartment>(playground ? "sales" : initialDepartment);
  const [webhookName, setWebhookName] = useState(() => defaults.find(group => group.value === initialDepartment)?.suggestedWebhookName ?? defaults[0].suggestedWebhookName);
  const [nameCustomized, setNameCustomized] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [newWebhookActive, setNewWebhookActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyWebhookId, setBusyWebhookId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentMailWebhook | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [renameTarget, setRenameTarget] = useState<DepartmentMailWebhook | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameSenderEmail, setRenameSenderEmail] = useState("");
  const [renaming, setRenaming] = useState(false);
  const canSetSenderEmail = playground || selectedDepartment === "sales";
  const canEditSenderEmail = !!renameTarget && (playground || renameTarget.department === "sales");

  const loadConfiguration = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listDepartmentMailWebhooks();
      // Keep every mail group visible even when a cached/older API response
      // contains only the original three departments.
      const summaries = Array.isArray(response.departments) ? response.departments : [];
      setDepartments(defaults.map(group => summaries.find(summary => summary.value === group.value) ?? group));
      setWebhooks(Array.isArray(response.items) ? response.items : []);
    } catch (error: unknown) {
      toast.error("Failed to load mail webhooks", { description: getErrorMessage(error) });
      setDepartments(defaults);
      setWebhooks([]);
    } finally {
      setLoading(false);
    }
  }, [defaults]);

  useEffect(() => {
    void loadConfiguration();
  }, [loadConfiguration]);

  const selectedSummary = useMemo(
    () => departments.find((department) => department.value === selectedDepartment) ?? DEFAULT_DEPARTMENTS.find((department) => department.value === selectedDepartment)!,
    [departments, selectedDepartment]
  );
  const selectedWebhooks = useMemo(
    () => webhooks.filter((webhook) => (playground || webhook.department === selectedDepartment) && !webhook.deletedAt),
    [playground, selectedDepartment, webhooks]
  );

  useEffect(() => {
    if (!nameCustomized) setWebhookName(selectedSummary.suggestedWebhookName);
  }, [nameCustomized, selectedSummary.suggestedWebhookName]);

  const selectDepartment = (department: MailWebhookDepartment) => {
    setSelectedDepartment(department);
    setNameCustomized(false);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = webhookName.trim();
    const normalizedUrl = webhookUrl.trim();
    if (normalizedName.length < 3) {
      toast.error("Enter a webhook name", { description: "Webhook names must contain at least 3 characters." });
      return;
    }
    if (!validateMakeWebhookUrl(normalizedUrl)) {
      toast.error("Enter a valid Make.com webhook URL", { description: "Use an HTTPS hook.make.com URL that includes the webhook token path." });
      return;
    }
    try {
      setCreating(true);
      await createDepartmentMailWebhook({
        department: selectedDepartment,
        name: normalizedName,
        webhookUrl: normalizedUrl,
        isActive: newWebhookActive,
        senderEmail: canSetSenderEmail ? senderEmail.trim() : undefined,
      });
      setWebhookUrl("");
      setSenderEmail("");
      setNameCustomized(false);
      setNewWebhookActive(true);
      toast.success("Mail webhook added", { description: `${selectedSummary.label} mail can now use this webhook.` });
      await loadConfiguration();
    } catch (error: unknown) {
      toast.error("Failed to add mail webhook", { description: getErrorMessage(error) });
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (webhook: DepartmentMailWebhook) => {
    try {
      setBusyWebhookId(webhook.id);
      await updateDepartmentMailWebhook(webhook.id, { isActive: !webhook.isActive });
      toast.success(webhook.isActive ? "Mail webhook deactivated" : "Mail webhook activated", { description: `${webhook.departmentLabel} mail routing has been updated.` });
      await loadConfiguration();
    } catch (error: unknown) {
      toast.error("Failed to update mail webhook", { description: getErrorMessage(error) });
    } finally {
      setBusyWebhookId(null);
    }
  };

  const openRenameDialog = (webhook: DepartmentMailWebhook) => {
    setRenameTarget(webhook);
    setRenameValue(webhook.name);
    setRenameSenderEmail(webhook.senderEmail ?? "");
  };

  const confirmRename = async () => {
    if (!renameTarget) return;
    const normalizedName = renameValue.trim();
    if (normalizedName.length < 3) {
      toast.error("Enter a webhook name", { description: "Webhook names must contain at least 3 characters." });
      return;
    }
    try {
      setRenaming(true);
      const sender = renameSenderEmail.trim();
      await updateDepartmentMailWebhook(renameTarget.id, {
        name: normalizedName,
        senderEmail: canEditSenderEmail && sender !== (renameTarget.senderEmail ?? "")
          ? sender : undefined,
      });
      toast.success("Mail webhook updated");
      setRenameTarget(null);
      setRenameValue("");
      await loadConfiguration();
    } catch (error: unknown) {
      toast.error("Failed to update mail webhook", { description: getErrorMessage(error) });
    } finally {
      setRenaming(false);
    }
  };

  const handleMove = async (webhook: DepartmentMailWebhook, department?: MailWebhookDepartment) => {
    setBusyWebhookId(webhook.id);
    try {
      const result = await moveDepartmentMailWebhook(webhook.id, playground ? "normal" : "playground", department);
      toast.success(playground ? "Webhook moved to normal campaigns" : "Webhook moved to Playground", {
        description: playground && result.movedEntries > 1 ? `${result.movedEntries} original department entries restored.` : result.webhook.name,
      });
      await loadConfiguration();
    } catch (error: unknown) {
      toast.error("Could not move webhook", { description: getErrorMessage(error) });
    } finally { setBusyWebhookId(null); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteDepartmentMailWebhook(deleteTarget.id);
      toast.success("Mail webhook deleted", { description: `${deleteTarget.departmentLabel} mail routing has been updated.` });
      setDeleteTarget(null);
      await loadConfiguration();
    } catch (error: unknown) {
      toast.error("Failed to delete mail webhook", { description: getErrorMessage(error) });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div className="flex flex-col gap-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <Card className="p-6">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            {playground ? <Button type="button" variant="ghost" onClick={onBack} className="mb-4 -ml-3 h-9 text-slate-600"><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />Playground</Button> : <SettingsBackButton onClick={onBack} />}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100"><Webhook className="h-5 w-5 text-blue-600" /></div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-400">{playground ? "Playground / Mail webhooks" : "Settings / Outreach Configuration / Mail webhook"}</p>
                <h2 className="font-semibold text-slate-900">{playground ? "Playground mail webhooks" : "Mail webhook"}</h2>
                <p className="text-sm text-slate-500">{playground ? "Manage Make.com webhooks for warm-up and Roundtable" : "Manage Make.com mail delivery webhooks by department"}</p>
              </div>
            </div>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadConfiguration()} disabled={loading || creating || deleting || renaming || Boolean(busyWebhookId)} className="border-slate-300 text-slate-700">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
        </div>

        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
          <div className="flex items-start gap-3"><RotateCw className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /><p className="leading-6">{playground ? "Playground email requests rotate through all active webhooks sequentially. A webhook URL cannot belong to both normal and Playground flows. Shared webhook URLs appear once, using the Sales entry when available. Moving back restores the original department entries." : "If a department has multiple active webhooks, email requests rotate through them sequentially. The same webhook may be used in different departments within one flow, but cannot be registered twice in one department. A webhook URL cannot belong to both normal and Playground flows. Moving a shared URL to warm-up uses one Sales entry; moving back restores its original department entries."}</p></div>
        </div>

        {!playground && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" role="tablist" aria-label="Mail webhook departments">
          {departments.map((department) => {
            const selected = department.value === selectedDepartment;
            return (
              <button key={department.value} type="button" role="tab" aria-selected={selected} onClick={() => selectDepartment(department.value)} className={`rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${selected ? "border-blue-300 bg-blue-50 text-blue-950" : "border-slate-300 bg-white text-slate-700 hover:border-blue-200 hover:bg-slate-50"}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{department.label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${department.activeWebhookCount > 0 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{department.activeWebhookCount} active</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">{department.webhookCount} {department.webhookCount === 1 ? "webhook" : "webhooks"} configured</p>
              </button>
            );
          })}
        </div>}

        <div className="mt-6 rounded-lg border border-slate-300 bg-slate-50/60 p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="font-semibold text-slate-900">Add {selectedSummary.label} webhook</h3><p className="text-sm text-slate-500">Enter the full URL once. Saved webhooks are masked after creation.</p></div>
            {selectedSummary.activeWebhookCount > 1 ? <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700"><RotateCw className="h-3.5 w-3.5" />Sequential rotation enabled</span> : null}
          </div>
          <form id="mail-webhook-create" className="grid gap-3 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)_auto_auto] lg:gap-y-1" onSubmit={handleCreate}>
            <div className="grid min-w-0 gap-1 lg:row-span-3 lg:grid-rows-subgrid">
              <label className="block text-sm font-medium text-slate-700" htmlFor="mail-webhook-name">Webhook name</label>
              <Input id="mail-webhook-name" className="h-10" value={webhookName} onChange={(event) => { setWebhookName(event.target.value); setNameCustomized(true); }} maxLength={120} placeholder="Sales Mail Webhook 1" autoComplete="off" disabled={creating} required />
              <p className="text-xs text-slate-500">Unique suggestion — edit it if you prefer another name.</p>
            </div>
            <div className="grid min-w-0 gap-1 lg:row-span-3 lg:grid-rows-subgrid">
              <label className="block text-sm font-medium text-slate-700" htmlFor="mail-webhook-url">Make.com webhook URL</label>
              <Input id="mail-webhook-url" className="h-10" type="url" value={webhookUrl} onChange={(event) => setWebhookUrl(event.target.value)} placeholder="https://hook.make.com/..." autoComplete="off" disabled={creating} required />
              <p className="text-xs text-slate-500">Stored securely and masked after saving.</p>
            </div>
            <label className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 lg:col-start-3 lg:row-start-2">
              <input type="checkbox" checked={newWebhookActive} onChange={(event) => setNewWebhookActive(event.target.checked)} disabled={creating} className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900" />Active now
            </label>
            <Button type="submit" disabled={creating || webhookName.trim().length < 3 || !webhookUrl.trim()} className="h-10 lg:col-start-4 lg:row-start-2">{creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Webhook className="mr-2 h-4 w-4" />}Add webhook</Button>
            {canSetSenderEmail ? (
              <div className="grid gap-1 lg:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="mail-webhook-sender">Sender email</label>
                <Input id="mail-webhook-sender" type="email" value={senderEmail} onChange={(event) => setSenderEmail(event.target.value)} maxLength={120} disabled={creating} />
                <p className="text-xs text-slate-500">Match the From address in Make to make it available for Roundtable campaigns.</p>
              </div>
            ) : null}
          </form>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-300">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-100/80 text-xs uppercase tracking-wide text-slate-600"><tr><th className="px-3 py-2">Webhook</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Selections</th><th className="px-3 py-2">Last selected</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {selectedWebhooks.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-500">{loading ? `Loading ${selectedSummary.label.toLowerCase()} webhooks...` : `No ${selectedSummary.label.toLowerCase()} mail webhooks configured.`}</td></tr>
              ) : selectedWebhooks.map((webhook) => {
                const busy = busyWebhookId === webhook.id;
                return (
                  <tr key={webhook.id} className="bg-white">
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900">{webhook.name}</p>
                      {webhook.senderEmail ? <p className="mt-1 text-xs text-slate-600">{webhook.senderEmail}</p> : null}
                      <p className="mt-1 font-mono text-xs text-slate-600">{webhook.webhookUrlMasked}</p>
                      <p className="mt-1 text-xs text-slate-400">Added {formatDateTime(webhook.createdAt)}</p>
                    </td>
                    <td className="px-3 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${webhook.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{webhook.isActive ? <CheckCircle2 className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}{webhook.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="px-3 py-3 text-slate-600">{webhook.selectionCount}</td>
                    <td className="px-3 py-3 text-slate-500">{formatDateTime(webhook.lastSelectedAt)}</td>
                    <td className="px-3 py-3"><div className="flex items-center justify-end gap-2">
                      <Button type="button" variant="outline" disabled={busy || deleting || renaming} onClick={() => openRenameDialog(webhook)} aria-label={`Edit ${webhook.name}`} className="h-9 border-slate-300 px-3 text-slate-700"><Pencil className="h-4 w-4" /></Button>
                      <Button type="button" variant="outline" disabled={busy || deleting || renaming} onClick={() => void handleMove(webhook)} className="h-9 border-blue-200 text-blue-700"><ArrowRightLeft className="mr-2 h-4 w-4" />{playground ? "Move to normal" : "Move to warm-up"}</Button>
                      <Button type="button" variant="outline" disabled={busy || deleting || renaming} onClick={() => void handleStatusChange(webhook)} className="h-9 border-slate-300 text-slate-700">
                        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : webhook.isActive ? <PauseCircle className="mr-2 h-4 w-4" /> : <PlayCircle className="mr-2 h-4 w-4" />}{webhook.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      <Button type="button" variant="outline" disabled={busy || deleting || renaming} onClick={() => setDeleteTarget(webhook)} aria-label={`Delete ${webhook.name}`} className="h-9 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {selectedDepartment === "status-outreach" && <OutreachDeliverySettings />}
      <DeleteWebhookDialog target={deleteTarget} busy={deleting} onClose={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={() => void confirmDelete()} />
      <RenameWebhookDialog
        target={renameTarget}
        value={renameValue}
        senderEmail={renameSenderEmail}
        showSenderEmail={canEditSenderEmail}
        busy={renaming}
        onValueChange={setRenameValue}
        onSenderEmailChange={setRenameSenderEmail}
        onClose={() => { if (!renaming) { setRenameTarget(null); setRenameValue(""); } }}
        onConfirm={() => void confirmRename()}
      />
    </motion.div>
  );
}
