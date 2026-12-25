import test from "node:test";
import assert from "node:assert/strict";
import { settings, request, approvalScope } from "../src/lib/ekub.ts";

const group = { name: "Friends", amountSantim: "100.05", lateFeeSantim: "0.1",
  startDate: "2027-01-01", frequency: "MONTHLY", ownShares: "0" };

test("convert ETB exactly and calculate a three-share pot", () => {
  const parsed = settings.parse(group);
  assert.equal(parsed.amountSantim, 10005);
  assert.equal(parsed.lateFeeSantim, 10);
  assert.equal(parsed.amountSantim * 3, 30015);
});

test("reject invalid rules", () => {
  for (const change of [{amountSantim:"0"}, {amountSantim:"1.333"}, {lateFeeSantim:"-1"},
    {amountSantim:"21474836.48"}, {frequency:"DAILY"}, {startDate:"2027-02-29"}])
    assert.equal(settings.safeParse({...group,...change}).success, false);
});

test("require a valid invite, acceptance and positive whole shares", () => {
  const data = { inviteCode:"a".repeat(48), requestedShares:"3", accepted:"on" };
  assert.equal(request.parse(data).requestedShares, 3);
  for (const change of [{accepted:undefined}, {inviteCode:"bad"}, {requestedShares:"0"}, {requestedShares:"2.5"}])
    assert.equal(request.safeParse({...data,...change}).success, false);
});

test("approval query binds the organizer, draft and accepted pending membership", () => {
  assert.deepEqual(approvalScope("owner","request"), {
    id:"request", approved:false, rulesAcceptedAt:{not:null},
    equb:{ organizerId:"owner", status:"DRAFT" },
  });
});
