import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(resolve(root, relativePath), "utf8");
}

test("offboarding retains accounts and supports lifecycle reasons", () => {
  const usersPage = read("app/admin/users/page.tsx");
  const adminApi = read("app/admin/admin-api.ts");
  assert.match(usersPage, /"active" \| "inactive" \| "resigned" \| "terminated"/);
  assert.match(usersPage, /deactivationReason/);
  assert.match(usersPage, /Deactivate account/);
  assert.match(usersPage, /retained leads will be preserved/);
  assert.doesNotMatch(usersPage, /Delete User/);
  assert.match(adminApi, /deactivated\?: boolean/);
  assert.match(adminApi, /retained\?: boolean/);
  const updateCall = usersPage.match(
    /\bupdateAuthUser\(\s*editingId,\s*(\{[\s\S]*?\})\s*\)/,
  );
  assert.ok(updateCall, "Expected the edited user's updateAuthUser payload");
  const updatePayload = updateCall[1];
  assert.match(updatePayload, /lifecycleStatus:/);
  assert.doesNotMatch(updatePayload, /isActive:/);
});
