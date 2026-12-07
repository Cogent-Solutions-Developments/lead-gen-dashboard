import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(resolve(root, relativePath), "utf8");
}

test("My Leads endpoints resolve to the correct pipeline prefixes", () => {
  const apiRouter = read("lib/apiRouter.ts");
  assert.match(apiRouter, /return "\/api\/delegates\/my-leads";/);
  assert.match(apiRouter, /return "\/api\/productions\/my-leads";/);
  assert.match(apiRouter, /return "\/api\/my-leads";/);
  assert.match(apiRouter, /export async function createMyLeadsCampaignFromUpload/);
  assert.match(apiRouter, /export async function addMyLeadsEventLead/);
  assert.match(apiRouter, /`\$\{getMyLeadsPrefix\(persona\)\}\/events\/\$\{encodeURIComponent\(canonicalEventKey\)\}\/leads`/);
  assert.match(apiRouter, /export async function listMyLeadsEventLeads/);
  assert.match(apiRouter, /export async function downloadMyLeadsCampaignExport/);
  assert.match(apiRouter, /export async function updateMyLead/);
  assert.match(apiRouter, /apiClient\.patch<sales\.MyLeadUpdateResponse>/);
  assert.match(apiRouter, /`\$\{getMyLeadsPrefix\(persona\)\}\/leads\/\$\{encodeURIComponent\(id\)\}`/);
});

test("admin campaign upload is one continuous, space-efficient form without step UI", () => {
  const uploadPage = read("components/campaigns/CampaignUploadForm.tsx");

  assert.match(
    uploadPage,
    /campaign-upload-form-heading[\s\S]*Choose an event[\s\S]*campaign-upload-lead-type[\s\S]*campaign-upload-category[\s\S]*campaign-upload-notes[\s\S]*type="file"/
  );
  assert.match(uploadPage, /form="upload-campaign-form"/);
  assert.doesNotMatch(
    uploadPage,
    /Step 0[123]|campaign-upload-event-heading|campaign-upload-details-heading|campaign-upload-lead-sheet-heading/
  );
  assert.doesNotMatch(
    uploadPage,
    /currentStep|uploadSteps|goNext|Select active event|Capture details|Synchronize lead sheet/
  );
  assert.doesNotMatch(uploadPage, />\s*Continue\s*</);
  assert.match(uploadPage, /xl:grid-cols-\[minmax\(18rem,0\.85fr\)_minmax\(0,1\.15fr\)\]/);
  assert.match(uploadPage, /xl:col-start-2 xl:row-span-2/);
  assert.match(uploadPage, /flex min-h-full w-full flex-col/);
  assert.match(uploadPage, /xl:grid-rows-\[auto_minmax\(0,1fr\)\]/);
  assert.match(uploadPage, /min-h-\[15rem\][\s\S]*?flex-1 resize-none rounded-\[1\.75rem\]/);
  assert.doesNotMatch(uploadPage, /max-w-5xl|min-h-40/);
});
