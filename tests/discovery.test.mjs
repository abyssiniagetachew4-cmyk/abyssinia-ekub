import test from "node:test";
import assert from "node:assert/strict";
import { settings, filters, publicRequest, freeShares, firstName, decide } from "../src/lib/ekub.ts";

const base = { name:"Friends", frequency:"WEEKLY", startDate:"2027-04-01",
  amountSantim:"100", lateFeeSantim:"0", ownShares:"1" };

test("private by default, public listings require a description and space for another member", () => {
  assert.equal(settings.parse(base).isPublic,false);
  assert.equal(settings.safeParse({...base,isPublic:"public",description:" "}).success,false);
  assert.equal(settings.safeParse({...base,maxShares:"2",ownShares:"2"}).success,false);
  assert.equal(settings.safeParse({...base,maxShares:"1"}).success,false);
  assert.equal(settings.parse({...base,isPublic:"public",description:"Weekly savings"}).isPublic,true);
});

test("public requests require rule acceptance and never use an invitation as a group ID", () => {
  const data = { group:"cmy2mqdcc0000vz6of69yfbbz", requestedShares:"2" };
  assert.equal(publicRequest.safeParse(data).success,false);
  assert.equal(publicRequest.parse({...data,accepted:"on"}).requestedShares,2);
  assert.equal(publicRequest.safeParse({...data,group:"",accepted:"on"}).success,false);
});

test("capacity counts issued shares and ignores pending requests", () => {
  const memberships = [2,0,1].map(shares=>({_count:{shares}}));
  assert.equal(freeShares({memberships,maxShares:5}),2);
  assert.equal(freeShares({memberships,maxShares:3}),0);
});

test("approval and rejection stop before reading membership when the organizer lock fails", async () => {
  const tx = {equb:{updateMany:async ({where})=>{
    assert.equal(where.organizerId,"visitor");
    assert.equal(where.status,"DRAFT");
    return {count:0};
  }}};
  for(const allow of [true,false])
    assert.equal((await decide(tx,"visitor","request",allow)).error,"errors.approval");
});

test("only first name is shown, ETB bounds are exact and invalid filters fail", () => {
  assert.equal(firstName("  ሀና  አበበ "), "ሀና");
  assert.deepEqual(filters.parse({min:"10.01",max:"20"}), {min:1001,max:2000});
  assert.equal(filters.safeParse({min:"10",max:"1"}).success,false);
  assert.equal(filters.safeParse({frequency:"DAILY"}).success,false);
});
