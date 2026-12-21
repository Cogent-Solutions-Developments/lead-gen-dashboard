import assert from "node:assert/strict";
import test from "node:test";
import { campaignLeadPhones } from "../lib/campaignLeadPhones.ts";

test("all five imported numbers are available once, with the primary first", () => {
  const primary = "+1 (202) 555-0102";
  const secondary = ["+12025550103", "+12025550104", "+12025550105", "+12025550106"];
  const phones = campaignLeadPhones(primary, { phones: [
    ...secondary.map((value) => ({ value })),
    { value: "0012025550102" },
    { value: "  " },
    null,
  ] });

  assert.deepEqual(phones, [primary, ...secondary]);
});

test("single-number and secondary-only leads display their available numbers", () => {
  assert.deepEqual(campaignLeadPhones("+12025550101", undefined), ["+12025550101"]);
  assert.deepEqual(campaignLeadPhones(null, { phones: [{ value: "+12025550102" }] }), ["+12025550102"]);
  assert.deepEqual(campaignLeadPhones("", { phones: null }), []);
});
