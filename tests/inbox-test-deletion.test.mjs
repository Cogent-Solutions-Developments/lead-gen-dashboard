import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";

function load(relative, require) {
  const code = ts.transpileModule(readFileSync(new URL(`../${relative}`, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  runInNewContext(code, { module: mod, exports: mod.exports, require, crypto: webcrypto, AbortController, Error });
  return mod.exports;
}
function harness(overrides = {}) {
  const cells = [];
  let cursor = 0;
  let effects = [];
  let tree;
  let records = [
    { id: "test-a", subject: "Saved test A", webhookName: "Test sender", createdAt: "2026-12-01T12:00:00Z" },
    { id: "test-b", subject: "Saved test B", webhookName: "Test sender", createdAt: "2026-12-01T12:00:00Z" },
  ];
  const calls = [];
  const errors = [];
  const api = {
    INBOX_TEMPLATE: { subject: "Mail flow check", body: "Hello" },
    getInboxTestingOverview: async () => ({ webhooks: [], tests: records, total: records.length }),
    getInboxTest: async id => ({ ...records.find(row => row.id === id), body: "Hello", recipients: [], webhook: { isActive: true, deletedAt: null, campaignPurpose: "playground", departmentLabel: "Sales", name: "Test sender" } }),
    deleteInboxTest: async id => { calls.push(id); if (overrides.remove) await overrides.remove(id); records = records.filter(row => row.id !== id); return { deleted: true }; },
  };
  const react = {
    useState(initial) { const index = cursor++; if (!(index in cells)) cells[index] = typeof initial === "function" ? initial() : initial; return [cells[index], value => { cells[index] = typeof value === "function" ? value(cells[index]) : value; }]; },
    useRef(initial) { const index = cursor++; if (!(index in cells)) cells[index] = { current: initial }; return cells[index]; },
    useCallback: callback => callback,
    useEffect: callback => effects.push(callback),
  };
  const mod = load("components/playground/InboxTesting.tsx", name => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return jsxRuntime;
    if (name === "@/lib/inboxTesting") return api;
    if (name === "sonner") return { toast: { success() {}, error: (...args) => errors.push(args) } };
    return new Proxy({}, { get: (_, key) => key });
  });
  const render = () => { cursor = 0; effects = []; tree = mod.InboxTesting(); return tree; };
  function visit(predicate, node, found = []) {
    if (Array.isArray(node)) { node.forEach(child => visit(predicate, child, found)); return found; }
    if (!node || typeof node !== "object") return found;
    if (predicate(node)) found.push(node);
    visit(predicate, node.props?.children, found);
    return found;
  }
  const all = predicate => visit(predicate, tree);
  const find = predicate => { const result = all(predicate)[0]; assert.ok(result, "Missing control"); return result; };
  const flush = async () => { await new Promise(resolve => setImmediate(resolve)); render(); };
  render();
  return { render, all, find, flush, calls, errors, mount: async () => { const mountEffects = [...effects]; mountEffects.forEach(effect => effect()); await flush(); } };
}

test("delete opens confirmation and Cancel never calls the delete API", async () => {
  const view = harness(); await view.mount();
  view.find(node => node.props?.["aria-label"] === "Delete test Saved test A").props.onClick(); view.render();
  const dialog = view.find(node => node.type === "DeleteInboxTestDialog");
  assert.equal(dialog.props.subject, "Saved test A");
  assert.equal(view.calls.length, 0);
  dialog.props.onClose(); view.render();
  assert.equal(view.all(node => node.type === "DeleteInboxTestDialog").length, 0);
  assert.equal(view.calls.length, 0);
});

test("confirmed deletion removes the exact test, closes its sheet, and preserves other tests", async () => {
  const view = harness(); await view.mount();
  view.find(node => node.type === "button" && node.props?.children?.[0]?.props?.children?.[0]?.props?.children === "Saved test A").props.onClick();
  await view.flush();
  assert.equal(view.find(node => node.type === "InboxTestLeadSheet").props.testId, "test-a");
  view.find(node => node.props?.["aria-label"] === "Delete test Saved test A").props.onClick(); view.render();
  view.find(node => node.type === "DeleteInboxTestDialog").props.onConfirm(); await view.flush();
  assert.deepEqual(view.calls, ["test-a"]);
  assert.equal(view.all(node => node.type === "InboxTestLeadSheet").length, 0);
  assert.equal(view.all(node => node.props?.["aria-label"] === "Delete test Saved test A").length, 0);
  assert.equal(view.all(node => node.props?.["aria-label"] === "Delete test Saved test B").length, 1);
  assert.equal(view.all(node => node.type === "form").length, 1);
});

test("failed deletion keeps the test and its confirmation visible with the server error", async () => {
  const view = harness({ remove: async () => { throw new Error("Test emails are being processed"); } }); await view.mount();
  view.find(node => node.props?.["aria-label"] === "Delete test Saved test A").props.onClick(); view.render();
  view.find(node => node.type === "DeleteInboxTestDialog").props.onConfirm(); await view.flush();
  assert.equal(view.all(node => node.props?.["aria-label"] === "Delete test Saved test A").length, 1);
  assert.equal(view.find(node => node.type === "DeleteInboxTestDialog").props.busy, false);
  assert.equal(view.errors[0][1].description, "Test emails are being processed");
});

test("repeated confirmation while delete is pending submits only once", async () => {
  let resolve;
  const view = harness({ remove: () => new Promise(done => { resolve = done; }) }); await view.mount();
  view.find(node => node.props?.["aria-label"] === "Delete test Saved test A").props.onClick(); view.render();
  const confirm = view.find(node => node.type === "DeleteInboxTestDialog").props.onConfirm;
  confirm(); confirm(); view.render();
  assert.equal(view.calls.length, 1);
  assert.equal(view.find(node => node.type === "DeleteInboxTestDialog").props.busy, true);
  resolve(); await view.flush();
  assert.equal(view.all(node => node.type === "DeleteInboxTestDialog").length, 0);
});
