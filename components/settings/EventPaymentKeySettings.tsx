"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowLeft, CalendarDays, Check, ChevronLeft, ChevronRight, CircleAlert, Copy, Eye, Hash, KeyRound,
  LoaderCircle, LockKeyhole, Plus, RefreshCw, RotateCw, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import { configurationError } from "@/lib/whatsappConfiguration";

const endpoint = "/api/admin/settings/event-payments/keys";
const validSlug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const environmentVariable = "SUPERNIZO_EVENT_PAYMENT_API_KEY";
const mono = "font-[family-name:ui-monospace,Consolas,monospace]";
const primaryButton = "bg-blue-700 text-white hover:bg-blue-800 focus-visible:ring-blue-500/50";

function subscribeToViewport(onResize: () => void) {
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize);
}

function getKeysPerPage() {
  if (window.innerWidth < 860 || window.innerHeight < 780) return 2;
  return window.innerHeight < 900 ? 3 : 5;
}

type EventKey = {
  event_slug: string;
  key_prefix: string | null;
  revision: number;
  viewable: boolean;
};
type VisibleKey = { event_slug: string; key: string };
type KeyAction = { kind: "rotate" | "delete"; item: EventKey };
type DialogState = { kind: "secret"; item: VisibleKey } | KeyAction;
type Request = { kind: "view"; eventSlug: string } | { kind: "refresh" | "generate" | "rotate" | "delete" };
type RequestError = { kind: Request["kind"]; message: string };

function ErrorNotice({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-5 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
    </p>
  );
}

const dialogDetails = {
  secret: { title: "Payment key", icon: KeyRound, tone: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200" },
  rotate: { title: "Rotate payment key?", icon: RotateCw, tone: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200" },
  delete: { title: "Delete payment key?", icon: Trash2, tone: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200" },
};

function PaymentKeyDialog({ dialog, busy, error, onClose, onConfirm }: {
  dialog: DialogState;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const elementRef = useRef<HTMLDialogElement>(null);
  const dismissRef = useRef<HTMLButtonElement>(null);
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null);
  const secret = dialog.kind === "secret" ? dialog.item : null;
  const deleting = dialog.kind === "delete";
  const { title, icon: Icon, tone } = dialogDetails[dialog.kind];

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    element.showModal();
    dismissRef.current?.focus();
    return () => element.close();
  }, []);

  async function copyKey() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.key);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <dialog
      ref={elementRef}
      aria-labelledby="payment-key-dialog-title"
      aria-describedby="payment-key-dialog-event payment-key-dialog-description"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card text-card-foreground shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone)}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="payment-key-dialog-title" className="text-xl font-semibold tracking-tight">{title}</h2>
            <p id="payment-key-dialog-event" className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{dialog.item.event_slug}</p>
          </div>
        </div>
        <p id="payment-key-dialog-description" className="text-sm leading-6 text-muted-foreground">
          {secret ? (
            <>For AIMUP, set this key as <code className={cn("text-xs font-medium text-card-foreground [overflow-wrap:anywhere]", mono)}>{environmentVariable}</code> in the event server’s environment.</>
          ) : deleting ? (
            "This key will stop working immediately. The event’s checkout will need a new key. Payment records will still be available in Supernizo."
          ) : (
            "The current key will stop working immediately. Copy the replacement into the event server’s private payment configuration."
          )}
        </p>
        {secret && (
          <Input
            aria-label="Payment key"
            readOnly
            autoComplete="off"
            spellCheck={false}
            value={secret.key}
            onFocus={event => event.currentTarget.select()}
            className={cn("h-11 rounded-lg bg-muted/50", mono)}
          />
        )}
        {error && <ErrorNotice message={error} />}
        {copyStatus === "failed" && <ErrorNotice message="Select the key and copy it manually." />}
        <span role="status" className="sr-only">{copyStatus === "copied" ? "Payment key copied to clipboard" : ""}</span>
      </div>
      <div className="flex flex-wrap justify-end gap-2.5 border-t border-border bg-muted/30 px-5 py-4 sm:px-6">
        <Button ref={dismissRef} type="button" variant="outline" disabled={busy} onClick={onClose} className="h-10 rounded-lg bg-card">
          {secret ? "Hide key" : "Cancel"}
        </Button>
        {secret ? (
          <Button type="button" className={cn("h-10 rounded-lg", primaryButton)} onClick={() => void copyKey()}>
            {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyStatus === "copied" ? "Copied" : "Copy key"}
          </Button>
        ) : (
          <Button
            type="button"
            variant={deleting ? "destructive" : "default"}
            className={cn("h-10 rounded-lg", !deleting && primaryButton)}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <Icon aria-hidden="true" />}
            {deleting ? "Delete key" : "Rotate key"}
          </Button>
        )}
      </div>
    </dialog>
  );
}

