import assert from "node:assert/strict";
import test from "node:test";
import { monthlyTotals } from "../src/lib/monthly.ts";

test("confirmation months roll over at Addis midnight and sum integer santim", () => {
  const entry = time => ({ createdAt: new Date(time), amountSantim: 10001, lateFeeSantim: 99 });
  const result = monthlyTotals([entry("2026-12-31T20:59Z"),entry("2026-12-31T21:00Z"),entry("2027-01-01T09:00Z")]);
  assert.deepEqual(result.months.map(([m,r]) => [m,r.count,r.total]), [["2027-01",2,20200],["2026-12",1,10100]]);
  assert.deepEqual(result.overall, { count: 3, base: 30003, fees: 297, total: 30300 });
  assert.equal(monthlyTotals([]).overall.total, 0);
});