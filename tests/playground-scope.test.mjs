import test from "node:test";
import assert from "node:assert/strict";
import { LEGACY_PLAYGROUND_DEPARTMENTS, playgroundApiUrl, playgroundHref } from "../lib/playgroundScope.ts";
test("Playground routes campaign operations and mail settings only", () => {
  assert.equal(playgroundApiUrl("/api/campaigns", "/playground"), "/api/admin/playground/campaigns");
  assert.equal(playgroundApiUrl("/api/delegates/leads/abc/send-email", "/playground/campaigns/123"), "/api/admin/playground/delegates/leads/abc/send-email");
  assert.equal(playgroundApiUrl("/api/admin/settings/outreach/mail-webhooks", "/settings", "?section=playground"), "/api/admin/playground/admin/settings/outreach/mail-webhooks");
  assert.equal(playgroundApiUrl("/api/admin/events", "/playground"), "/api/admin/events");
  assert.equal(playgroundApiUrl("/api/campaigns", "/campaigns"), "/api/campaigns");
  assert.equal(playgroundApiUrl("/api/admin/playground/campaigns", "/playground"), "/api/admin/playground/campaigns");
});


test("Playground campaign links return to its campaign list, not the dashboard", () => {
  const previous = globalThis.window;
  globalThis.window = { location: { pathname: "/playground/campaigns/123" } };
  try {
    assert.equal(playgroundHref("/campaigns?page=3"), "/playground/campaigns?page=3");
    assert.equal(playgroundHref("/campaigns/123?returnPage=3"), "/playground/campaigns/123?returnPage=3");
    assert.equal(playgroundHref("/settings"), "/settings");
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("Playground mail webhook page uses its isolated API namespace", () => {
  assert.equal(playgroundApiUrl("/api/admin/settings/outreach/mail-webhooks", "/playground/mail-webhooks"), "/api/admin/playground/admin/settings/outreach/mail-webhooks");
});


for (const department of LEGACY_PLAYGROUND_DEPARTMENTS) {
  test(`${department}: old department links use the unified campaign navigation`, () => {
    const previous = globalThis.window;
    globalThis.window = { location: { pathname: `/playground/${department}/campaigns/123` } };
    try {
      assert.equal(playgroundHref("/campaigns?page=3&selected=123"), "/playground/campaigns?page=3&selected=123");
      assert.equal(playgroundHref("/campaigns/123?fromPage=3"), "/playground/campaigns/123?fromPage=3");
      assert.equal(playgroundHref("/admin"), "/admin");
    } finally {
      if (previous === undefined) delete globalThis.window;
      else globalThis.window = previous;
    }
  });
}
