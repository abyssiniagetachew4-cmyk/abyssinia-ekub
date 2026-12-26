import assert from "node:assert/strict";
import { withTestDatabase } from "./test-database.mjs";
import { moderate } from "../src/lib/admin.ts";

await withTestDatabase(async db => {
  const account = name => db.user.create({data:{name,email:name+"@example.invalid", passwordHash:"disabled"}});
  const admin = await account("admin"), member = await account("member");
  process.env.ADMIN_USER_IDS = admin.id;
  const group = await db.equb.create({data:{
    name:"Test", organizerId: member.id, amountSantim: 100, frequency:"WEEKLY", startDate:new Date(), isPublic:true,
  }});
  assert.equal(await moderate(db,admin.id,group.id,"hideListing"),false);
  await db.report.create({data:{equbId:group.id, reporterId:admin.id}});
  assert.equal(await moderate(db,member.id,group.id,"hideListing"),false);
  assert.equal(await moderate(db,admin.id,group.id,"hideListing"),true);
  assert.equal((await db.equb.findUniqueOrThrow({where:{id:group.id}})).isPublic,false);
  assert.equal(await moderate(db,admin.id,group.id,"restoreListing"),true);
  assert.equal(await db.auditLog.count(),2);
  assert.equal(await moderate(db,admin.id,member.id,"endSessions"),true);
  const updated = await db.user.findUniqueOrThrow({where:{id:member.id}});
  assert.equal(updated.sessionVersion,1);
  assert.equal(updated.passwordHash,member.passwordHash);
});