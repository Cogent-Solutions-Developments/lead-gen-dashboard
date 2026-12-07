import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("duplicate event rows merge into one card while retaining provenance", async () => {
  const { mergeDuplicateEventLeadRows } = await import(
    pathToFileURL(resolve(root, "lib/leads/mergeEventLeadRows.ts")).href
  );
  const base = {
    canonicalEventKey: "event-1",
    employeeName: "Jane Doe",
    title: "CEO",
    company: "Acme",
    email: "jane@example.com",
    phone: "",
    linkedinUrl: "",
    companyUrl: "",
    category: "Technology",
    isManualLead: false,
    manualLeadAddedByUsername: "",
    primaryDepartment: "sales",
    departments: ["sales"],
    departmentTags: [{ department: "sales", label: "Sales" }],
    owners: [],
    originHistory: [],
    ownershipCount: 1,
    isSuppressed: false,
    contactReadOnly: false,
  };
  const rows = [
    { ...base, id: "lead-1", mergedLeadIds: ["lead-1"], leadIdentityKey: "identity-a", originSources: [{ sourceType: "cs_database", label: "CS Database" }] },
    { ...base, id: "lead-2", mergedLeadIds: ["lead-2"], leadIdentityKey: "identity-b", originSources: [{ sourceType: "user_upload", ownerUsername: "sasan", label: "Sasan's Leads" }] },
  ];
  const merged = mergeDuplicateEventLeadRows(rows);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].mergedLeadIds, ["lead-1", "lead-2"]);
  assert.equal(merged[0].originSources.length, 2);
});

test("deal bell identity is verified server-side", () => {
  const route = read("app/api/ring-bell/route.ts");
  const auth = read("lib/server/apiAuth.ts");
  assert.match(route, /verifyBackendUser\(request\)/);
  assert.match(route, /canRingDealBell\(user\)/);
  assert.doesNotMatch(route, /request\.json\(\)/);
  assert.match(auth, /\/api\/auth\/me/);
  assert.match(auth, /cache: "no-store"/);
});
