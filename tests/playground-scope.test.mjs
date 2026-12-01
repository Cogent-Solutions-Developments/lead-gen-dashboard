import test from "node:test";
import assert from "node:assert/strict";
import { playgroundApiUrl } from "../lib/playgroundScope.ts";
test("Playground routes campaign operations and mail settings only", () => {
  assert.equal(playgroundApiUrl("/api/campaigns", "/playground"), "/api/admin/playground/campaigns");
  assert.equal(playgroundApiUrl("/api/delegates/leads/abc/send-email", "/playground/campaigns/123"), "/api/admin/playground/delegates/leads/abc/send-email");
  assert.equal(playgroundApiUrl("/api/admin/settings/outreach/mail-webhooks", "/settings", "?section=playground"), "/api/admin/playground/admin/settings/outreach/mail-webhooks");
  assert.equal(playgroundApiUrl("/api/admin/events", "/playground"), "/api/admin/events");
  assert.equal(playgroundApiUrl("/api/campaigns", "/campaigns"), "/api/campaigns");
  assert.equal(playgroundApiUrl("/api/admin/playground/campaigns", "/playground"), "/api/admin/playground/campaigns");
});
