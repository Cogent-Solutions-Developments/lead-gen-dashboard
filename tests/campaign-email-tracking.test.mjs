import assert from "node:assert/strict";
import test from "node:test";
import {
  campaignLeadEmails, emailTrackingRows, normalizeEmailRecipientDeliveries,
} from "../lib/campaignEmailTracking.ts";

test("campaign lead contact and tracking data keeps every distinct email", () => {
  const emails = campaignLeadEmails("primary@example.test", { emails: [
    { value: "PRIMARY@example.test" }, { value: "second@example.test" },
    { value: "third@example.test" }, { value: "fourth@example.test" },
  ] });
  assert.equal(emails.length, 4);
  const deliveries = normalizeEmailRecipientDeliveries([
    { email: "second@example.test", stage: 0, status: "sent" },
    { email: "third@example.test", stage: 0, status: "retry" },
    { email: "second@example.test", stage: 1, status: "failed" },
  ]);
  const rows = emailTrackingRows(emails, deliveries, emails[0], "sent");
  assert.deepEqual(rows.map(({ deliveries: history }) => history.map(({ status }) => status)), [
    ["pending"], ["sent", "failed"], ["retry"], ["pending"],
  ]);
});

test("legacy aggregate status is used only for the primary email", () => {
  const rows = emailTrackingRows(["primary@example.test", "alt@example.test"], [], "primary@example.test", "sent");
  assert.deepEqual(rows.map(({ deliveries }) => deliveries[0].status), ["sent", "pending"]);
});
