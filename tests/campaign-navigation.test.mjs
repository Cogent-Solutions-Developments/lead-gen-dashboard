import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildCampaignCardHref,
  buildCampaignDetailHref,
  buildCampaignListReturnHref,
  didCampaignFiltersChange,
  parseCampaignPageParam,
  ROUNDTABLE_UPLOAD_HREF,
} from "../lib/campaignNavigation.ts";

const campaignListSource = readFileSync(
  new URL("../app/campaigns/page.tsx", import.meta.url),
  "utf8"
);

test("campaign detail links preserve the originating campaign page", () => {
  assert.equal(buildCampaignDetailHref("campaign-123", 5), "/campaigns/campaign-123?fromPage=5");
  assert.equal(buildCampaignDetailHref("campaign-123", 1), "/campaigns/campaign-123");
});

test("campaign return links restore the page and identify the selected campaign", () => {
  assert.equal(
    buildCampaignListReturnHref(5, "campaign-123"),
    "/campaigns?page=5&selected=campaign-123"
  );
  assert.equal(buildCampaignListReturnHref(1, "campaign-123"), "/campaigns?selected=campaign-123");
});

test("campaign relationship links carry an ID to the list locator", () => {
  assert.equal(buildCampaignCardHref("source-123"), "/campaigns?locate=source-123");
  assert.equal(buildCampaignCardHref("clone-456", 3), "/campaigns?locate=clone-456&page=3");
  assert.match(campaignListSource, /buildCampaignCardHref\(sourceCampaign\.id, currentPage\)/);
  assert.match(campaignListSource, /buildCampaignCardHref\(singleCloneId, currentPage\)/);
  assert.match(campaignListSource, /focus\(\{ preventScroll: true \}\)/);
});

test("roundtable shares the campaign upload form and preserves its own detail and return links", () => {
  assert.equal(ROUNDTABLE_UPLOAD_HREF, "/campaigns/upload?campaignKind=roundtable");
  assert.equal(buildCampaignDetailHref("campaign-123", 3, "roundtable"), "/roundtable/campaign-123?fromPage=3");
  assert.equal(buildCampaignListReturnHref(3, "campaign-123", "roundtable"), "/roundtable?page=3&selected=campaign-123");
});

test("campaign page parameters are constrained to positive whole pages", () => {
  assert.equal(parseCampaignPageParam("5.8"), 5);
  assert.equal(parseCampaignPageParam("0"), 1);
  assert.equal(parseCampaignPageParam("not-a-page"), 1);
});

test("campaign pagination survives initial and Strict Mode filter effects", () => {
  const filters = { eventName: "", date: "", categories: [] };

  assert.equal(didCampaignFiltersChange(null, filters), false);
  assert.equal(didCampaignFiltersChange(filters, { ...filters }), false);
  assert.equal(didCampaignFiltersChange(filters, { ...filters, eventName: "Angola" }), true);
  assert.equal(didCampaignFiltersChange(filters, { ...filters, date: "2027-01-20" }), true);
  assert.equal(didCampaignFiltersChange(filters, { ...filters, categories: ["Compliance"] }), true);
  assert.equal(didCampaignFiltersChange({ ...filters, categories: ["Compliance", "Technology"] }, { ...filters, categories: ["Technology", "Compliance"] }), false);
  assert.equal(didCampaignFiltersChange({ ...filters, categories: ["Compliance", "Technology"] }, { ...filters, categories: ["Technology"] }), true);
  assert.doesNotMatch(campaignListSource, /didMountFilterResetRef/);
  assert.match(
    campaignListSource,
    /if \(didCampaignFiltersChange\(previousFilters, nextFilters\)\) \{\s*replaceCampaignPage\(1\);/
  );
});

test("selected campaign highlight is immediate and dark-mode safe", () => {
  assert.match(campaignListSource, /initial=\{isSelectedCampaign \? false : \{ opacity: 0, y: 8 \}\}/);
  assert.match(campaignListSource, /delay: isSelectedCampaign \? 0 : index \* 0\.04/);
  assert.match(campaignListSource, /dark:bg-blue-950\/45/);
  assert.match(campaignListSource, /dark:shadow-\[inset_4px_0_0_#60a5fa/);
  assert.match(campaignListSource, /dark:bg-blue-950\/90 dark:text-blue-200/);
});

test("campaign filter panel offers event name, event date, and category without status choices", () => {
  assert.match(campaignListSource, /Search event name or year/);
  assert.match(campaignListSource, /id="campaign-date-filter"/);
  assert.match(campaignListSource, /id="campaign-category-search"/);
  assert.match(campaignListSource, /role="combobox"/);
  assert.match(campaignListSource, /role="listbox"/);
  assert.match(campaignListSource, /max-h-44 overflow-y-auto/);
  assert.match(campaignListSource, /aria-multiselectable="true"/);
  assert.match(campaignListSource, /selectedCategories\.join\(", "\)/);
  assert.doesNotMatch(campaignListSource, /setStatusFilter|All statuses/);
});


test("event edition, year, date range and creation date reset pagination independently", () => {
  const original = { eventName: "Expo", date: "2027-01-01", categories: ["Sponsors"] };
  for (const extra of [{ eventRegistryId: "edition-2" }, { eventYear: "2027" }, { dateTo: "2027-12-31" }, { createdDate: "2026-11-26" }]) {
    assert.equal(didCampaignFiltersChange(original, { ...original, ...extra }), true);
    assert.equal(didCampaignFiltersChange({ ...original, ...extra }, original), true);
  }
});
