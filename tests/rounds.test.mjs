import test from "node:test";
import assert from "node:assert/strict";
import { schedule, charge, canReview, canSubmit } from "../src/lib/rounds.ts";

function dates(start, frequency, count) {
  return schedule(new Date(start), frequency, count).map(r => r.dueDate.toISOString().slice(0,10));
}

test("weekly dates cross years in seven day steps", () => {
  assert.deepEqual(dates("2026-12-28","WEEKLY",3), ["2026-12-28","2027-01-04","2027-01-11"]);
});

test("monthly dates clamp in February and recover the original day", () => {
  assert.deepEqual(dates("2028-01-31","MONTHLY",4), ["2028-01-31","2028-02-29","2028-03-31","2028-04-30"]);
  assert.deepEqual(dates("2026-12-30","MONTHLY",4), ["2026-12-30","2027-01-30","2027-02-28","2027-03-30"]);
});

test("charge a single integer fee starting at local midnight after the due date", () => {
  const rules = {amountSantim:10001, lateFeeSantim:109};
  const due = new Date("2027-01-31");
  assert.equal(charge(rules,due,new Date("2027-01-31T20:59:59.999Z")).total,10001);
  assert.deepEqual(charge(rules,due,new Date("2027-01-31T21:00:00Z")), {lateFeeSantim:109,total:10110});
  assert.equal(charge(rules,due,new Date("2027-03-01")).total,10110);
});

test("submission requires approved ownership in this Ekub", () => {
  const member = {userId:"a",approved:true,equbId:"g"};
  assert.ok(canSubmit("a",member,"g"));
  assert.ok(!canSubmit("b",member,"g"));
  assert.ok(!canSubmit("a",member,"other"));
  assert.ok(!canSubmit("a",{...member,approved:false},"g"));
});

test("only organizer can review pending entries or reverse a confirmation", () => {
  assert.ok(canReview("a","a","PENDING","CONFIRMED"));
  assert.ok(canReview("a","a","PENDING","REJECTED"));
  assert.ok(canReview("a","a","CONFIRMED","REJECTED"));
  assert.ok(!canReview("a","b","PENDING","CONFIRMED"));
  assert.ok(!canReview("a","a","CONFIRMED","CONFIRMED"));
  assert.ok(!canReview("a","a","REJECTED","CONFIRMED"));
});
