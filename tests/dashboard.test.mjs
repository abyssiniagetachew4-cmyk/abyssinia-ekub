import assert from "node:assert/strict";
import test from "node:test";
import { dashboardQuery, pendingQuery, paymentSummary, balances, reminders } from "../src/lib/dashboard.ts";
import { charge } from "../src/lib/rounds.ts";
import { remaining } from "../src/lib/eta.ts";

test("group access requires ownership or approved membership and requests stay separate", () => {
  const query = dashboardQuery("alice");
  const mine = { userId: "alice", approved: true };
  assert.deepEqual(query.where.OR, [{ organizerId: "alice" }, { memberships: { some: mine } }]);
  assert.deepEqual(pendingQuery("alice").where, { userId: "alice", approved: false, equb: { status: "DRAFT" } });
  const where = query.select.rounds.select.contributions.where;
  assert.deepEqual(where.corrections, { none: {} });
  assert.deepEqual(where.OR, [{round:{equb:{organizerId:"alice"}}},{share:{membership:mine}}]);
});

const due = new Date("2027-01-04");
const draw = new Date("2027-01-04T15:00Z");
const rules = { amountSantim: 100000, lateFeeSantim: 5000 };
const entry = status => ({ ...rules, status });

test("only confirmed entries count and only missing or rejected shares need payment", () => {
  const late = charge(rules, due, new Date("2027-01-04T21:00Z"));
  assert.deepEqual(paymentSummary([entry("CONFIRMED"),entry("PENDING"),entry("REJECTED"),undefined],late.total),
    {paid:1, pending:1, rejected:1, unpaid:2, due:210000, collected:105000});
  assert.equal(paymentSummary([entry("PENDING")],100000).due,0);
});

test("due window spans three local calendar days and late begins after midnight in Ethiopia", () => {
  const at = iso => reminders(new Date(iso),due,draw,false,1,1);
  assert.equal(at("2026-12-31T20:59:59Z").soon,false);
  assert.equal(at("2026-12-31T21:00:00Z").soon,true);
  assert.equal(at("2027-01-04T20:59:59Z").late,false);
  assert.deepEqual(at("2027-01-04T21:00:00Z"), {late:true, soon:false, draw:false, rejected:true});
});

test("draw reminders have a 24-hour window and clear after a draw", () => {
  const at = iso => reminders(new Date(iso),due,draw,false,0,0);
  assert.equal(at("2027-01-03T14:59:59Z").draw,false);
  assert.deepEqual(at("2027-01-03T15:00:00Z"), {late:false, soon:false, draw:true, rejected:false});
  assert.equal(at("2027-01-04T15:00:00Z").draw,false);
  assert.equal(reminders(due,due,draw,true,0,0).draw,false);
});

test("deductions reduce both sides of a debt without netting unrelated balances", () => {
  const rows = [
    { debtor:"A", creditor:"B", amount:remaining({amountSantim:100000,settlements:[{amountSantim:30000}]}) },
    { debtor:"C", creditor:"A", amount:50000 },
    { debtor:"C", creditor:"B", amount:remaining({amountSantim:50000,settlements:[{amountSantim:50000}]}) },
  ];
  assert.deepEqual(balances(rows,"A"), {owe:70000,owed:50000,outstanding:120000});
  assert.equal(balances(rows,"B").owed,70000);
});
