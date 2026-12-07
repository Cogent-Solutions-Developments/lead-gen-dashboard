import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const require = createRequire(import.meta.url);
const storageKey = "leadgen.auth.session";
const signInPaths = [
  ["/api/auth/login", "loginWithPassword", ["test-user", "password"]],
  ["/api/auth/mfa/login/verify", "verifyMfaLogin", ["challenge", "123456"]],
  ["/api/auth/mfa/login/recovery-code", "verifyMfaRecoveryCode", ["challenge", "recovery-code"]],
];
const compiledAuth = ts.transpileModule(read("lib/auth.ts"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadAuth() {
  const compiledModule = { exports: {} };
  const storage = new Map();
  const requests = [];
  let reply;
  const dependencies = {
    "@/lib/playgroundScope": { playgroundApiUrl: (path) => path },
    "@/lib/devNgrok": { getLocalDevNgrokHeaders: () => ({}) },
    "./campaignPageCache": { invalidateCampaignPages() {} },
  };
  runInNewContext(compiledAuth, {
    module: compiledModule,
    exports: compiledModule.exports,
    URL,
    Headers,
    AbortSignal,
    CustomEvent,
    process: { env: { NEXT_PUBLIC_API_BASE_URL: "https://api.example.test" } },
    window: {
      dispatchEvent() {},
      localStorage: {
        getItem: (key) => storage.get(key),
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.delete(key),
      },
    },
    fetch: async (url) => {
      requests.push(new URL(url).pathname);
      return Response.json(reply);
    },
    require: (name) => dependencies[name] ?? require(name),
  });

  return { auth: compiledModule.exports, storage, requests, respondWith: (value) => { reply = value; } };
}

function session(role) {
  return {
    accessToken: "test-token",
    tokenType: "bearer",
    expiresIn: 3600,
    expiresAt: Date.now() + 3600000,
    user: { id: "test-user", username: "test-user", role },
  };
}

for (const [path, method, args] of signInPaths) {
  test(`${method} only establishes a Light session for a super admin`, async () => {
    const { auth, storage, requests, respondWith } = loadAuth();
    const nonAdminRoles = auth.AUTH_ROLES.filter((role) => role !== "super_admin_user");
    for (const role of [...nonAdminRoles, "unknown"]) {
      respondWith(session(role));
      await assert.rejects(auth[method](...args), /super administrators only/);
      assert.equal(storage.has(storageKey), false);
    }

    respondWith(session("super_admin_user"));
    await auth[method](...args);
    assert.equal(auth.getStoredAuthSession()?.user.role, "super_admin_user");
    assert.equal(auth.getAuthToken(), "test-token");
    assert.ok(requests.every((request) => request === path));
  });
}

test("password sign-in can still start MFA without creating a session", async () => {
  const { auth, storage, respondWith } = loadAuth();
  respondWith({ mfaRequired: true, challengeId: "challenge", expiresIn: 120, method: "totp" });
  const challenge = await auth.loginWithPassword("test-user", "password");
  assert.equal(auth.isMfaLoginChallenge(challenge), true);
  assert.equal(storage.has(storageKey), false);
});

test("a previously stored non-admin session cannot render pages or provide a token", () => {
  const { auth, storage } = loadAuth();
  for (const role of auth.AUTH_ROLES.filter((role) => role !== "super_admin_user")) {
    storage.set(storageKey, JSON.stringify(session(role)));
    assert.equal(auth.getStoredAuthSession(), null);
    assert.equal(auth.getAuthHeader().Authorization, undefined);
  }
});

test("refresh clears the stored session when a super admin's role changes", async () => {
  const { auth, storage, respondWith } = loadAuth();
  storage.set(storageKey, JSON.stringify(session("super_admin_user")));
  respondWith({ user: session("ceo_user").user });
  await auth.fetchCurrentAuthUser();
  assert.equal(auth.getStoredAuthSession(), null);
  assert.equal(storage.has(storageKey), false);
});

test("the Light shell redirects before mounting protected UI and preserves session validation", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /if \(!session && !isAuthRoute\) \{\s*router\.replace\("\/sign-in"\)/);
  assert.match(shell, /if \(!session\) \{\s*return isAuthRoute \? .* : null;/);
  assert.match(shell, /refresh: fetchCurrentAuthUser/);
  assert.match(shell, /validateSessionOnReload/);
});

test("Light removes staff workspaces and usage tracking while keeping admin navigation", () => {
  for (const route of [
    "app/my-leads/page.tsx",
    "app/team-leads/page.tsx",
    "app/manager/user-performance/page.tsx",
    "app/admin/user-performance/page.tsx",
    "app/admin/user-activity/page.tsx",
    "app/nizo-ai/page.tsx",
    "app/business/operations/page.tsx",
    "app/business/marketing/page.tsx",
    "app/business/finance/page.tsx",
    "hooks/useActivityTracking.ts",
  ]) {
    assert.equal(existsSync(new URL(`../${route}`, import.meta.url)), false, route);
  }
  assert.doesNotMatch(read("lib/peopleApi.ts"), /activity\/heartbeat|user-activity/);
  assert.doesNotMatch(read("lib/auth.ts"), /user-performance|manager\/performance/);
  assert.match(read("components/layout/AdminPanelShell.tsx"), /User & Role Management/);
});
