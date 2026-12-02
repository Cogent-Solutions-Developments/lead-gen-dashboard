import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function page(file) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(code, { module: mod, exports: mod.exports, URLSearchParams,
    require: name => { assert.equal(name, "next/navigation"); return { redirect: href => { throw { href }; } }; },
  });
  return async props => {
    try { await mod.exports.default(props); } catch (error) {
      if (typeof error?.href === "string") return error.href;
      throw error;
    }
  };
}

test("legacy department campaign lists redirect without losing pagination and filters", async () => {
  const render = page("app/playground/[department]/page.tsx");
  assert.equal(await render({ searchParams: Promise.resolve({ page: "3", categories: ["Energy", "Finance"] }) }),
    "/playground/campaigns?page=3&categories=Energy&categories=Finance");
  assert.equal(await render({ searchParams: Promise.resolve({}) }), "/playground/campaigns");
});

test("legacy campaign details redirect to the same campaign and keep return navigation", async () => {
  const render = page("app/playground/[department]/campaigns/[id]/page.tsx");
  assert.equal(await render({ params: Promise.resolve({ id: "campaign-123" }), searchParams: Promise.resolve({ returnPage: "3" }) }),
    "/playground/campaigns/campaign-123?returnPage=3");
});


test("Playground API calls always use Sales even when a different persona is stored", () => {
  const mod = { exports: {} };
  const modules = Object.fromEntries(["api", "apidele", "apiproduction", "apidelegatesales"].map(name => [
    `@/lib/${name}`, { listCampaigns: () => name },
  ]));
  modules["@/lib/persona"] = { getStoredPersona: () => "production" };
  const context = { module: mod, exports: mod.exports, window: { location: { pathname: "/playground/campaigns" } },
    require: name => modules[name] ?? {},
  };
  runInNewContext(ts.transpileModule(readFileSync(new URL("../lib/apiRouter.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, context);
  assert.equal(mod.exports.listCampaigns({}, "delegates"), "api");
  context.window.location.pathname = "/campaigns";
  assert.equal(mod.exports.listCampaigns({}, "delegates"), "apidele");
  assert.equal(mod.exports.listCampaigns({}), "apiproduction");
});