export function EventPaymentKeySettings() {
  const [items, setItems] = useState<EventKey[]>([]);
  const [requestedPage, setRequestedPage] = useState(1);
  const [slug, setSlug] = useState("");
  const [slugError, setSlugError] = useState("");
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState<Request | null>({ kind: "refresh" });
  const [error, setError] = useState<RequestError | null>(null);
  const requestInFlight = useRef(false);
  const slugInput = useRef<HTMLInputElement>(null);
  const keysHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const busy = pending !== null;
  const dialogOpen = dialog !== null;
  const pageSize = useSyncExternalStore(subscribeToViewport, getKeysPerPage, () => 5);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, items.length);

  // Keep the current page valid when a refresh, deletion, or resize removes the last page.
  if (page !== requestedPage) setRequestedPage(page);

  const runRequest = useCallback(async (request: Request, operation: () => Promise<void>) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setPending(request);
    setError(null);
    try {
      await operation();
    } catch (err) {
      setError({ kind: request.kind, message: configurationError(err) });
    } finally {
      requestInFlight.current = false;
      setPending(null);
    }
  }, []);

  const refresh = useCallback(() => runRequest({ kind: "refresh" }, async () => {
    const { data } = await apiClient.get<{ items: EventKey[] }>(endpoint);
    setItems(data.items);
    setLoaded(true);
  }), [runRequest]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (dialogOpen || !returnFocus.current) return;
    const trigger = returnFocus.current;
    returnFocus.current = null;
    if (trigger.isConnected) trigger.focus();
    else keysHeading.current?.focus();
  }, [dialogOpen]);

  function issue(eventSlug: string, revision?: number) {
    const kind = revision === undefined ? "generate" : "rotate";
    return runRequest({ kind }, async () => {
      const { data } = await apiClient.post<EventKey & VisibleKey>(
        `${endpoint}/${encodeURIComponent(eventSlug)}`,
        revision === undefined ? {} : { revision },
      );
      const { event_slug, key, key_prefix, viewable } = data;
      setItems(current => [
        ...current.filter(item => item.event_slug !== event_slug),
        { event_slug, key_prefix, revision: data.revision, viewable },
      ].sort((a, b) => a.event_slug.localeCompare(b.event_slug)));
      if (kind === "generate") {
        setSlug("");
        returnFocus.current = slugInput.current;
      }
      setDialog({ kind: "secret", item: { event_slug, key } });
    });
  }

  function view(item: EventKey, trigger: HTMLButtonElement) {
    return runRequest({ kind: "view", eventSlug: item.event_slug }, async () => {
      const { data } = await apiClient.get<VisibleKey>(`${endpoint}/${encodeURIComponent(item.event_slug)}`);
      returnFocus.current = trigger;
      setDialog({ kind: "secret", item: data });
    });
  }

  function openAction(kind: KeyAction["kind"], item: EventKey, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setError(null);
    setDialog({ kind, item });
  }

  function confirmAction() {
    if (!dialog || dialog.kind === "secret") return;
    const { event_slug: eventSlug, revision } = dialog.item;
    if (dialog.kind === "rotate") {
      void issue(eventSlug, revision);
      return;
    }
    void runRequest({ kind: "delete" }, async () => {
      await apiClient.delete(`${endpoint}/${encodeURIComponent(eventSlug)}`, { params: { revision } });
      setItems(current => current.filter(item => item.event_slug !== eventSlug));
      setDialog(null);
      toast.success("Payment key deleted");
    });
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || busy) return;
    const eventSlug = slug.trim();
    if (!validSlug.test(eventSlug)) {
      setSlugError(eventSlug ? "Start with a lowercase letter or number. Use only lowercase letters, numbers, and hyphens." : "Enter an event slug.");
      slugInput.current?.focus();
      return;
    }
    setSlugError("");
    void issue(eventSlug);
  }

  const refreshing = pending?.kind === "refresh";
  const generating = pending?.kind === "generate";

  return (
    <div className="@container mx-auto w-full max-w-7xl space-y-6 pb-10 lg:pb-2 lg:pt-2">
      <header className="space-y-4 sm:space-y-5">
        <Link href="/settings" className="inline-flex min-h-8 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-card-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500">
          <ArrowLeft className="size-4" aria-hidden="true" /> All settings
        </Link>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-card-foreground sm:text-4xl">Event Payment Keys</h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-6 text-muted-foreground">
            Manage the API keys that connect your event websites to Supernizo checkout.
          </p>
        </div>
      </header>

      <div className="grid gap-5 @min-[50rem]:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] @min-[50rem]:gap-y-6">
        <Card role="region" aria-labelledby="generate-payment-key" className="min-w-0 gap-0 rounded-2xl border-border p-5 sm:p-6 @min-[50rem]:col-start-1 @min-[50rem]:row-start-1">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 ring-inset dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20">
              <KeyRound className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="generate-payment-key" className="text-lg font-semibold tracking-tight">Generate a key</h2>
              <p className="text-sm leading-6 text-muted-foreground">Use the slug from your event server’s configuration.</p>
            </div>
          </div>

          <form noValidate onSubmit={generate} className="mt-5">
            <label htmlFor="payment-event-slug" className="mb-2 block text-sm font-medium">Event slug</label>
            <div className="grid gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="relative min-w-0">
                <Hash className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  ref={slugInput}
                  id="payment-event-slug"
                  placeholder="e.g. aimup-nigeria-2027"
                  required
                  maxLength={80}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={generating}
                  aria-invalid={Boolean(slugError)}
                  aria-describedby="payment-event-slug-hint"
                  value={slug}
                  onChange={event => {
                    setSlug(event.target.value);
                    setSlugError("");
                    if (error?.kind === "generate") setError(null);
                  }}
                  className="h-11 rounded-lg bg-background/60 pl-9 focus-visible:border-blue-500 focus-visible:ring-blue-500/25"
                />
              </div>
              <p id="payment-event-slug-hint" role={slugError ? "alert" : undefined} className={cn("text-xs leading-5 sm:row-start-2", slugError ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground")}>
                {slugError || "Use lowercase letters, numbers, and hyphens."}
              </p>
              <Button type="submit" disabled={busy || !loaded} className={cn("h-11 rounded-lg px-4 has-[>svg]:px-4 sm:col-start-2 sm:row-start-1", primaryButton)}>
                {generating ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {generating ? "Generating…" : "Generate key"}
              </Button>
            </div>
            {error?.kind === "generate" && <div className="mt-3"><ErrorNotice message={error.message} /></div>}
          </form>
        </Card>

        <Card role="region" aria-labelledby="configured-payment-keys" className="min-w-0 gap-0 overflow-hidden rounded-2xl border-border p-0 @min-[50rem]:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <h2 id="configured-payment-keys" ref={keysHeading} tabIndex={-1} className="text-lg font-semibold tracking-tight">Configured keys</h2>
              {loaded && <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 tabular-nums dark:bg-blue-500/15 dark:text-blue-200">{items.length} {items.length === 1 ? "key" : "keys"}</span>}
            </div>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void refresh()} className="h-9 rounded-lg bg-card">
              <RefreshCw className={cn(refreshing && "motion-safe:animate-spin")} aria-hidden="true" /> Refresh
            </Button>
          </div>

          {(error?.kind === "refresh" || error?.kind === "view") && (
            <div className="border-t border-border px-4 py-4 sm:px-6"><ErrorNotice message={error.message} /></div>
          )}

          {!loaded && refreshing && (
            <div role="status" className="flex items-center gap-2.5 border-t border-border px-4 py-8 text-sm text-muted-foreground sm:px-6">
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Loading payment keys…
            </div>
          )}

          {loaded && items.length === 0 && (
            <div className="flex flex-col items-center border-t border-border bg-muted/25 px-4 py-9 text-center">
              <span className="grid size-11 place-items-center rounded-xl border border-border bg-card text-muted-foreground">
                <KeyRound className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold">No payment keys yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Generate a key using your event slug to get started.</p>
            </div>
          )}

          {items.length > 0 && (
            <table id="configured-payment-key-list" role="table" aria-labelledby="configured-payment-keys" className="block w-full border-t border-border text-left @3xl:table @3xl:table-fixed">
              <thead role="rowgroup" className="sr-only bg-muted/60 text-xs font-semibold text-muted-foreground @3xl:not-sr-only @3xl:table-header-group">
                <tr role="row">
                  <th role="columnheader" scope="col" className="px-6 py-2.5">Event slug</th>
                  <th role="columnheader" scope="col" className="w-[26%] px-2 py-2.5">Key prefix</th>
                  <th role="columnheader" scope="col" className="w-76 px-6 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="block divide-y divide-border @3xl:table-row-group">
                {items.slice(start, end).map(item => (
                  <tr role="row" key={item.event_slug} className="grid gap-3 px-4 py-4 transition-colors hover:bg-muted/25 sm:px-6 @3xl:table-row @3xl:p-0">
                    <th role="rowheader" scope="row" className="block text-sm font-semibold @3xl:table-cell @3xl:px-6 @3xl:py-2.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/60 text-muted-foreground @3xl:size-8">
                          <CalendarDays className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">{item.event_slug}</span>
                      </span>
                    </th>
                    <td role="cell" className="block min-w-0 text-sm @3xl:table-cell @3xl:px-2 @3xl:py-2.5">
                      {item.key_prefix ? (
                        <code className={cn("inline-block max-w-full rounded-md bg-muted/70 px-2.5 py-1 text-xs text-card-foreground [overflow-wrap:anywhere]", mono)}>{item.key_prefix}…</code>
                      ) : <span className="text-muted-foreground">Existing file key</span>}
                      {!item.viewable && <p className="mt-1 text-xs leading-5 text-muted-foreground">Rotate to enable viewing.</p>}
                    </td>
                    <td role="cell" className="block @3xl:table-cell @3xl:px-6 @3xl:py-2.5">
                      <div className="flex flex-wrap items-center gap-1 @3xl:justify-end">
                        <Button type="button" variant="outline" size="sm" disabled={busy || !item.viewable} className="h-10 rounded-lg bg-card @3xl:h-8"
                          onClick={event => void view(item, event.currentTarget)} aria-label={`View key for ${item.event_slug}`}>
                          {pending?.kind === "view" && pending.eventSlug === item.event_slug ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
                          View
                        </Button>
                        <Button type="button" variant="ghost" size="sm" disabled={busy} className="h-10 rounded-lg @3xl:h-8"
                          onClick={event => openAction("rotate", item, event.currentTarget)} aria-label={`Rotate key for ${item.event_slug}`}>
                          <RotateCw aria-hidden="true" /> Rotate
                        </Button>
                        <Button type="button" variant="ghost" size="sm" disabled={busy} className="h-10 rounded-lg text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-200 @3xl:h-8"
                          onClick={event => openAction("delete", item, event.currentTarget)} aria-label={`Delete key for ${item.event_slug}`}>
                          <Trash2 aria-hidden="true" /> Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {pageCount > 1 && (
            <nav aria-label="Payment key pagination" className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-muted/25 px-4 py-3 text-xs text-muted-foreground sm:px-6">
              <span role="status" className="tabular-nums">Showing {start + 1 === end ? end : `${start + 1}–${end}`} of {items.length} keys</span>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="h-9 rounded-lg bg-card @3xl:h-8" aria-controls="configured-payment-key-list"
                  disabled={busy || page === 1} onClick={() => setRequestedPage(page - 1)}>
                  <ChevronLeft aria-hidden="true" /> Previous
                </Button>
                <span className="px-1 tabular-nums">Page {page} of {pageCount}</span>
                <Button type="button" variant="outline" size="sm" className="h-9 rounded-lg bg-card @3xl:h-8" aria-controls="configured-payment-key-list"
                  disabled={busy || page === pageCount} onClick={() => setRequestedPage(page + 1)}>
                  Next <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </Card>

        <aside aria-labelledby="payment-checkout-setup" className="relative isolate flex min-w-0 flex-col justify-center overflow-hidden rounded-2xl border border-blue-950/60 bg-[#101f38] p-5 text-white shadow-sm sm:p-6 @min-[50rem]:col-start-2 @min-[50rem]:row-start-1">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#3166bd,transparent_72%)] opacity-65" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-2/3 bg-[radial-gradient(circle_at_center,#bfdbfe_1px,transparent_1px)] [background-size:16px_16px] opacity-[0.16] [mask-image:linear-gradient(to_bottom_left,black,transparent_75%)]" />
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-blue-100/20 bg-blue-200/10 text-blue-100">
              <LockKeyhole className="size-4" aria-hidden="true" />
            </span>
            <h2 id="payment-checkout-setup" className="text-base font-semibold tracking-tight">Checkout setup</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-blue-100/90">For AIMUP, set the key in the event server’s environment using this variable.</p>
          <code className={cn("mt-3 block rounded-lg border border-blue-100/15 bg-slate-950/45 px-3 py-2.5 text-xs leading-5 text-blue-100 [overflow-wrap:anywhere]", mono)}>
            {environmentVariable}
          </code>
        </aside>
      </div>

      {dialog && (
        <PaymentKeyDialog
          key={dialog.kind}
          dialog={dialog}
          busy={busy}
          error={error?.kind === dialog.kind ? error.message : undefined}
          onClose={() => setDialog(null)}
          onConfirm={confirmAction}
        />
      )}
    </div>
  );
}
