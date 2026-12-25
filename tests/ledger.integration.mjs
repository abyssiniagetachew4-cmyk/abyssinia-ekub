// Run with node --env-file=.env tests/ledger.integration.mjs on a development database.
import assert from "node:assert/strict";
import { withTestDatabase } from "./test-database.mjs";
import { startGroup, recordPayment } from "../src/lib/rounds.ts";
import { draw, payout, transfer } from "../src/lib/eta.ts";
import { dashboardQuery, pendingQuery } from "../src/lib/dashboard.ts";

await withTestDatabase(async (db, transaction) => {
  const account = name => db.user.create({data:{ name, email:name+"@example.invalid", passwordHash:"disabled" }});
  const a = await account("owner"), b = await account("member");
  const group = await db.equb.create({data:{
    organizerId:a.id, name:"Example", amountSantim:10001, lateFeeSantim:109,
    frequency:"MONTHLY", startDate:new Date("2020-01-31"),
    memberships:{create:{userId:a.id,approved:true,shares:{create:[{},{}]}}},
  }});
  const start = actor => transaction(tx => startGroup(tx,group.id,actor));
  assert.ok(await start(a.id));
  const member = await db.membership.create({data:{userId:b.id,equbId:group.id,approved:true,
    shares:{create:[{}]}}, include:{shares:true}});
  assert.ok(await start(b.id));
  assert.equal(await start(a.id),"");
  assert.ok(await start(a.id));
  const rounds = await db.round.findMany({orderBy:{number:"asc"}});
  assert.equal(rounds.length,3);
  const input = { group:group.id, round:rounds[0].id, share:member.shares[0].id, previous:"", status:"PENDING" };
  const record = (actor,change={}) => transaction(tx => recordPayment(tx,actor,{...input,...change}));
  assert.ok(await record(a.id));
  assert.ok(await record(b.id,{round:rounds[1].id}));
  assert.equal(await record(b.id),"");
  const head = () => db.contribution.findFirstOrThrow({where:{corrections:{none:{}}}});
  const first = await head();
  assert.equal(first.lateFeeSantim,109);
  const confirm = {previous:first.id,status:"CONFIRMED"};
  assert.ok(await record(b.id,confirm));
  const results = await Promise.allSettled([record(a.id,confirm),record(a.id,confirm)]);
  assert.equal(results.filter(r=>r.status==="fulfilled" && r.value==="").length,1);
  for (const result of results) if (result.status==="rejected") assert.equal(result.reason.code,"P2002");
  assert.equal(await db.contribution.count({where:{status:"CONFIRMED"}}),1);
  assert.equal(await record(a.id,{previous:(await head()).id,status:"REJECTED"}),"");
  assert.equal(await record(b.id,{previous:(await head()).id}),"");
  assert.equal(await record(a.id,{previous:(await head()).id,status:"CONFIRMED"}),"");
  assert.equal(await db.contribution.count({where:{status:"CONFIRMED",corrections:{none:{}}}}),1);
  assert.equal(await db.contribution.count(),5);
  await assert.rejects(db.contribution.delete({where:{id:(await head()).id}}), /append-only/);
  console.log("Schedule, permissions, concurrent review and append-only corrections passed.");
  const runDraw = (actor,reason) => transaction(tx => draw(tx,group.id,actor,rounds[0].id,reason));
  assert.ok(await runDraw(a.id));
  assert.ok(await runDraw(a.id,"Too soon"));
  await db.round.update({where:{id:rounds[0].id},data:{postponedAt:new Date(0)}});
  assert.ok(await runDraw(b.id,"Wrong organizer"));
  const draws = await Promise.all([runDraw(a.id,"Member absent"),runDraw(a.id,"Member absent")]);
  assert.equal(draws.filter(v=>v==="").length,1);
  const log = await db.auditLog.findFirstOrThrow({where:{action:"ETA"}});
  assert.equal(log.details.eligible.length,3);
  assert.equal(log.details.fallbackReason,"Member absent");
  assert.equal(await transaction(tx=>payout(tx,group.id,a.id,rounds[0].id,"Witness",10110)),"");
  assert.ok(await record(b.id));
  const owner = await db.membership.findFirstOrThrow({where:{userId:a.id},include:{shares:true}});
  const move = actor => transaction(tx=>transfer(tx,group.id,actor,rounds[1].id,owner.shares[0].id,owner.id,member.id));
  assert.ok(await move(b.id));
  assert.equal(await move(a.id),"");
  await db.membership.updateMany({where:{equbId:group.id},data:{seenAt:new Date()}});
  const automatic = await Promise.all([a,b].map(user =>
    transaction(tx=>draw(tx,group.id,user.id,rounds[1].id))));
  assert.deepEqual(automatic.sort(),["","errors.drawClosed"]);
  assert.equal(await db.auditLog.count({where:{equbId:group.id,action:"ETA"}}),2);
  const second = await db.round.findUniqueOrThrow({where:{id:rounds[1].id}});
  assert.notEqual(second.winnerShareId,log.details.winner.shareId);
  console.log("Postponement, concurrent fallback, transfer, automatic draw and no repeat winner passed.");

  const people = await Promise.all(["A","B","C","D","E"].map(account));
  const draft = await db.equb.create({data:{
    name:"Private draft", organizerId:a.id, amountSantim:100, frequency:"WEEKLY",
    startDate:new Date(), memberships:{create:{userId:people[1].id}},
  }});
  assert.equal((await db.membership.findMany(pendingQuery(people[1].id)))[0].equb.name,draft.name);
  assert.deepEqual(await db.equb.findMany(dashboardQuery(people[1].id)),[]);
  assert.deepEqual(await db.membership.findMany(pendingQuery(b.id)),[]);
  const fixture = await db.equb.create({data:{
    organizerId:people[0].id,name:"Weekly",amountSantim:100000,frequency:"WEEKLY",
    startDate:new Date("2020-01-01"),status:"ACTIVE",
    memberships:{create:people.map(u=>({userId:u.id,approved:true,shares:{create:[{}]}}))},
  },include:{memberships:{include:{shares:true,user:true}}}});
  const payouts = [];
  // Pin historical results in this fixture only. Production draws always use randomInt.
  for (const [i,name] of ["C","A","B","D","E"].entries()) {
    const winner = fixture.memberships.find(m=>m.user.name===name);
    const r = await db.round.create({data:{equbId:fixture.id,number:i+1,dueDate:new Date(Date.UTC(2020,0,1+i*7)),
      winnerName:name,winnerUserId:winner.userId,winnerShareId:winner.shares[0].id,drawnAt:new Date()}});
    payouts.push(r.id);
  }
  for (const [i,roundId] of payouts.entries()) {
    const paid = fixture.memberships.filter(m=>!(i===1 && m.user.name==="B"));
    const rows = await db.contribution.createManyAndReturn({data:paid.map(m=>({
      shareId:m.shares[0].id,roundId,amountSantim:100000,
    }))});
    await db.contribution.createMany({data:rows.map(r=>({shareId:r.shareId,roundId,amountSantim:100000,
      correctsId:r.id,status:"CONFIRMED"}))});
    const recordPayout = () => transaction(tx=>payout(tx,fixture.id,people[0].id,roundId,"Witness",paid.length*100000));
    if (i===2) {
      const [admin,debtor,other] = await Promise.all(people.slice(0,3).map(u=>db.equb.findMany(dashboardQuery(u.id))));
      for (const groups of [admin,debtor,other]) assert.deepEqual(groups.map(g=>g.id),[fixture.id]);
      assert.equal(admin[0].memberships.length,5);
      assert.equal(admin[0].rounds[i].contributions.length,5);
      assert.equal(debtor[0].memberships.length,1);
      assert.equal(debtor[0].memberships[0].userId,people[1].id);
      assert.equal(debtor[0].rounds[i].contributions.length,1);
      assert.equal(debtor[0].rounds[1].debts.length,1);
      assert.equal(other[0].rounds[1].debts.length,0);
      console.log("Dashboard visibility and private payment and debt scopes passed.");
    }
    if (i===2) assert.equal((await Promise.all([recordPayout(),recordPayout()])).filter(v=>v==="").length,1);
    else assert.equal(await recordPayout(),"");
  }
  const third = await db.payout.findUniqueOrThrow({where:{roundId:payouts[2]},include:{settlements:{include:{debt:true}}}});
  assert.equal(third.amountSantim,400000n);
  assert.equal(third.settlements.length,1);
  assert.equal(third.settlements[0].amountSantim,100000);
  assert.equal(third.settlements[0].debt.roundId,payouts[1]);
  assert.equal((await db.equb.findUniqueOrThrow({where:{id:fixture.id}})).status,"COMPLETED");
  console.log("Five weeks passed. B received ETB 4000 and A recovered ETB 1000 exactly once.");
});
