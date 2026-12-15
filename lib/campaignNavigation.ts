export const CAMPAIGN_PAGE_QUERY_PARAM = "page";
export const CAMPAIGN_RETURN_PAGE_QUERY_PARAM = "fromPage";
export const CAMPAIGN_SELECTED_QUERY_PARAM = "selected";
export const CAMPAIGN_LOCATE_QUERY_PARAM = "locate";
export const CAMPAIGN_KIND_QUERY_PARAM = "campaignKind";
export const CAMPAIGN_UPLOAD_PATH = "/campaigns/upload";
export const ROUNDTABLE_PATH = "/roundtable";
export const ROUNDTABLE_UPLOAD_HREF = `${CAMPAIGN_UPLOAD_PATH}?${CAMPAIGN_KIND_QUERY_PARAM}=roundtable`;

export type CampaignKind = "standard" | "roundtable";

function getCampaignListPath(kind?: CampaignKind) {
  return kind === "roundtable" ? ROUNDTABLE_PATH : "/campaigns";
}

export type CampaignFilterSnapshot = {
  eventRegistryId?: string;
  eventYear?: string;
  dateTo?: string;
  createdDate?: string;
  eventName: string;
  date: string;
  categories: string[];
};

export function didCampaignFiltersChange(
  previous: CampaignFilterSnapshot | null,
  current: CampaignFilterSnapshot
) {
  if (!previous) return false;
  const previousCategories = new Set(previous.categories.map((value) => value.trim().toLowerCase()));
  const currentCategories = new Set(current.categories.map((value) => value.trim().toLowerCase()));
  return (
    previous.eventName !== current.eventName ||
    previous.date !== current.date ||
    (previous.dateTo || "") !== (current.dateTo || "") ||
    (previous.eventRegistryId || "") !== (current.eventRegistryId || "") ||
    (previous.eventYear || "") !== (current.eventYear || "") ||
    (previous.createdDate || "") !== (current.createdDate || "") ||
    previousCategories.size !== currentCategories.size ||
    [...previousCategories].some((value) => !currentCategories.has(value))
  );
}

export function parseCampaignPageParam(value: string | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 1;
  return Math.max(1, Math.floor(parsed));
}

export function buildCampaignDetailHref(campaignId: string, page: number, kind?: CampaignKind) {
  const safePage = parseCampaignPageParam(String(page));
  const params = new URLSearchParams();

  if (safePage > 1) {
    params.set(CAMPAIGN_RETURN_PAGE_QUERY_PARAM, String(safePage));
  }

  const query = params.toString();
  const pathname = `${getCampaignListPath(kind)}/${encodeURIComponent(campaignId)}`;
  return query ? `${pathname}?${query}` : pathname;
}

export function buildCampaignListReturnHref(page: number, campaignId: string, kind?: CampaignKind) {
  const safePage = parseCampaignPageParam(String(page));
  const params = new URLSearchParams();

  if (safePage > 1) {
    params.set(CAMPAIGN_PAGE_QUERY_PARAM, String(safePage));
  }
  params.set(CAMPAIGN_SELECTED_QUERY_PARAM, campaignId);

  return `${getCampaignListPath(kind)}?${params.toString()}`;
}

export function buildCampaignCardHref(campaignId: string, page = 1) {
  const params = new URLSearchParams({ [CAMPAIGN_LOCATE_QUERY_PARAM]: campaignId });
  const safePage = parseCampaignPageParam(String(page));
  if (safePage > 1) params.set(CAMPAIGN_PAGE_QUERY_PARAM, String(safePage));
  return `/campaigns?${params.toString()}`;
}
