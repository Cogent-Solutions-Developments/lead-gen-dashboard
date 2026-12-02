import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import ExcelJS from "exceljs";

const require = createRequire(import.meta.url);

test("patched minimatch preserves the callable API required by legacy tools", () => {
  const match = require("minimatch");
  assert.equal(typeof match, "function");
  assert.equal(match("app/playground/page.tsx", "app/**/*.tsx"), true);
  assert.equal(match("app/playground/page.tsx", "app/**/*.js"), false);
  assert.equal(match("a+b.txt", match.escape("a+b.txt")), true);
});

test("ExcelJS exports and reopens lead data with conditional-format UUIDs", async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Test leads");
  sheet.addRows([["Email", "Count"], ["test@example.com", 4], ["other@example.com", 2]]);
  sheet.addConditionalFormatting({ ref: "B2:B3", rules: [{
    type: "dataBar", minLength: 0, maxLength: 100, gradient: false,
    cfvo: [{ type: "min" }, { type: "max" }], color: { argb: "FF2563EB" },
  }] });
  const exported = await workbook.xlsx.writeBuffer();
  const reopened = new ExcelJS.Workbook();
  await reopened.xlsx.load(exported);
  assert.equal(reopened.getWorksheet("Test leads").getCell("A2").value, "test@example.com");
  assert.equal(reopened.getWorksheet("Test leads").getCell("B3").value, 2);
  assert.equal(reopened.getWorksheet("Test leads").conditionalFormattings[0].rules[0].type, "dataBar");
});
