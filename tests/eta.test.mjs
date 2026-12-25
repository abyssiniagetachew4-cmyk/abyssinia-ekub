import test from "node:test";
import assert from "node:assert/strict";
import { allocate, remaining, drawAt, online, standing, eligibleShares } from "../src/lib/eta.ts";

test("each unwon share gets one entry even when its holder is absent or unpaid", () => {
  const members = [
    {userId:"a",user:{name:"A"},seenAt:null,shares:[
      {id:"won",wonRound:{id:"first"}}, {id:"open",wonRound:null}, {id:"second",wonRound:null},
    ]},
    {userId:"b",user:{name:"B"},shares:[{id:"third",wonRound:null}]},
  ];
  assert.deepEqual(eligibleShares(members).map(s=>s.shareId), ["open","second","third"]);
  assert.deepEqual(eligibleShares([]), []);
});

test("five members at 1000 ETB, B misses week 2 and wins week 3", () => {
  const week2 = allocate(4 * 100000, []);
  const debt = { id:"B", amountSantim:100000, settlements:[], round:{ number:2, winnerName:"A" } };
  const week3 = allocate(5 * 100000, [debt]);
  assert.equal(week3.net, 400000);
  assert.equal(week3.deductions[0].name, "A");
  assert.equal(week2.net + week3.deductions[0].amountSantim, 500000);
  debt.settlements.push(week3.deductions[0]);
  assert.equal(remaining(debt), 0);
  assert.equal(allocate(100000,[debt]).net, 100000);
});

test("short collections never cause negative payouts or settle more than collected", () => {
  const debt = {id:"B", amountSantim:100000, settlements:[{amountSantim:30000}], round:{number:1,winnerName:"A"}};
  const plan = allocate(40000,[debt]);
  assert.equal(plan.net,0);
  assert.equal(plan.deductions[0].amountSantim,40000);
  debt.settlements.push(plan.deductions[0]);
  assert.equal(remaining(debt),30000);
});

test("Ethiopian draw clock and thirty second heartbeat window", () => {
  const at = drawAt(new Date("2027-02-01"),"00:30");
  assert.equal(at.toISOString(),"2027-01-31T21:30:00.000Z");
  assert.ok(online(new Date(+at-30000),at));
  assert.ok(!online(new Date(+at-30001),at));
  assert.ok(!online(null,at));
});

test("all shares must be confirmed for a paid label", () => {
  assert.equal(standing(["CONFIRMED","PENDING"]),"Pending");
  assert.equal(standing(["CONFIRMED",undefined]),"Unpaid");
  assert.equal(standing(["REJECTED"]),"Unpaid");
  assert.equal(standing(["CONFIRMED","CONFIRMED"]),"Paid");
});
