"use client";

import { PlaygroundUploadDialog } from "@/components/playground/PlaygroundUploadDialog";
import { playgroundHref } from "@/lib/playgroundScope";
import { CampaignListHeader, campaignListShellClassName, CampaignPageHeader } from "@/components/campaigns/CampaignListPresentation";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Copy,
  GitFork,
  Loader2,
  Filter,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  ChevronLeft,
  ChevronRight,
  Clock,
  Search,
  X,
  Check,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { controlGenerationJob } from "@/lib/contentGenerationJobs";
import { generationStatus } from "@/lib/contentGenerationState";

import {
  deleteCampaign,
  forceDeleteCampaign,
  generateCampaignLeadContent,
  getCampaignContentSummary,
  getCampaignInfo,
  listCampaigns,
  stopCampaign,
  type DeleteBlockedDetail,
  type CampaignInfo,
  type CampaignListItem,
  type CampaignListParams,
  type LeadItem,
  type CampaignContentSummaryResponse,
} from "@/lib/apiRouter";
import { usePersona } from "@/hooks/usePersona";
import { useAuth } from "@/hooks/useAuth";
import type { Persona } from "@/lib/persona";
import { ReuseCampaignDialog } from "@/components/campaigns/ReuseCampaignDialog";
import { CampaignClonesDialog } from "@/components/campaigns/CampaignLineagePanel";
import { CampaignEventFilters, type CampaignEventFilterValues } from "@/components/campaigns/CampaignEventFilters";
import { CampaignActionDialog } from "@/components/campaigns/CampaignActionDialog";
import {
  buildCampaignCardHref,
  buildCampaignDetailHref,
  buildCampaignListReturnHref,
  CAMPAIGN_LOCATE_QUERY_PARAM,
  CAMPAIGN_PAGE_QUERY_PARAM,
  CAMPAIGN_SELECTED_QUERY_PARAM,
  ROUNDTABLE_PATH,
  ROUNDTABLE_UPLOAD_HREF,
  didCampaignFiltersChange,
  parseCampaignPageParam,
  type CampaignFilterSnapshot,
} from "@/lib/campaignNavigation";
import {
  buildCampaignFilterParams,
  enrichCampaignMetadata,
  findCampaignCategories,
  parseDbTimestamp,
  type CampaignInfoCache,
} from "@/lib/campaignFilters";
import { getCampaignListIndex } from "@/lib/campaignReuse";
import { invalidateCampaignPages, loadCampaignPage, readCampaignPage } from "@/lib/campaignPageCache";

const statusConfig: Record<
  string,
  { label: string; style: string; icon?: LucideIcon; spin?: boolean }
> = {
  processing: {
    label: "Processing",
    style: "border-blue-200/80 bg-blue-50/85 text-blue-700",
    icon: Loader2,
    spin: true,
  },
  content_generating: {
    label: "Content Generating",
    style: "border-blue-200/80 bg-blue-50/85 text-blue-700",
    icon: Loader2,
    spin: true,
  },
  needs_review: {
    label: "Needs Review",
    style: "border-amber-200/80 bg-amber-50/85 text-amber-700",
  },
  active_outreach: {
    label: "Active Outreach",
    style: "border-sky-200/80 bg-sky-50/85 text-sky-700",
  },
  completed: {
    label: "Completed",
    style: "border-emerald-200/80 bg-emerald-50/85 text-emerald-700",
  },
  cancelled: {
    label: "Cancelled",
    style: "border-zinc-300/80 bg-zinc-100/85 text-zinc-600",
  },
  failed: {
    label: "Failed",
    style: "border-rose-200/80 bg-rose-50/85 text-rose-700",
  },
};

const CAMPAIGN_LIST_POLL_MS = 30000;
const CAMPAIGN_PAGE_SIZE = 5;
const EMPTY_CAMPAIGN_FILTERS: CampaignFilterSnapshot = { eventName: "", date: "", categories: [] };
const CONTENT_JOB_ACTIVE_STATES = new Set(["PENDING", "QUEUED", "STARTED", "PROGRESS", "RETRY", "PAUSING"]);

type CampaignContentGenerationStatus = "preparing" | "running" | "stopping" | "paused";

type CampaignContentGenerationState = {
  status: CampaignContentGenerationStatus;
  total: number;
  completed: number;
  generated: number;
  failed: number;
  suppressed: number;
  currentLeadId: string | null;
  remainingLeadIds: string[];
  jobId?: string | null;
  message?: string | null;
  budgetExhausted?: boolean;
};

type CampaignContentSummary = {
  loading: boolean;
  loaded: boolean;
  total: number;
  completed: number;
  emptyLeadIds: string[];
  error?: string | null;
};

function hasText(value: unknown) {
  return String(value ?? "").trim().length > 0;
}

function isGeneratedLeadContentPresent(
  lead: Pick<LeadItem, "contentEmailSubject" | "contentEmail" | "contentSource" | "templateFallback">
) {
  const source = String(lead.contentSource || "").toLowerCase();
  return (
    hasText(lead.contentEmailSubject) &&
    hasText(lead.contentEmail) &&
    source !== "template" &&
    lead.templateFallback !== true
  );
}

function isLeadEligibleForCampaignContentGeneration(
  lead: Pick<
    LeadItem,
    "email" | "approvalStatus" | "isSuppressed" | "suppression" | "contactReadOnly"
  >
) {
  return (
    hasText(lead.email) &&
    lead.contactReadOnly !== true &&
    lead.approvalStatus !== "suppressed" &&
    lead.isSuppressed !== true &&
    !lead.suppression?.active
  );
}

function summarizeCampaignContent(leads: LeadItem[]): CampaignContentSummary {
  const eligibleLeads = leads.filter(isLeadEligibleForCampaignContentGeneration);
  const emptyLeadIds = eligibleLeads
    .filter((lead) => !isGeneratedLeadContentPresent(lead))
    .map((lead) => lead.id);
  return {
    loading: false,
    loaded: true,
    total: eligibleLeads.length,
    completed: Math.max(0, eligibleLeads.length - emptyLeadIds.length),
    emptyLeadIds,
    error: null,
  };
}

function normalizeCampaignContentSummary(response: CampaignContentSummaryResponse): CampaignContentSummary {
  if (!response || typeof response !== "object") {
    throw new Error("Campaign content summary is unavailable.");
  }
  if ("leads" in response) return summarizeCampaignContent(response.leads || []);
  if (!Array.isArray(response.emptyLeadIds) || !Number.isFinite(response.total) || !Number.isFinite(response.completed)) {
    throw new Error("Campaign content summary is unavailable.");
  }
  return { ...response, loading: false, loaded: true, error: null };
}

function statusUI(status: string) {
  return statusConfig[status] || {
    label: status.replaceAll("_", " "),
    style: "border-zinc-300/80 bg-zinc-100/85 text-zinc-700",
  };
}

function isManualUploadCampaign(
  campaign: Pick<CampaignListItem, "campaignType" | "manualUpload" | "campaignSource">
) {
  const campaignSource = String(campaign.campaignSource || "").toLowerCase();
  return (
    campaign.campaignType === "manual_upload" ||
    campaign.manualUpload === true ||
    campaignSource === "manual_csv_upload" ||
    campaignSource === "manual_template_upload"
  );
}

function stateFromContentGenerationJob(
  job: CampaignListItem["contentGenerationJob"] | null | undefined
): CampaignContentGenerationState | null {
  if (!job?.id) return null;
  const state = String(job.state || "").trim().toUpperCase();
  const pct = Math.max(0, Math.min(100, Number(job.pct || 0)));
  if (CONTENT_JOB_ACTIVE_STATES.has(state)) {
    return {
      status: job.pauseRequested || state === "PAUSING" ? "stopping" : "running",
      total: 100,
      completed: pct,
      generated: 0,
      failed: 0,
      suppressed: 0,
      currentLeadId: null,
      remainingLeadIds: [],
      jobId: job.id,
      message: job.message || null,
    };
  }
  if (state === "PAUSED") {
    return {
      status: "paused",
      budgetExhausted: job.budgetExhausted,
      total: 100,
      completed: pct,
      generated: 0,
      failed: 0,
      suppressed: 0,
      currentLeadId: null,
      remainingLeadIds: [],
      jobId: job.id,
      message: job.message || null,
    };
  }
  return null;
}

function getCampaignDisplayStatus(campaign: CampaignListItem) {
  const status = String(campaign.status || "").toLowerCase();

  if (!isManualUploadCampaign(campaign)) return status;
  if (status === "cancelled" || status === "failed" || status === "active_outreach") return status;
  if (status === "completed" || status === "needs_review" || status === "content_ready" || status === "people_ready") {
    return "completed";
  }

  return "content_generating";
}

