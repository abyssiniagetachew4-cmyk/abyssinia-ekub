import assert from "node:assert/strict";
import { withTestDatabase } from "./test-database.mjs";
import { browse, decide, reportGroup, requestMembership } from "../src/lib/ekub.ts";

await withTestDatabase(async (db, transaction) => {
  const [owner, a, b, c] = await Promise.all(["Host Secret","Alice","Bob","Cara"].map((name,i) =>
    db.user.create({data:{name,email:i+"@example.invalid",passwordHash:"disabled"}})));
  const base = { organizerId:owner.id, name:"Friends", amountSantim:100000,
    startDate:new Date(), frequency:"WEEKLY", maxShares:2 };
  const hidden = await db.equb.create({data:base});
  await db.equb.create({data:{...base,isPublic:true,status:"ACTIVE"}});
  const open = await db.equb.create({data:{...base,isPublic:true,description:"Savings circle",
    memberships:{create:{userId:owner.id,approved:true,shares:{create:[{}]}}}}});
  const [listing,...rest] = await browse(db,{q:"CIRCLE",min:100000,max:100000});
  assert.equal(rest.length,0);
  assert.equal(listing.free,1);
  assert.equal(listing.organizer,"Host");
  assert.deepEqual(Object.keys(listing).sort(),["amountSantim","description","free","frequency","id","name","organizer","startDate"]);
  assert.deepEqual(await browse(db,{frequency:"MONTHLY"}),[]);
  assert.deepEqual(await browse(db,{min:100001}),[]);
  const join = (user,group=open.id) => transaction(tx=>requestMembership(tx,user.id,{group,accepted:"on",requestedShares:1}));
  assert.ok(await join(a,hidden.id));
  assert.ok(await join(owner));
  assert.ok(await transaction(tx=>reportGroup(tx,a.id,hidden.id)));
  assert.equal(await transaction(tx=>reportGroup(tx,a.id,open.id)),"");
  await assert.rejects(transaction(tx=>reportGroup(tx,a.id,open.id)),{code:"P2002"});
  for(const user of [a,b,c]) assert.equal(await join(user),"");
  const requests = await db.membership.findMany({where:{equbId:open.id,approved:false}});
  const review = (user,member,allow) => transaction(tx=>decide(tx,user.id,member.id,allow));
  assert.ok((await review(a,requests[0],true)).error);
  assert.ok((await review(a,requests[0],false)).error);
  assert.equal((await review(owner,requests[2],false)).group,open.id);
  const rejected = [a,b,c].find(u=>u.id===requests[2].userId);
  await db.user.update({where:{id:rejected.id},data:{discoveryAt:new Date()}});
  assert.equal(await join(rejected),"errors.slowDown");
  const results = await Promise.all(requests.slice(0,2).map(m=>review(owner,m,true)));
  assert.equal(results.filter(r=>r.group===open.id).length,1);
  assert.equal(results.filter(r=>r.error==="errors.capacity").length,1);
  assert.equal(await db.share.count({where:{membership:{equbId:open.id}}}),2);
  assert.deepEqual(await browse(db,{}),[]);
  console.log("Private and started groups hidden, redaction, filters, reports, throttling, rejection and concurrent approvals passed.");
});
