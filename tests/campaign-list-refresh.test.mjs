import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as campaignPageCache from "../lib/campaignPageCache.ts";

const pagePath = new URL("../app/campaigns/page.tsx", import.meta.url);
const source = ts.createSourceFile("page.tsx", readFileSync(pagePath, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let fetchInitializer;
let summaryNormalizer;
const actionInitializers = new Map([
  ["openDialog", null],
  ["handleDeleteConfirm", null],
  ["handleForceDeleteConfirm", null],
  ["finishCampaignDeletion", null],
]);
function findInitializers(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.getText(source) === "normalizeCampaignContentSummary") {
    summaryNormalizer = node.getText(source);
  }
  if (ts.isVariableDeclaration(node)) {
    const name = node.name.getText(source);
    if (name === "fetchData") fetchInitializer = node.initializer.getText(source);
    if (actionInitializers.has(name)) actionInitializers.set(name, node.initializer.getText(source));
  }
  ts.forEachChild(node, findInitializers);
}
findInitializers(source);
assert.ok(fetchInitializer, "Campaign list fetch callback must exist");
const code = ts.transpileModule(`globalThis.fetchData = ${fetchInitializer};`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

// Exercise the page's real fetch callback and cache with controlled network
// responses, so navigation and generation completion can overlap deterministically.
function createHarness() {
  campaignPageCache.invalidateCampaignPages();
  const state = { loading: false, items: [], loadError: null };
  const requests = [];
  const params = { status: "all", limit: 5, offset: 5, categories: ["Compliance"] };
  const context = {
    useCallback: (callback) => callback,
    ...campaignPageCache,
    currentQueryRef: { current: { cacheScope: "sales:user-1", pageParams: params, queryKey: "filtered-page-2", persona: "sales" } },
    latestFetchRef: { current: 0 },
    fetchInProgressRef: { current: false },
    campaignInfoCacheRef: { current: new Map() },
    listCampaigns(query, persona) {
      return new Promise((resolve, reject) => requests.push({ query, persona, resolve, reject }));
    },
    enrichCampaignMetadata: async (campaigns) => ({ campaigns, infoById: {}, failedIds: [] }),
    getCampaignInfo() {},
    getErrorMessage: (error) => error.message,
    toast: { error() {} },
  };
  for (const name of ["loading", "items", "totalItems", "loadedQueryKey", "categoryOptions", "metadataFailedCount", "loadError", "metadataLoading", "campaignInfoById"]) {
    context[`set${name[0].toUpperCase()}${name.slice(1)}`] = (value) => {
      state[name] = typeof value === "function" ? value(state[name]) : value;
    };
  }
  runInNewContext(code, context);
  return { state, requests, context, params, fetchData: context.fetchData };
}

const page = { campaigns: [{ id: "campaign-6", toApprove: 0 }], total: 10, hasMore: false, categories: ["Compliance"] };

test("generation completion overlapping a page/filter load displays results and clears loading", async () => {
  const view = createHarness();
  const navigation = view.fetchData({ force: false });
  assert.equal(view.state.loading, true);
  const generationRefresh = view.fetchData({ silent: true, showErrors: false });
  assert.equal(view.requests.length, 1, "overlapping requests share the current page fetch");
  assert.equal(view.requests[0].query, view.params);
  assert.equal(view.requests[0].persona, "sales");

  view.requests[0].resolve(page);
  await Promise.all([navigation, generationRefresh]);

  assert.equal(view.state.loading, false);
  assert.equal(view.context.fetchInProgressRef.current, false);
  assert.equal(view.state.loadedQueryKey, "filtered-page-2");
  assert.equal(view.state.items, page.campaigns);
  assert.equal(view.state.totalItems, 10);
  assert.equal(view.state.loadError, null);
});

test("an overlapping failed refresh clears loading and exposes the fetch error", async () => {
  const view = createHarness();
  const navigation = view.fetchData({ force: false });
  const generationRefresh = view.fetchData({ silent: true, showErrors: false });
  view.requests[0].reject(new Error("Campaign service unavailable"));
  await Promise.all([navigation, generationRefresh]);

  assert.equal(view.state.loading, false);
  assert.equal(view.context.fetchInProgressRef.current, false);
  assert.equal(view.state.loadError, "Campaign service unavailable");
});

test("a superseded fetch cannot clear loading or publish results before its replacement finishes", async () => {
  const view = createHarness();
  const navigation = view.fetchData({ force: false });
  campaignPageCache.invalidateCampaignPagesAfterMutation({ config: { method: "post" } });
  const generationRefresh = view.fetchData({ silent: true, showErrors: false });
  assert.equal(view.requests.length, 2, "the successful generation mutation requires a fresh request");

  view.requests[0].resolve({ ...page, campaigns: [{ id: "campaign-6", toApprove: 1 }] });
  await navigation;
  assert.equal(view.state.loading, true);
  assert.equal(view.context.fetchInProgressRef.current, true);
  assert.equal(view.state.items.length, 0);

  view.requests[1].resolve(page);
  await generationRefresh;
  assert.equal(view.state.loading, false);
  assert.equal(view.context.fetchInProgressRef.current, false);
  assert.equal(view.state.items, page.campaigns);
});

test("force delete keeps the workspace of the campaign selected in Roundtable", async () => {
  const target = { id: "roundtable-1", name: "Roundtable 001" };
  const params = { campaignKind: "roundtable", limit: 5, offset: 0 };
  await campaignPageCache.loadCampaignPage("sales:user-1", params, async () => ({ campaigns: [target], total: 1 }));
  const calls = [];
  const confirmations = [...actionInitializers].map(([name, value]) => {
    assert.ok(value, `Campaign action ${name} must exist`);
    return `globalThis.${name} = ${value};`;
  }).join("\n");
  const context = {
    ...campaignPageCache,
    persona: "sales",
    isSuperAdmin: true,
    isDeleting: false,
    isForceDeleting: false,
    items: [target],
    campaignInfoCacheRef: { current: new Map() },
    setDialogTarget(value) { context.dialogTarget = value; },
    setDeleteBlockedDetail(value) { context.deleteBlockedDetail = value; },
    setIsDeleting(value) { context.isDeleting = value; },
    setIsForceDeleting(value) { context.isForceDeleting = value; },
    setItems(update) { context.items = update(context.items); },
    setCampaignInfoById() {},
    async deleteCampaign(id, persona) {
      calls.push(["delete", id, persona ?? context.persona]);
      return { ok: false, detail: { blockers: [] } };
    },
    async forceDeleteCampaign(id, persona) {
      calls.push(["force-delete", id, persona ?? context.persona]);
      assert.equal(persona ?? context.persona, "sales");
      return { message: "Campaign force deleted" };
    },
    fetchData() { calls.push(["refresh"]); },
    getErrorMessage(error) { return error.message; },
    toast: { success() {}, error(_title, { description }) { assert.fail(description); } },
  };
  runInNewContext(ts.transpileModule(confirmations, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText, context);

  context.openDialog("delete", target.id, target.name);
  await context.handleDeleteConfirm();
  context.persona = "production";
  await context.handleForceDeleteConfirm();

  assert.deepEqual(calls, [["delete", target.id, "sales"], ["force-delete", target.id, "sales"], ["refresh"]]);
  assert.equal(context.items.length, 0);
  assert.equal(context.dialogTarget, null);
  assert.equal(campaignPageCache.readCampaignPage("sales:user-1", params), undefined);
});

test("an incomplete content summary fails before it can enter campaign list state", () => {
  assert.ok(summaryNormalizer);
  const legacySummary = { emptyLeadIds: [], total: 1, completed: 1 };
  const context = { summarizeCampaignContent: () => legacySummary };
  const code = ts.transpileModule(
    `${summaryNormalizer}\nglobalThis.normalize = normalizeCampaignContentSummary;`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  runInNewContext(code, context);

  for (const payload of [null, { total: 1, completed: 0 }, { emptyLeadIds: "lead-1", total: 1, completed: 0 }]) {
    assert.throws(() => context.normalize(payload), /content summary is unavailable/);
  }
  assert.equal(context.normalize({ leads: [] }), legacySummary);
  const emptyLeadIds = ["lead-1"];
  const currentSummary = context.normalize({ emptyLeadIds, total: 1, completed: 0 });
  assert.equal(currentSummary.loaded, true);
  assert.equal(currentSummary.emptyLeadIds, emptyLeadIds);
});