function formatCreatedAt(value: string) {
  const parsed = parseDbTimestamp(value);
  if (!parsed) return value;

  return parsed.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatCampaignDate(value?: string | null) {
  if (!value) return "";

  const raw = String(value).trim();
  const dateOnly = raw.split("T")[0];
  const m = dateOnly.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (m) {
    const [, y, mo, d] = m;
    const parsed = new Date(Number(y), Number(mo) - 1, Number(d));
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
  }

  const fallback = new Date(raw);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  return raw;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function isContentGenerationAbortError(error: unknown) {
  const candidate = error as { code?: string; name?: string; message?: string } | null | undefined;
  const message = String(candidate?.message || "").toLowerCase();
  return (
    candidate?.code === "ERR_CANCELED" ||
    candidate?.name === "CanceledError" ||
    candidate?.name === "AbortError" ||
    message.includes("aborted") ||
    message.includes("canceled") ||
    message.includes("cancelled")
  );
}

type CampaignDialogTarget = {
  id: string;
  name: string;
  mode: "stop" | "delete";
  persona: Persona;
};

function CampaignListPage({ isRoundtable }: { isRoundtable: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const playground = pathname.startsWith("/playground");
  const [uploadOpen, setUploadOpen] = useState(false);
  const searchParams = useSearchParams();
  const initialPage = parseCampaignPageParam(searchParams.get(CAMPAIGN_PAGE_QUERY_PARAM));
  const selectedCampaignId = searchParams.get(CAMPAIGN_SELECTED_QUERY_PARAM);
  const campaignIdToLocate = searchParams.get(CAMPAIGN_LOCATE_QUERY_PARAM);
  const [items, setItems] = useState<CampaignListItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loadedQueryKey, setLoadedQueryKey] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [campaignInfoById, setCampaignInfoById] = useState<Record<string, CampaignInfo | null>>(
    {}
  );
  const [loading, setLoading] = useState(true);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [metadataFailedCount, setMetadataFailedCount] = useState(0);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categorySearch, setCategorySearch] = useState("");
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [eventNameFilter, setEventNameFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [eventFilters, setEventFilters] = useState<CampaignEventFilterValues>({ eventYear: "" });
  const [reuseTarget, setReuseTarget] = useState<CampaignListItem | null>(null);
  const [cloneListTarget, setCloneListTarget] = useState<CampaignListItem | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_CAMPAIGN_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => initialPage);
  const itemsPerPage = CAMPAIGN_PAGE_SIZE;
  const [dialogTarget, setDialogTarget] = useState<CampaignDialogTarget | null>(null);
  const [deleteBlockedDetail, setDeleteBlockedDetail] = useState<DeleteBlockedDetail | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isForceDeleting, setIsForceDeleting] = useState(false);
  const [contentGenerationByCampaign, setContentGenerationByCampaign] = useState<
    Record<string, CampaignContentGenerationState>
  >({});
  const [contentSummaryByCampaign, setContentSummaryByCampaign] = useState<
    Record<string, CampaignContentSummary>
  >({});
  const { persona: activePersona } = usePersona();
  const persona = playground || isRoundtable ? "sales" : activePersona;
  const { isSuperAdmin, session } = useAuth();
  const canGenerateContent = isSuperAdmin && (!isRoundtable || activePersona === "sales");
  const canCloneCampaigns = isSuperAdmin && !isRoundtable;
  const filterPanelRef = useRef<HTMLDivElement | null>(null);
  const categoryListRef = useRef<HTMLDivElement | null>(null);
  const listViewportRef = useRef<HTMLDivElement | null>(null);
  const selectedCampaignRowRef = useRef<HTMLDivElement | null>(null);
  const contentGenerationControllersRef = useRef<Map<string, AbortController>>(new Map());
  const contentGenerationStopRequestedRef = useRef<Set<string>>(new Set());
  const previousCampaignFiltersRef = useRef(EMPTY_CAMPAIGN_FILTERS);
  const latestFetchRef = useRef(0);
  const fetchInProgressRef = useRef(false);
  const activeCampaignsRef = useRef(false);
  const campaignInfoCacheRef = useRef<CampaignInfoCache>(new Map());
  useEffect(() => {
    activeCampaignsRef.current = items.some((campaign) =>
      campaign.status === "processing" ||
      CONTENT_JOB_ACTIVE_STATES.has(String(campaign.contentGenerationJob?.state || "").toUpperCase()) ||
      ["preparing", "running", "stopping"].includes(contentGenerationByCampaign[campaign.id]?.status)
    );
  }, [items, contentGenerationByCampaign]);
  const cacheScope = JSON.stringify([playground, persona, session?.user.id, session?.user.role, session?.accessToken]);
  const pageParams = useMemo<CampaignListParams>(() => ({
    status: "all", limit: itemsPerPage, offset: (currentPage - 1) * itemsPerPage,
    campaignKind: persona === "sales" ? (isRoundtable ? "roundtable" : "standard") : undefined,
    ...buildCampaignFilterParams(appliedFilters),
    categories: appliedFilters.categories,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    includeCategories: true,
    includeCloneSummary: canCloneCampaigns || undefined,
  }), [currentPage, itemsPerPage, appliedFilters, isRoundtable, persona, canCloneCampaigns]);
  const queryKey = JSON.stringify([cacheScope, pageParams]);
  const currentQueryRef = useRef({ cacheScope, pageParams, queryKey, persona });
  useEffect(() => {
    currentQueryRef.current = { cacheScope, pageParams, queryKey, persona };
  }, [cacheScope, pageParams, queryKey, persona]);

  const replaceCampaignPage = useCallback(
    (page: number) => {
      const nextPage = parseCampaignPageParam(String(page));
      setCurrentPage((prev) => (prev === nextPage ? prev : nextPage));

      const params = new URLSearchParams(
        typeof window === "undefined" ? "" : window.location.search
      );
      if (nextPage <= 1) {
        params.delete(CAMPAIGN_PAGE_QUERY_PARAM);
      } else {
        params.set(CAMPAIGN_PAGE_QUERY_PARAM, String(nextPage));
      }
      params.delete(CAMPAIGN_SELECTED_QUERY_PARAM);
      params.delete(CAMPAIGN_LOCATE_QUERY_PARAM);

      const nextQuery = params.toString();
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
    },
    [pathname, router]
  );

  useEffect(() => {
    const pageFromUrl = parseCampaignPageParam(searchParams.get(CAMPAIGN_PAGE_QUERY_PARAM));
    setCurrentPage((prev) => (prev === pageFromUrl ? prev : pageFromUrl));
  }, [searchParams]);

  useEffect(() => {
    if (!selectedCampaignId && !campaignIdToLocate) listViewportRef.current?.scrollTo({ top: 0 });
  }, [currentPage, selectedCampaignId, campaignIdToLocate]);

  const fetchData = useCallback(async (options?: { silent?: boolean; showErrors?: boolean; force?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (silent && options?.force === false && fetchInProgressRef.current) return;
    // Long-running generation actions must refresh the page currently being viewed.
    const { cacheScope, pageParams, queryKey, persona } = currentQueryRef.current;
    const showErrors = options?.showErrors !== false;
    const fetchId = ++latestFetchRef.current;
    fetchInProgressRef.current = true;
    const infoCache = campaignInfoCacheRef.current;

    if (!silent) {
      setLoading(true);
    }

    try {
      const cached = options?.force === false ? readCampaignPage(cacheScope, pageParams) : undefined;
      if (cached) {
        setItems(cached.campaigns);
        setTotalItems(cached.total);
        setLoadedQueryKey(queryKey);
        setCategoryOptions(cached.categories || []);
        setLoading(false);
      }
      const res = await loadCampaignPage(cacheScope, pageParams, (params) => listCampaigns(params, persona), options?.force !== false);
      if (fetchId !== latestFetchRef.current) return;
      setTotalItems(res.total);
      setLoadedQueryKey(queryKey);

      if (!silent) {
        setItems(res.campaigns);
        setCategoryOptions(res.categories || []);
        setMetadataFailedCount(0);
        setLoadError(null);
        setMetadataLoading(true);
        setLoading(false);
      }

      const enriched = await enrichCampaignMetadata(
        res.campaigns,
        (id) => getCampaignInfo(id, persona),
        infoCache,
        Date.now(),
        (batchInfoById) => {
          if (silent || fetchId !== latestFetchRef.current) return;
          setCampaignInfoById((previous) => ({ ...previous, ...batchInfoById }));
        }
      );
      if (fetchId !== latestFetchRef.current) return;
      setItems(enriched.campaigns);
      setCategoryOptions(res.categories || []);
      setCampaignInfoById((previous) => ({ ...previous, ...enriched.infoById }));
      setMetadataFailedCount(enriched.failedIds.length);
      setMetadataLoading(false);
      setLoadError(null);
    } catch (err: unknown) {
      if (fetchId === latestFetchRef.current) {
        setLoadError(getErrorMessage(err));
        if (showErrors) {
          toast.error("Failed to load campaigns", { description: getErrorMessage(err) });
        }
      }
    } finally {
      if (fetchId === latestFetchRef.current) {
        fetchInProgressRef.current = false;
        // A silent refresh can supersede the request that started the loading state.
        setLoading(false);
        setMetadataLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let alive = true;

    (async () => {
      await fetchData({ force: false });
    })();

    const t = setInterval(() => {
      if (!alive) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (fetchInProgressRef.current) return;
      void fetchData({ silent: true, showErrors: false, force: activeCampaignsRef.current });
    }, CAMPAIGN_LIST_POLL_MS);

    const handleVisibilityChange = () => {
      if (!alive || document.visibilityState !== "visible") return;
      if (fetchInProgressRef.current) return;
      void fetchData({ silent: true, showErrors: false, force: activeCampaignsRef.current });
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      alive = false;
      latestFetchRef.current += 1;
      fetchInProgressRef.current = false;
      campaignInfoCacheRef.current = new Map();
      clearInterval(t);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchData, queryKey]);

  useEffect(() => {
    setCampaignInfoById({});
    setContentSummaryByCampaign({});
  }, [cacheScope]);

  useEffect(() => {
    const controllers = contentGenerationControllersRef.current;
    const stopRequests = contentGenerationStopRequestedRef.current;

    return () => {
      controllers.clear();
      stopRequests.clear();
    };
  }, []);

  useEffect(() => {
    if (!isFilterOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!filterPanelRef.current) return;
      if (!filterPanelRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isFilterOpen]);

  useEffect(() => {
    if (isFilterOpen) return;
    setCategorySearch("");
    setIsCategoryPickerOpen(false);
  }, [isFilterOpen]);

  const categories = useMemo(() => {
    const byKey = new Map<string, string>();

    for (const raw of categoryOptions) {
      const value = String(raw || "").trim();
      if (!value) continue;
      const key = value.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, value);
    }

    for (const campaign of items) {
      const raw = String(campaign.category || "").trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, raw);
    }

    for (const category of selectedCategories) {
      const selected = category.trim();
      if (selected && !byKey.has(selected.toLowerCase())) byKey.set(selected.toLowerCase(), selected);
    }

    const values = Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
    return values;
  }, [categoryOptions, selectedCategories, items]);

  const visibleCategoryOptions = useMemo(
    () => findCampaignCategories(categories, categorySearch),
    [categories, categorySearch]
  );

  useEffect(() => {
    if (!isCategoryPickerOpen) return;
    const list = categoryListRef.current;
    const option = list?.querySelector<HTMLElement>(`#campaign-category-option-${activeCategoryIndex}`);
    if (!list || !option) return;
    if (option.offsetTop < list.scrollTop) {
      list.scrollTop = option.offsetTop;
    } else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }
  }, [activeCategoryIndex, isCategoryPickerOpen, visibleCategoryOptions]);

  const clearCategories = useCallback(() => {
    setSelectedCategories([]);
    setCategorySearch("");
    setIsCategoryPickerOpen(false);
    setActiveCategoryIndex(0);
  }, []);

  const toggleCategory = (value: string) => {
    setSelectedCategories((previous) =>
      previous.some((category) => category.toLowerCase() === value.toLowerCase())
        ? previous.filter((category) => category.toLowerCase() !== value.toLowerCase())
        : [...previous, value]
    );
  };

  const filterResultsPending = loading || loadedQueryKey !== queryKey;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const visibleItems = useMemo(() => loadedQueryKey === queryKey ? items : [], [loadedQueryKey, queryKey, items]);
  const selectedCampaignIsVisible = visibleItems.some((campaign) => campaign.id === selectedCampaignId);
  const targetCampaignIsVisible = visibleItems.some((campaign) => campaign.id === campaignIdToLocate);
  const hasAppliedFilters = didCampaignFiltersChange(EMPTY_CAMPAIGN_FILTERS, appliedFilters);

  useEffect(() => {
    if (loading || !selectedCampaignIsVisible) return;
    selectedCampaignRowRef.current?.focus({ preventScroll: true });
    selectedCampaignRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [loading, selectedCampaignId, selectedCampaignIsVisible]);

  useEffect(() => {
    if (!canCloneCampaigns || !campaignIdToLocate || (filterResultsPending && !loadError)) return;
    const controller = new AbortController();
    const selectCard = (page: number) => {
      router.replace(playgroundHref(buildCampaignListReturnHref(page, campaignIdToLocate)), { scroll: false });
    };

    if (targetCampaignIsVisible) {
      selectCard(currentPage);
      return;
    }

    async function locateCard(id: string) {
      try {
        const index = await getCampaignListIndex(id, persona, controller.signal);
        if (controller.signal.aborted) return;
        const page = Math.floor(index / itemsPerPage) + 1;
        invalidateCampaignPages();
        if (hasAppliedFilters) {
          previousCampaignFiltersRef.current = EMPTY_CAMPAIGN_FILTERS;
          setAppliedFilters(EMPTY_CAMPAIGN_FILTERS);
          setEventNameFilter("");
          setDateFilter("");
          setEventFilters({ eventYear: "" });
          clearCategories();
          toast.info("Filters cleared to show the campaign");
        } else if (page === currentPage) {
          await fetchData({ silent: true, force: true, showErrors: false });
        }
        if (!controller.signal.aborted) selectCard(page);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = (error as { status?: number } | null)?.status;
        toast.error(status === 404 ? "Campaign is no longer available" : "Could not locate the campaign");
        replaceCampaignPage(currentPage);
      }
    }

    void locateCard(campaignIdToLocate);
    return () => controller.abort();
  }, [canCloneCampaigns, campaignIdToLocate, clearCategories, currentPage, fetchData, filterResultsPending,
    hasAppliedFilters, itemsPerPage, loadError, persona, replaceCampaignPage, router, targetCampaignIsVisible]);

  useEffect(() => {
    if (!canGenerateContent || items.length === 0) return;
    setContentGenerationByCampaign((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const campaign of items) {
        const serverState = stateFromContentGenerationJob(campaign.contentGenerationJob);
        if (serverState) {
          const current = next[campaign.id];
          if (
            !current ||
            current.jobId !== serverState.jobId ||
            current.status !== serverState.status ||
            current.completed !== serverState.completed
          ) {
            next[campaign.id] = serverState;
            changed = true;
          }
          continue;
        }
        const summary = contentSummaryByCampaign[campaign.id];
        const summaryConfirmsAllDraftsFilled = Boolean(
          summary?.loaded && summary.emptyLeadIds.length === 0
        );
        const serverJobIsTerminal = ["SUCCESS", "FAILURE", "CANCELLED"].includes(String(campaign.contentGenerationJob?.state || "").toUpperCase()) && campaign.contentGenerationJob?.id === next[campaign.id]?.jobId;
        if (next[campaign.id]?.jobId && (serverJobIsTerminal || summaryConfirmsAllDraftsFilled)) {
          delete next[campaign.id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [canGenerateContent, contentSummaryByCampaign, items]);

  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min((currentPage - 1) * itemsPerPage + visibleItems.length, totalItems);

  const visiblePageNumbers = useMemo(() => {
    const windowSize = 5;
    let start = Math.max(1, currentPage - Math.floor(windowSize / 2));
    const end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [currentPage, totalPages]);

  const activeFilters = Boolean(selectedCategories.length || dateFilter || eventNameFilter.trim() || Object.values(eventFilters).some(Boolean));

  useEffect(() => {
    const nextFilters: CampaignFilterSnapshot = {
      ...eventFilters,
      eventName: eventNameFilter,
      date: dateFilter,
      categories: selectedCategories,
    };
    if (eventFilters.eventYear && (!/^[1-9]\d{3}$/.test(eventFilters.eventYear) || Number(eventFilters.eventYear) > 9998)) return;
    const previousFilters = previousCampaignFiltersRef.current;
    if (!didCampaignFiltersChange(previousFilters, nextFilters)) return;
    const timer = window.setTimeout(() => {
      previousCampaignFiltersRef.current = nextFilters;
      if (didCampaignFiltersChange(previousFilters, nextFilters)) {
        replaceCampaignPage(1);
      }
      setAppliedFilters(nextFilters);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [selectedCategories, dateFilter, eventNameFilter, eventFilters, replaceCampaignPage]);

  useEffect(() => {
    if (loading || filterResultsPending || campaignIdToLocate) return;
    if (currentPage > totalPages) {
      replaceCampaignPage(totalPages);
    }
  }, [campaignIdToLocate, currentPage, filterResultsPending, loading, replaceCampaignPage, totalPages]);

  useEffect(() => {
    if (loading || metadataLoading || visibleItems.length === 0) return;

    const missingIds = visibleItems
      .map((campaign) => campaign.id)
      .filter((id) => !(id in campaignInfoById));

    if (missingIds.length === 0) return;

    let cancelled = false;

    (async () => {
      const pairs = await Promise.all(
        missingIds.map(async (id) => {
          try {
            const res = await getCampaignInfo(id);
            return [id, res.info] as const;
          } catch {
            return [id, null] as const;
          }
        })
      );

      if (cancelled) return;

      setCampaignInfoById((prev) => {
        const next = { ...prev };
        for (const [id, info] of pairs) {
          if (!(id in next)) next[id] = info;
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, metadataLoading, visibleItems, campaignInfoById]);

  useEffect(() => {
    if (!canGenerateContent || loading || visibleItems.length === 0) return;

    const ids = visibleItems.map((campaign) => campaign.id);
    let cancelled = false;

    setContentSummaryByCampaign((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        if (!next[id]) {
          next[id] = {
            total: 0,
            completed: 0,
            emptyLeadIds: [],
            loading: true,
            loaded: false,
            error: null,
          };
        }
      }
      return next;
    });

    (async () => {
      const pairs = await Promise.all(
        ids.map(async (id) => {
          try {
            const response = await getCampaignContentSummary(id);
            return {
              id,
              summary: normalizeCampaignContentSummary(response),
              error: null,
            };
          } catch (error: unknown) {
            return {
              id,
              summary: null,
              error: getErrorMessage(error),
            };
          }
        })
      );

      if (cancelled) return;

      setContentSummaryByCampaign((prev) => {
        const next = { ...prev };
        for (const result of pairs) {
          if (result.summary) {
            next[result.id] = result.summary;
            continue;
          }
          next[result.id] = {
            ...(next[result.id] || { total: 0, completed: 0, emptyLeadIds: [], loaded: false }),
            loading: false,
            error: result.error,
          };
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [canGenerateContent, loading, visibleItems]);

  const closeDialog = () => {
    if (isStopping || isDeleting || isForceDeleting) return;
    setDialogTarget(null);
    setDeleteBlockedDetail(null);
  };

  const openDialog = (
    mode: CampaignDialogTarget["mode"],
    id: string,
    campaignName: string,
    event?: React.MouseEvent
  ) => {
    event?.preventDefault();
    if (!isSuperAdmin) return;
    setDeleteBlockedDetail(null);
    setDialogTarget({ id, name: campaignName, mode, persona });
  };

  const clearCampaignContentGeneration = (campaignId: string) => {
    contentGenerationStopRequestedRef.current.delete(campaignId);
    const controller = contentGenerationControllersRef.current.get(campaignId);
    if (controller) {
      controller.abort();
      contentGenerationControllersRef.current.delete(campaignId);
    }
    setContentGenerationByCampaign((prev) => {
      const next = { ...prev };
      delete next[campaignId];
      return next;
    });
  };

  const setCampaignContentGenerationState = (
    campaignId: string,
    state: CampaignContentGenerationState
  ) => {
    setContentGenerationByCampaign((prev) => ({ ...prev, [campaignId]: state }));
  };

  const loadCampaignContentSummary = useCallback(
    async (campaignId: string, options?: { silent?: boolean; throwOnError?: boolean }) => {
      if (!options?.silent) {
        setContentSummaryByCampaign((prev) => ({
          ...prev,
          [campaignId]: {
            ...(prev[campaignId] || { total: 0, completed: 0, emptyLeadIds: [], loaded: false }),
            loading: true,
            error: null,
          },
        }));
      }

      try {
        const response = await getCampaignContentSummary(campaignId);
        const summary = normalizeCampaignContentSummary(response);
        setContentSummaryByCampaign((prev) => ({ ...prev, [campaignId]: summary }));
        return summary;
      } catch (error: unknown) {
        const message = getErrorMessage(error);
        setContentSummaryByCampaign((prev) => ({
          ...prev,
          [campaignId]: {
            ...(prev[campaignId] || { total: 0, completed: 0, emptyLeadIds: [], loaded: false }),
            loading: false,
            error: message,
          },
        }));
        if (options?.throwOnError) throw error;
        return null;
      }
    },
    []
  );

  useEffect(() => {
    if (!canGenerateContent || loading || visibleItems.length === 0) return;

    const activeIds = visibleItems
      .filter((campaign) => {
        const state =
          contentGenerationByCampaign[campaign.id] ||
          stateFromContentGenerationJob(campaign.contentGenerationJob);
        return (
          state?.status === "preparing" ||
          state?.status === "running" ||
          state?.status === "stopping"
        );
      })
      .map((campaign) => campaign.id);

    if (activeIds.length === 0) return;

    let cancelled = false;
    const refresh = () => {
      if (cancelled) return;
      for (const id of activeIds) {
        void loadCampaignContentSummary(id, { silent: true });
      }
    };

    refresh();
    const timer = window.setInterval(refresh, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [canGenerateContent, contentGenerationByCampaign, loading, loadCampaignContentSummary, visibleItems]);

  const runCampaignContentGenerationQueue = async (
    campaignId: string,
    leadIds: string[],
    stats?: Pick<CampaignContentGenerationState, "total" | "completed" | "generated" | "failed" | "suppressed">
  ) => {
    const total = stats?.total ?? leadIds.length;
    let completed = stats?.completed ?? 0;
    let generated = stats?.generated ?? 0;
    let failed = stats?.failed ?? 0;
    let suppressed = stats?.suppressed ?? 0;
    let queued = 0;

    if (leadIds.length === 0) {
      clearCampaignContentGeneration(campaignId);
      return;
    }

    contentGenerationStopRequestedRef.current.delete(campaignId);

    const controller = new AbortController();
    contentGenerationControllersRef.current.set(campaignId, controller);
    setCampaignContentGenerationState(campaignId, {
      status: "running",
      total,
      completed,
      generated,
      failed,
      suppressed,
      currentLeadId: leadIds[0] || null,
      remainingLeadIds: leadIds,
    });

    try {
      const response = await generateCampaignLeadContent({
        campaignId,
        leadIds,
        signal: controller.signal,
      });
      if (response?.queued || response?.reusedActiveRun) {
        if (response.jobId && contentGenerationStopRequestedRef.current.has(campaignId)) {
          await controlGenerationJob(campaignId, response.jobId, "pause");
        }
        queued = leadIds.length;
        setCampaignContentGenerationState(campaignId, {
          status: generationStatus(response) === "paused" ? "paused" : "running",
          total,
          completed,
          generated,
          failed,
          suppressed,
          currentLeadId: leadIds[0] || null,
          remainingLeadIds: leadIds,
          jobId: response.jobId || null,
        });
        toast.success("Content generation queued", {
          description: `${queued} lead${queued === 1 ? "" : "s"} queued in ${response.totalBatches ?? 1} durable batch${(response.totalBatches ?? 1) === 1 ? "" : "es"}${response.batchSize ? ` of up to ${response.batchSize}` : ""}.`,
        });
        await fetchData({ silent: true, showErrors: false });
        await loadCampaignContentSummary(campaignId, { silent: true });
        return;
      }
      completed += leadIds.length;
      generated += Number(response?.generatedCount ?? 0);
      failed += Number(response?.failedCount ?? 0);
      suppressed += Number(response?.suppressedCount ?? 0);
      toast.success("Content generation completed", {
        description: `Generated ${generated} lead${generated === 1 ? "" : "s"}. ${
          failed || suppressed ? `Skipped/failed ${failed + suppressed}.` : ""
        }`,
      });
    } catch (error: unknown) {
      if (isContentGenerationAbortError(error)) {
        contentGenerationStopRequestedRef.current.add(campaignId);
        setCampaignContentGenerationState(campaignId, {
          status: "paused",
          total,
          completed,
          generated,
          failed,
          suppressed,
          currentLeadId: null,
          remainingLeadIds: leadIds,
        });
        toast.info("Content generation stopped", {
          description: `${completed}/${total} lead${total === 1 ? "" : "s"} processed. Use Continue to resume.`,
        });
        await fetchData({ silent: true, showErrors: false });
        return;
      }
      failed += leadIds.length;
      toast.error("Content generation failed", { description: getErrorMessage(error) });
    } finally {
      if (contentGenerationControllersRef.current.get(campaignId) === controller) {
        contentGenerationControllersRef.current.delete(campaignId);
      }
    }
    await fetchData({ silent: true, showErrors: false });
    await loadCampaignContentSummary(campaignId, { silent: true });
    clearCampaignContentGeneration(campaignId);
  };

  const handleGenerateCampaignContent = async (
    campaign: CampaignListItem,
    event?: React.MouseEvent,
    options?: { force?: boolean }
  ) => {
    event?.preventDefault();
    if (!canGenerateContent) return;
    if (!options?.force && contentGenerationByCampaign[campaign.id]) return;

    setCampaignContentGenerationState(campaign.id, {
      status: "preparing",
      total: 0,
      completed: 0,
      generated: 0,
      failed: 0,
      suppressed: 0,
      currentLeadId: null,
      remainingLeadIds: [],
    });

    try {
      const summary = await loadCampaignContentSummary(campaign.id, { throwOnError: true });
      const emptyLeadIds = [...(summary?.emptyLeadIds || [])];
      const total = Number(summary?.total || 0);
      const completed = Number(summary?.completed || 0);

      if (emptyLeadIds.length === 0) {
        clearCampaignContentGeneration(campaign.id);
        toast.info("No leads need content", {
          description: "This campaign has no empty lead content left to generate.",
        });
        return;
      }

      if (contentGenerationStopRequestedRef.current.has(campaign.id)) {
        setCampaignContentGenerationState(campaign.id, {
          status: "paused",
          total,
          completed,
          generated: 0,
          failed: 0,
          suppressed: 0,
          currentLeadId: null,
          remainingLeadIds: emptyLeadIds,
        });
        toast.info("Content generation stopped", {
          description: `${completed}/${total} lead${total === 1 ? "" : "s"} processed. Use Continue to resume.`,
        });
        return;
      }

      setCampaignContentGenerationState(campaign.id, {
        status: "running",
        total,
        completed,
        generated: 0,
        failed: 0,
        suppressed: 0,
        currentLeadId: null,
        remainingLeadIds: emptyLeadIds,
      });

      await runCampaignContentGenerationQueue(campaign.id, emptyLeadIds, {
        total,
        completed,
        generated: 0,
        failed: 0,
        suppressed: 0,
      });
    } catch (error: unknown) {
      const controller = contentGenerationControllersRef.current.get(campaign.id);
      if (controller) contentGenerationControllersRef.current.delete(campaign.id);
      if (isContentGenerationAbortError(error)) {
        setCampaignContentGenerationState(campaign.id, {
          status: "paused",
          total: 0,
          completed: 0,
          generated: 0,
          failed: 0,
          suppressed: 0,
          currentLeadId: null,
          remainingLeadIds: [],
        });
        toast.info("Content generation stopped", {
          description: "The campaign generation request was stopped before leads were selected.",
        });
      } else {
        clearCampaignContentGeneration(campaign.id);
        toast.error("Content generation failed", { description: getErrorMessage(error) });
      }
    }
  };

  const handleStopCampaignContentGeneration = async (campaignId: string, event?: React.MouseEvent) => {
    event?.preventDefault();
    if (!canGenerateContent) return;
    const campaign = items.find((item) => item.id === campaignId);
    const state =
      contentGenerationByCampaign[campaignId] ||
      (campaign ? stateFromContentGenerationJob(campaign.contentGenerationJob) : null);
    if (!state || state.status === "paused" || state.status === "stopping") return;

    contentGenerationStopRequestedRef.current.add(campaignId);
    const controller = contentGenerationControllersRef.current.get(campaignId);
    const stopMessage = "Pause requested. An in-flight request may finish and be saved; no new paid step will start.";
    setContentGenerationByCampaign((prev) => ({
      ...prev,
      [campaignId]: { ...state, status: "stopping", message: stopMessage },
    }));
    if (state.jobId) {
      try {
        await controlGenerationJob(campaignId, state.jobId, "pause");
        toast.info("Content generation stop requested", {
          description: stopMessage,
        });
        await fetchData({ silent: true, showErrors: false });
      } catch (error: unknown) {
        setContentGenerationByCampaign((prev) => ({
          ...prev,
          [campaignId]: state,
        }));
        toast.error("Stop content generation failed", { description: getErrorMessage(error) });
      }
      return;
    }
    // Do not abort an enqueue request: the server may already have accepted it.
    if (controller) toast.info("Waiting for the saved job before pausing.");
  };

  const handleContinueCampaignContentGeneration = async (campaignId: string, event?: React.MouseEvent) => {
    event?.preventDefault();
    if (!canGenerateContent) return;
    const campaign = items.find((item) => item.id === campaignId);
    const state =
      contentGenerationByCampaign[campaignId] ||
      (campaign ? stateFromContentGenerationJob(campaign.contentGenerationJob) : null);
    if (!state || state.status !== "paused") return;

    if (state.jobId) {
      if (state.budgetExhausted) {
        toast.error("Budget limit reached", { description: "This run cannot resume beyond its approved budget. Review its usage in Settings → Content Generation." });
        return;
      }
      try {
        await controlGenerationJob(campaignId, state.jobId, "resume");
        setCampaignContentGenerationState(campaignId, { ...state, status: "running" });
        await fetchData({ silent: true, showErrors: false });
      } catch (error) {
        toast.error("Could not resume the saved run", { description: getErrorMessage(error) });
      }
      return;
    }

    const remainingLeadIds = [...state.remainingLeadIds];
    if (remainingLeadIds.length === 0) {
      if (campaign) {
        contentGenerationStopRequestedRef.current.delete(campaignId);
        await handleGenerateCampaignContent(campaign, undefined, { force: true });
        return;
      }
      clearCampaignContentGeneration(campaignId);
      return;
    }

    await runCampaignContentGenerationQueue(campaignId, remainingLeadIds, {
      total: state.total,
      completed: state.completed,
      generated: state.generated,
      failed: state.failed,
      suppressed: state.suppressed,
    });
  };

  const handleStopConfirm = async () => {
    if (!isSuperAdmin || !dialogTarget || dialogTarget.mode !== "stop" || isStopping) return;
    const { id: campaignId, persona: campaignPersona } = dialogTarget;

    setIsStopping(true);
    setItems((prev) => prev.map((c) => (c.id === campaignId ? { ...c, status: "cancelled" } : c)));

    try {
      const res = await stopCampaign(campaignId, campaignPersona);
      toast.success("Stop requested", { description: res.message || "Campaign stopping..." });
      setDialogTarget(null);
      setDeleteBlockedDetail(null);
      void fetchData();
    } catch (err: unknown) {
      toast.error("Stop failed", { description: getErrorMessage(err) });
      void fetchData();
    } finally {
      setIsStopping(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isSuperAdmin || !dialogTarget || dialogTarget.mode !== "delete" || isDeleting) return;
    const { id: campaignId, persona: campaignPersona } = dialogTarget;

    setIsDeleting(true);

    try {
      const result = await deleteCampaign(campaignId, campaignPersona);

      if (!result.ok) {
        setDeleteBlockedDetail(result.detail);
        if (result.detail.blockers.some((blocker) => blocker.code === "campaign_not_terminal")) {
          toast.info("Stop the campaign first", { description: result.detail.message });
        }
        return;
      }

      finishCampaignDeletion(campaignId);
      toast.success("Campaign deleted", { description: result.data.message });
    } catch (err: unknown) {
      toast.error("Delete failed", { description: getErrorMessage(err) });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleForceDeleteConfirm = async () => {
    if (!isSuperAdmin || !dialogTarget || dialogTarget.mode !== "delete" || !deleteBlockedDetail || isForceDeleting) return;
    const { id: campaignId, persona: campaignPersona } = dialogTarget;

    setIsForceDeleting(true);

    try {
      const result = await forceDeleteCampaign(campaignId, campaignPersona);
      finishCampaignDeletion(campaignId);
      toast.success("Campaign force deleted", { description: result.message });
    } catch (err: unknown) {
      toast.error("Force delete failed", { description: getErrorMessage(err) });
    } finally {
      setIsForceDeleting(false);
    }
  };

  const finishCampaignDeletion = (campaignId: string) => {
    setItems((prev) => prev.filter((campaign) => campaign.id !== campaignId));
    campaignInfoCacheRef.current.delete(campaignId);
    setCampaignInfoById((prev) => {
      const next = { ...prev };
      delete next[campaignId];
      return next;
    });
    setDialogTarget(null);
    setDeleteBlockedDetail(null);
    invalidateCampaignPages();
    void fetchData();
  };

  const isStopAllowed = (campaign: CampaignListItem) => {
    if (isManualUploadCampaign(campaign)) {
      return getCampaignDisplayStatus(campaign) === "content_generating";
    }
    return !["cancelled", "completed", "failed"].includes(String(campaign.status || "").toLowerCase());
  };

  const listShell = campaignListShellClassName;

  return (
    <div className="font-sans flex h-[calc(100dvh-3rem)] min-h-0 flex-col overflow-hidden bg-transparent p-1">
      <CampaignPageHeader
        title={playground ? "Playground" : isRoundtable ? "Roundtable" : "Campaigns"}
        description={playground ? "Manage and track your Playground campaigns" : isRoundtable ? "Manage and track roundtable outreach" : "Manage and track your lead generation workflows"}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div ref={filterPanelRef} className="relative">
            <Button
              type="button"
              className="analytics-frost-btn h-10 px-4"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              aria-expanded={isFilterOpen}
              aria-label="Filter campaigns"
            >
              <Filter className="h-4 w-4" />
              Filter
              {activeFilters && (
                <span className="rounded-full bg-zinc-900/12 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                  {filterResultsPending ? "…" : totalItems}
                </span>
              )}
            </Button>

            {isFilterOpen && (
              <div className="absolute right-0 top-12 z-30 flex max-h-[min(70vh,34rem)] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-zinc-300 bg-white shadow-[0_0_0_1px_rgba(255,255,255,0.85),0_16px_24px_-14px_rgba(2,10,27,0.24),0_6px_12px_-8px_rgba(15,23,42,0.14)]">
                <div className="flex shrink-0 items-center justify-between px-4 pb-3 pt-4">
                  <p className="text-sm font-semibold text-zinc-800">Filter Campaigns</p>
                  {activeFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategories([]);
                        setCategorySearch("");
                        setIsCategoryPickerOpen(false);
                        setEventNameFilter("");
                        setDateFilter("");
                        setEventFilters({ eventYear: "" });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-800"
                    >
                      <X className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
                <div className="space-y-2">
                  <label htmlFor="campaign-event-name-filter" className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Event
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <Input
                      id="campaign-event-name-filter"
                      value={eventNameFilter}
                      onChange={(e) => setEventNameFilter(e.target.value)}
                      placeholder="Search event name or year"
                      className="h-9 border-zinc-300/80 bg-white/80 pl-9 text-sm"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <CampaignEventFilters values={eventFilters} onChange={setEventFilters} />
                  <div className="min-w-0 space-y-2">
                    <label htmlFor="campaign-date-filter" className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Date</label>
                    <Input id="campaign-date-filter" type="date" value={dateFilter}
                      onChange={event => setDateFilter(event.target.value)}
                      className="h-9 min-w-0 border-zinc-300/80 bg-white/80 text-sm" />
                  </div>
                </div>

                <div
                  className="mt-4 space-y-2"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                      setIsCategoryPickerOpen(false);
                    }
                  }}
                >
                  <label htmlFor="campaign-category-trigger" className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Category
                  </label>
                  <button id="campaign-category-trigger" type="button" onClick={() => setIsCategoryPickerOpen(open => !open)}
                    aria-expanded={isCategoryPickerOpen} aria-controls="campaign-category-options" aria-haspopup="listbox"
                    className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-zinc-300/80 bg-white/80 px-3 text-left text-sm text-zinc-700">
                    <span className="truncate">{selectedCategories.length ? selectedCategories.join(", ") : "All categories"}</span>
                    <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${isCategoryPickerOpen ? "-rotate-90" : "rotate-90"}`} />
                  </button>
                  {isCategoryPickerOpen && <>
                  {selectedCategories.length > 0 && <button type="button" onClick={clearCategories} className="text-xs text-zinc-500 underline">Clear categories</button>}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <Input
                      id="campaign-category-search"
                      aria-label="Search categories"
                      value={categorySearch}
                      onFocus={() => setIsCategoryPickerOpen(true)}
                      onChange={(event) => {
                        const nextSearch = event.target.value;
                        setCategorySearch(nextSearch);
                        setActiveCategoryIndex(0);
                        setIsCategoryPickerOpen(true);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setIsCategoryPickerOpen(false);
                          setCategorySearch("");
                          event.currentTarget.blur();
                        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                          event.preventDefault();
                          setIsCategoryPickerOpen(true);
                          if (visibleCategoryOptions.length > 0) {
                            setActiveCategoryIndex((previous) =>
                              Math.max(0, Math.min(visibleCategoryOptions.length - 1, previous + (event.key === "ArrowDown" ? 1 : -1)))
                            );
                          }
                        } else if (event.key === "Enter" && isCategoryPickerOpen) {
                          event.preventDefault();
                          if (visibleCategoryOptions.length > 0) {
                            toggleCategory(visibleCategoryOptions[Math.min(activeCategoryIndex, visibleCategoryOptions.length - 1)]);
                          }
                        }
                      }}
                      placeholder="Search categories"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={isCategoryPickerOpen}
                      aria-controls="campaign-category-options"
                      aria-activedescendant={isCategoryPickerOpen && visibleCategoryOptions.length > 0 ? `campaign-category-option-${Math.min(activeCategoryIndex, visibleCategoryOptions.length - 1)}` : undefined}
                      className="h-9 border-zinc-300/80 bg-white/80 pl-9 text-sm"
                    />
                  </div>
                  {isCategoryPickerOpen && (
                    <div ref={categoryListRef} id="campaign-category-options" role="listbox" aria-label="Categories" aria-multiselectable="true" className="relative max-h-44 overflow-y-auto overscroll-contain rounded-lg border border-zinc-200 bg-white p-1">
                      {visibleCategoryOptions.map((value, index) => (
                        <button
                          key={value}
                          id={`campaign-category-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={selectedCategories.some((category) => category.toLowerCase() === value.toLowerCase())}
                          title={value}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveCategoryIndex(index)}
                          onClick={() => toggleCategory(value)}
                          className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                            index === activeCategoryIndex ? "bg-zinc-100 text-zinc-900" : "text-zinc-600 hover:bg-zinc-50"
                          }`}
                        >
                          <span className="truncate">{value}</span>
                          {selectedCategories.some((category) => category.toLowerCase() === value.toLowerCase()) && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                          )}
                        </button>
                      ))}
                      {visibleCategoryOptions.length === 0 && (
                        <p className="px-2 py-1.5 text-xs text-zinc-500">
                          {metadataLoading ? "Loading categories…" : "No categories found."}
                        </p>
                      )}
                    </div>
                  )}
                  </>}
                </div>
                </div>

                <div className="flex shrink-0 items-center justify-between border-t border-zinc-300/70 px-4 py-3 text-xs text-zinc-500">
                  <span>{filterResultsPending ? "Preparing filter results…" : `${totalItems} campaigns match`}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsFilterOpen(false)}
                    className="h-7 rounded-md border border-zinc-300/80 bg-white/80 px-2.5 text-xs font-medium text-zinc-700 hover:bg-white"
                  >
                    Done
                  </Button>
                </div>
                {metadataFailedCount > 0 && (
                  <p role="status" className="shrink-0 px-4 pb-3 text-[11px] text-amber-700">
                    Some campaign details could not be loaded. Category results may be incomplete.
                  </p>
                )}
              </div>
            )}
          </div>

          {isSuperAdmin && playground ? <Button className="btn-sidebar-noise h-10" onClick={() => setUploadOpen(true)}><Plus className="h-4 w-4" /> Upload Campaign</Button> : isSuperAdmin ? (
            <Button asChild className="btn-sidebar-noise h-10">
              <Link href={isRoundtable ? ROUNDTABLE_UPLOAD_HREF : "/campaigns/new"}>
                {isRoundtable ? <Upload className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {isRoundtable ? "Upload Campaign" : "New Campaign"}
              </Link>
            </Button>
          ) : null}
        </div>
      </CampaignPageHeader>
      {playground && uploadOpen ? <PlaygroundUploadDialog onClose={() => setUploadOpen(false)} /> : null}

      <div className="mt-5 min-h-0 flex-1 pr-1">
        <div className={listShell}>
          <CampaignListHeader />

          <div ref={listViewportRef} className="min-h-0 flex-1 overflow-y-auto">
            {loading && <div className="px-5 py-8 text-sm text-zinc-500">Loading campaigns...</div>}

            {!loading && loadError && (
              <div role="alert" className="flex items-center justify-between gap-3 border-b border-rose-200 px-5 py-3 text-sm text-rose-700">
                <span>Could not refresh campaigns: {loadError}</span>
                <Button type="button" variant="outline" onClick={() => void fetchData()} className="h-8 shrink-0 px-3 text-xs">
                  Retry
                </Button>
              </div>
            )}

            {!loading && !loadError && filterResultsPending && (
              <div role="status" className="px-5 py-8 text-sm text-zinc-500">
                Loading campaign details for the selected filters…
              </div>
            )}

            {!loading && !loadError && !filterResultsPending && visibleItems.length === 0 && (
              <div className="px-5 py-8 text-sm text-zinc-500">
                {activeFilters ? "No campaigns match the current filters." : "No campaigns found."}
              </div>
            )}

            {!loading &&
              visibleItems.map((campaign, index) => {
                const displayStatus = getCampaignDisplayStatus(campaign);
                const s = statusUI(displayStatus);
                const StatusIcon = s.icon;
                const campaignInfo = campaignInfoById[campaign.id];
                const category = campaign.category || campaignInfo?.category;
                const location = campaign.location || campaignInfo?.location;
                const eventDate = campaign.date || campaignInfo?.date;
                const creatorName = campaign.createdByUserDisplayName || campaign.createdByUsername || "";
                const isClone = campaign.campaignSource === "reused_leads";
                const sourceCampaign = campaign.cloneSummary?.sourceCampaign;
                const cloneCount = campaign.cloneSummary?.cloneCount || 0;
                const singleCloneId = campaign.cloneSummary?.singleCloneId;
                const creatorText = creatorName
                  ? `${isManualUploadCampaign(campaign) ? "Uploaded" : "Created"} by ${creatorName}`
                  : "Creator not recorded";
                const detailHref = playgroundHref(buildCampaignDetailHref(campaign.id, currentPage, isRoundtable ? "roundtable" : undefined));
                const contentGenerationState =
                  contentGenerationByCampaign[campaign.id] ||
                  stateFromContentGenerationJob(campaign.contentGenerationJob);
                const contentSummary = contentSummaryByCampaign[campaign.id];
                const emptyContentLeadIds = contentSummary?.emptyLeadIds || [];
                const emptyContentCount = emptyContentLeadIds.length;
                const contentSummaryTotal = Number(contentSummary?.total || 0);
                const contentSummaryCompleted = Number(contentSummary?.completed || 0);
                const isPreparingContent = contentGenerationState?.status === "preparing";
                const isRunningContent =
                  contentGenerationState?.status === "preparing" ||
                  contentGenerationState?.status === "running" ||
                  contentGenerationState?.status === "stopping";
                const isContentPaused = contentGenerationState?.status === "paused";
                const isJobBackedContentState = Boolean(contentGenerationState?.jobId);
                const activeContentCompleted =
                  isJobBackedContentState && contentSummaryTotal > 0
                    ? contentSummaryCompleted
                    : contentGenerationState?.completed ?? contentSummaryCompleted;
                const activeContentTotal =
                  isJobBackedContentState && contentSummaryTotal > 0
                    ? contentSummaryTotal
                    : contentGenerationState?.total || contentSummaryTotal;
                const contentProgressLabel =
                  activeContentTotal > 0
                    ? `${activeContentCompleted}/${activeContentTotal}`
                    : "";
                const contentSummaryProgressLabel =
                  contentSummaryTotal > 0 ? `${contentSummaryCompleted}/${contentSummaryTotal}` : "";
                const hasConfirmedContentSummary = Boolean(contentSummary?.loaded);
                const allDraftsFilled =
                  hasConfirmedContentSummary &&
                  (contentSummaryTotal === 0 || emptyContentCount === 0);
                const canShowIdleContentAction =
                  canGenerateContent &&
                  !isRunningContent &&
                  !isContentPaused &&
                  !allDraftsFilled;
                const shouldShowGenerateContent =
                  canShowIdleContentAction &&
                  (!hasConfirmedContentSummary || emptyContentCount === contentSummaryTotal);
                const shouldShowContinueContent =
                  canShowIdleContentAction &&
                  contentSummaryTotal > 0 &&
                  emptyContentCount > 0 &&
                  emptyContentCount < contentSummaryTotal;
                const isSelectedCampaign = campaign.id === selectedCampaignId;

                return (
                  <motion.div
                    key={campaign.id}
                    ref={isSelectedCampaign ? selectedCampaignRowRef : undefined}
                    initial={isSelectedCampaign ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: isSelectedCampaign ? 0 : index * 0.04 }}
                    data-campaign-row="true"
                    data-selected={isSelectedCampaign ? "true" : undefined}
                    aria-current={isSelectedCampaign ? "true" : undefined}
                    tabIndex={isSelectedCampaign ? -1 : undefined}
                    className={`group border-b border-zinc-300/75 transition-[background-color,box-shadow] last:border-b-0 ${
                      isSelectedCampaign
                        ? "bg-blue-50/75 shadow-[inset_4px_0_0_#2563eb,inset_0_0_0_1px_rgba(37,99,235,0.18)] dark:bg-blue-950/45 dark:shadow-[inset_4px_0_0_#60a5fa,inset_0_0_0_1px_rgba(96,165,250,0.34)]"
                        : "hover:bg-white/30"
                    }`}
                  >
                    <div className="grid gap-5 px-6 py-4 md:min-h-[9.75rem] md:grid-cols-[minmax(0,1fr)_minmax(250px,0.95fr)_max-content] md:items-start">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <Badge
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide shadow-none ${s.style}`}
                          >
                            {StatusIcon && (
                              <StatusIcon className={`mr-1.5 h-3 w-3 ${s.spin ? "animate-spin" : ""}`} />
                            )}
                            {s.label}
                          </Badge>

                          {isSelectedCampaign ? (
                            <Badge className="rounded-full border border-blue-300/80 bg-blue-100/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-800 shadow-none dark:border-blue-700/80 dark:bg-blue-950/90 dark:text-blue-200">
                              Selected
                            </Badge>
                          ) : null}

                          {category ? (
                            <>
                              <span className="h-4 w-px bg-zinc-300/80" aria-hidden="true" />
                              <Badge className="rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-blue-700 shadow-none">
                                {category}
                              </Badge>
                            </>
                          ) : null}

                        </div>

                        <Link href={detailHref} className="block">
                          <h3 className="truncate text-base font-semibold text-zinc-900 transition-colors hover:text-blue-700">
                            {campaign.name}
                          </h3>
                        </Link>

                        {isSuperAdmin && !isClone ? (
                          <p className="mt-1 truncate text-xs font-medium text-zinc-500">
                            {creatorText}
                          </p>
                        ) : null}

                        {(displayStatus === "processing" || displayStatus === "content_generating") && (
                          <div className="mt-3 max-w-xs">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${campaign.progress || 0}%` }}
                                className="h-full rounded-full bg-sidebar-primary"
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className="text-[10px] font-medium text-zinc-500">Progress</span>
                              <span className="text-[10px] font-bold text-zinc-800">
                                {campaign.progress || 0}%
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 md:self-start md:pt-8">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                            Total Leads
                          </p>
                          <p className="mt-0.5 text-2xl font-bold leading-none text-zinc-900">
                            {campaign.totalLeads}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                            To Approve
                          </p>
                          <p
                            className={`mt-0.5 text-2xl font-bold leading-none ${
                              campaign.toApprove > 0 ? "text-zinc-900" : "text-zinc-300"
                            }`}
                          >
                            {campaign.toApprove}
                          </p>
                        </div>
                      </div>

                      <div className="flex min-h-[4.5rem] flex-col gap-3 md:items-end md:pt-8">
                        <div className="flex flex-wrap items-center gap-2 md:justify-end">
                          {isSuperAdmin && isStopAllowed(campaign) ? (
                            <Button
                              onClick={(e) => openDialog("stop", campaign.id, campaign.name, e)}
                              className="h-9 rounded-md border border-red-700 bg-red-600 px-3.5 text-xs font-semibold text-white shadow-[0_8px_14px_-10px_rgba(185,28,28,0.68)] hover:border-red-800 hover:bg-red-700 hover:text-white"
                            >
                              <Square className="mr-1.5 h-3 w-3 fill-current" />
                              Stop
                            </Button>
                          ) : null}

                          {isSuperAdmin ? (
                            <Button
                              onClick={(e) => openDialog("delete", campaign.id, campaign.name, e)}
                              className="h-9 rounded-md border border-red-200/85 bg-white/82 px-3.5 text-xs font-semibold text-red-600 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.42),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                              Delete
                            </Button>
                          ) : null}

                          {canGenerateContent && isRunningContent ? (
                            <Button
                              type="button"
                              onClick={(e) => void handleStopCampaignContentGeneration(campaign.id, e)}
                              disabled={contentGenerationState?.status === "stopping"}
                              title={
                                contentGenerationState?.status === "stopping"
                                  ? contentGenerationState.message || "Stop requested. Waiting for the current lead step to finish."
                                  : isPreparingContent
                                  ? "Stop after campaign leads are loaded"
                                  : "Stop content generation for this campaign"
                              }
                              className="h-9 rounded-md border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-amber-400 hover:bg-amber-100 hover:text-amber-900 disabled:opacity-70"
                            >
                              {contentGenerationState?.status === "stopping" ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Square className="mr-1.5 h-3 w-3 fill-current" />
                              )}
                              {contentGenerationState?.status === "stopping" ? "Pausing" : "Pause"}
                              {contentProgressLabel ? (
                                <span className="ml-1.5 rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                                  {contentProgressLabel}
                                </span>
                              ) : null}
                            </Button>
                          ) : canGenerateContent && isContentPaused ? (
                            <Button
                              type="button"
                              onClick={(e) => void handleContinueCampaignContentGeneration(campaign.id, e)}
                              title={
                                (contentGenerationState?.remainingLeadIds.length ?? 0) > 0
                                  ? `Continue remaining ${contentGenerationState?.remainingLeadIds.length ?? 0} lead${
                                      (contentGenerationState?.remainingLeadIds.length ?? 0) === 1 ? "" : "s"
                                    }`
                                  : "Continue campaign content generation"
                              }
                              className="h-9 rounded-md border border-blue-200/85 bg-blue-50 px-3.5 text-xs font-semibold text-blue-700 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-blue-300 hover:bg-blue-100 hover:text-blue-800"
                            >
                              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                              Continue
                              {contentProgressLabel ? (
                                <span className="ml-1.5 rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                                  {contentProgressLabel}
                                </span>
                              ) : null}
                            </Button>
                          ) : shouldShowGenerateContent ? (
                            <Button
                              type="button"
                              onClick={(e) => handleGenerateCampaignContent(campaign, e)}
                              title={
                                contentSummaryTotal > 0
                                  ? `Generate personalized content for ${emptyContentCount} empty lead${
                                      emptyContentCount === 1 ? "" : "s"
                                    }`
                                  : contentSummary?.loading
                                    ? "Checking campaign leads for missing draft content"
                                    : "Generate personalized campaign content"
                              }
                              disabled={Boolean(contentSummary?.loading && contentSummaryTotal === 0)}
                              className="h-9 rounded-md border border-violet-200/85 bg-white/82 px-3.5 text-xs font-semibold text-violet-700 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.42),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-white/82"
                            >
                              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                              Generate Content
                            </Button>
                          ) : shouldShowContinueContent ? (
                            <Button
                              type="button"
                              onClick={(e) => handleGenerateCampaignContent(campaign, e)}
                              title={`Continue generating content for ${emptyContentCount} empty lead${
                                emptyContentCount === 1 ? "" : "s"
                              }`}
                              className="h-9 rounded-md border border-blue-200/85 bg-blue-50 px-3.5 text-xs font-semibold text-blue-700 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-blue-300 hover:bg-blue-100 hover:text-blue-800"
                            >
                              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                              Continue
                              {contentSummaryProgressLabel ? (
                                <span className="ml-1.5 rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                                  {contentSummaryProgressLabel}
                                </span>
                              ) : null}
                            </Button>
                          ) : null}

                          <Link href={detailHref}>
                            <Button
                              className="h-9 rounded-md border border-zinc-300/80 bg-white/82 px-3.5 text-xs font-semibold text-zinc-700 shadow-[0_8px_14px_-12px_rgba(2,10,27,0.42),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-zinc-300 hover:bg-white hover:text-zinc-900"
                            >
                              View Details
                              <ChevronRight className="ml-1 h-3 w-3" />
                            </Button>
                          </Link>
                          {canCloneCampaigns && <Button type="button" variant="outline" className="h-9 px-3.5 text-xs font-semibold"
                            aria-label={`Clone ${campaign.name}`} title="Create a fresh campaign from these leads"
                            onClick={event => { event.stopPropagation(); setReuseTarget(campaign); }}>
                            <Copy className="mr-1.5 h-3.5 w-3.5" />Clone
                          </Button>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-2.5">
                      <div className="flex min-w-0 flex-wrap items-center gap-3 text-xs text-zinc-500">
                        {location ? (
                          <span className="inline-flex min-w-0 items-center">
                            <span className="max-w-[13rem] truncate">{location}</span>
                          </span>
                        ) : null}

                        {location && eventDate ? (
                          <span className="h-3.5 w-px bg-zinc-300/80" aria-hidden="true" />
                        ) : null}

                        {eventDate ? (
                          <span className="inline-flex items-center">
                            {formatCampaignDate(eventDate)}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-500 md:ml-auto md:justify-end">
                        <span className="min-w-0 break-all">
                          ID <code className="select-all text-[11px]">{campaign.id}</code>
                        </span>
                        {canCloneCampaigns && (isClone || sourceCampaign || cloneCount > 0) && (
                          <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-zinc-600 dark:text-zinc-400">
                            <GitFork className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {sourceCampaign ? (
                              <span className="inline-flex min-w-0 items-center gap-1">
                                <span className="shrink-0">Cloned from</span>
                                <Link
                                  href={playgroundHref(buildCampaignCardHref(sourceCampaign.id, currentPage))}
                                  prefetch={false}
                                  scroll={false}
                                  className="min-w-0 truncate rounded-sm font-semibold text-blue-700 underline-offset-2 hover:underline dark:text-blue-300 sm:max-w-52"
                                  title={`${sourceCampaign.name} · ID ${sourceCampaign.id}`}
                                >
                                  {sourceCampaign.name}
                                </Link>
                              </span>
                            ) : isClone && <span>Cloned campaign</span>}
                            {singleCloneId ? (
                              <Link href={playgroundHref(buildCampaignCardHref(singleCloneId, currentPage))}
                                prefetch={false} scroll={false}
                                className="rounded-sm font-semibold text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
                                title={`Go to clone · ID ${singleCloneId}`}>
                                1 clone
                              </Link>
                            ) : cloneCount > 0 && (
                              <button type="button" aria-haspopup="dialog" onClick={() => setCloneListTarget(campaign)}
                                className="rounded-sm font-semibold text-blue-700 underline-offset-2 hover:underline dark:text-blue-300">
                                {cloneCount} {cloneCount === 1 ? "clone" : "clones"}
                              </button>
                            )}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Created {formatCreatedAt(campaign.createdAt)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
          </div>

          {!loading && visibleItems.length > 0 && (
            <div className="flex shrink-0 items-center justify-between border-t border-zinc-300/80 px-6 py-3">
              <span className="text-xs text-zinc-500">
                Showing {rangeStart}-{rangeEnd} of {totalItems}
              </span>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => replaceCampaignPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="h-8 rounded-md border border-zinc-300/80 bg-white/82 px-2 text-zinc-600 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>

                {visiblePageNumbers.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => replaceCampaignPage(pageNum)}
                    className={`h-8 min-w-8 rounded-md border px-2 text-xs font-semibold transition-colors ${
                      pageNum === currentPage
                        ? "border-zinc-300 bg-zinc-900 text-white"
                        : "border-zinc-300/80 bg-white/82 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => replaceCampaignPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="h-8 rounded-md border border-zinc-300/80 bg-white/82 px-2 text-zinc-600 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {canCloneCampaigns && reuseTarget && <ReuseCampaignDialog key={`${persona}:${reuseTarget.id}`} campaignId={reuseTarget.id} campaignName={reuseTarget.name} persona={persona}
        onClose={() => setReuseTarget(null)}
        onOpenExisting={(id) => {
          invalidateCampaignPages();
          setReuseTarget(null);
          router.push(playgroundHref(buildCampaignCardHref(id, currentPage)), { scroll: false });
        }}
        onCreated={(id, count) => {
          invalidateCampaignPages();
          setReuseTarget(null);
          toast.success("Campaign cloned", {
            description: `${count.toLocaleString()} ${count === 1 ? "lead" : "leads"} copied from ${reuseTarget.name}.`,
          });
          router.push(playgroundHref(buildCampaignCardHref(id, currentPage)), { scroll: false });
        }} />}

      {canCloneCampaigns && cloneListTarget && (
        <CampaignClonesDialog key={`${persona}:${cloneListTarget.id}`} campaignId={cloneListTarget.id}
          name={cloneListTarget.name} persona={persona} page={currentPage} onClose={() => setCloneListTarget(null)} />
      )}

      <CampaignActionDialog
        open={Boolean(dialogTarget)}
        mode={dialogTarget?.mode ?? "stop"}
        campaignName={dialogTarget?.name ?? "Campaign"}
        isBusy={isStopping || isDeleting || isForceDeleting}
        blockedDetail={deleteBlockedDetail}
        onClose={closeDialog}
        onConfirmStop={handleStopConfirm}
        onConfirmDelete={handleDeleteConfirm}
        onConfirmForceDelete={handleForceDeleteConfirm}
      />
    </div>
  );
}

export default function CampaignsPage() {
  const isRoundtable = usePathname() === ROUNDTABLE_PATH;
  return <CampaignListPage isRoundtable={isRoundtable} />;
}
