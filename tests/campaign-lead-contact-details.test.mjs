import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as emailTracking from "../lib/campaignEmailTracking.ts";
import { formatCampaignLeadClipboard } from "../lib/campaignLeadClipboard.ts";

const requireModule = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/leads/CampaignLeadContactDetails.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const exports = {};
runInNewContext(code, {
  exports,
  require(name) {
    if (name === "@/lib/campaignEmailTracking") return emailTracking;
    if (name === "@/components/ui/button") return {
      Button: ({ children, onClick, "aria-label": label }) => createElement("button", { onClick, "aria-label": label }, children),
    };
    return requireModule(name);
  },
});
const { CampaignLeadContactSummary, CampaignLeadSentSummary, CampaignLeadContactDialog } = exports;
const primaryEmail = "primary@example.test";
const extraEmail = "second@example.test";
const priorEmail = "previous@example.test";
const primaryPhone = "+12025550101";
const extraPhone = "+12025550102";
const emails = [primaryEmail, extraEmail];
const phones = [primaryPhone, extraPhone];
const emailRows = emailTracking.emailTrackingRows(emails, [
  { email: primaryEmail, stage: 0, status: "sent" },
  { email: primaryEmail, stage: 1, status: "failed" },
  { email: extraEmail, stage: 0, status: "awaiting_callback" },
  { email: priorEmail, stage: 1, status: "sent" },
], primaryEmail, "sent");

test("the lead row shows one email, one phone, and a details trigger for extras", () => {
  const html = renderToStaticMarkup(createElement(CampaignLeadContactSummary, { emails, phones }));
  assert.ok(html.includes(primaryEmail));
  assert.ok(html.includes(primaryPhone));
  assert.ok(!html.includes(extraEmail));
  assert.ok(!html.includes(extraPhone));
  assert.match(html, /aria-haspopup="dialog".*Show 2 more contact details/);
  const single = renderToStaticMarkup(createElement(CampaignLeadContactSummary, {
    emails: [primaryEmail], phones: [primaryPhone],
  }));
  assert.ok(!single.includes("<button"));
});

test("the sent summary counts initial confirmations for current addresses only", () => {
  const html = renderToStaticMarkup(createElement(CampaignLeadSentSummary, { emailRows, whatsappStatus: "queued" }));
  assert.match(html, /WhatsApp: Queued/);
  assert.match(html, /Initial email: 1 of 2 addresses sent/);
  assert.match(html, /Some email deliveries need attention/);
  assert.match(html, />1\/2</);
  assert.match(html, /text-amber-700/);
  assert.match(html, /text-rose-700/);
  assert.doesNotMatch(html, /rounded-full/);
  assert.equal(emailRows.find(({ email }) => email === priorEmail).deliveries.length, 1);
});

test("the popup shows every contact alongside the corresponding delivery result", () => {
  const html = renderToStaticMarkup(createElement(CampaignLeadContactDialog, {
    leadName: "Sample Lead", phones, emailRows, whatsappStatus: "queued", onCopy() {},
  }));
  assert.match(html, /<dialog[^>]+aria-labelledby=/);
  assert.ok(html.includes("Sample Lead"));
  for (const email of [...emails, priorEmail]) assert.ok(html.includes(`aria-label="Copy email ${email}"`));
  for (const phone of phones) assert.ok(html.includes(`aria-label="Copy phone number ${phone}"`));
  assert.ok(!html.includes("Copy details"));
  for (const value of [...emails, priorEmail, ...phones]) assert.ok(html.includes(value), value);
  assert.match(html, /Follow-up 1.*Failed/);
  assert.match(html, /role="img" aria-label="Initial email: Awaiting confirmation"[^>]*><\/span><button[^>]*Copy email second@example.test/);
  assert.match(html, /Previous address/);
  assert.match(html, /WhatsApp.*Queued/);
});

test("pending recipient status is accessible without a visible Pending label", () => {
  const rows = emailTracking.emailTrackingRows([primaryEmail], [], primaryEmail);
  const html = renderToStaticMarkup(createElement(CampaignLeadContactDialog, {
    leadName: "Sample Lead", phones: [], emailRows: rows, whatsappStatus: "pending", onCopy() {},
  }));
  assert.match(html, /aria-label="Initial email: Pending"/);
  assert.doesNotMatch(html, />Pending</);
});

test("lead clipboard text includes every current address and phone number", () => {
  const lead = {
    employeeName: "Sample Lead", title: "Manager", company: "Example",
    linkedinUrl: "", companyUrl: "https://example.test",
  };
  const allPhones = [...phones, "+12025550103", "+12025550104", "+12025550105"];
  const allEmails = [...emails, "third@example.test", "fourth@example.test", "fifth@example.test"];
  const copied = formatCampaignLeadClipboard(lead, allEmails, allPhones);
  assert.match(copied, /^Name: Sample Lead/m);
  allEmails.forEach((email, index) => assert.ok(copied.includes(`Email ${index + 1}: ${email}`)));
  allPhones.forEach((phone, index) => assert.ok(copied.includes(`Phone ${index + 1}: ${phone}`)));
  assert.ok(!copied.includes(priorEmail));
  const single = formatCampaignLeadClipboard(lead, [primaryEmail], []);
  assert.ok(single.includes(`Email: ${primaryEmail}\nPhone: -`));
});

test("email-only delivery details show the count and copy controls without phone or WhatsApp", () => {
  const rows = emailTracking.emailTrackingRows(emails, emails.map(email => ({
    email, stage: 0, status: "sent",
  })), primaryEmail);
  const summary = renderToStaticMarkup(createElement(CampaignLeadSentSummary, { emailRows: rows }));
  assert.match(summary, />2\/2</);
  assert.doesNotMatch(summary, /WhatsApp/);

  const dialog = renderToStaticMarkup(createElement(CampaignLeadContactDialog, {
    leadName: "Inbox test", phones: [], emailRows: rows, onCopy() {},
  }));
  assert.doesNotMatch(dialog, /Phone numbers|WhatsApp/);
  for (const email of emails) assert.ok(dialog.includes(`aria-label="Copy email ${email}"`));
});
