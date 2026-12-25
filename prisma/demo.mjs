import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { credentials } from "../src/lib/auth.ts";
import { schedule } from "../src/lib/rounds.ts";
import { payout } from "../src/lib/eta.ts";

const people = [
  ["hana", "Hana Tesfa"], ["abel", "Abel Alemu"], ["sara", "Sara Mekonnen"],
  ["dawit", "Dawit Bekele"], ["lily", "Lily Worku"],
];
const day = 86400000;
const marker = "DEMO_SEEDED_V1";

export async function seedDemo(db, password, now = new Date()) {
  if (!credentials.shape.password.safeParse(password).success)
    throw new Error("Set DEMO_PASSWORD in .env (12 characters minimum, 72 bytes maximum).");
  const users = await Promise.all(people.map(async ([alias, name]) => ({
    name, email: alias + "@example.invalid", passwordHash: await hash(password, 12),
  })));
  const today = Math.floor((now.getTime() + 3 * 3600000) / day) * day;
  const startDate = new Date(today - 6 * day);
  const accepted = new Date(today - 8 * day);

  return db.$transaction(async tx => {
    if (await tx.auditLog.findFirst({where:{action:marker},select:{id:true}})) return false;
    if (await tx.user.count()) throw new Error("Choose an empty database dedicated to the demo.");
    const accounts = await tx.user.createManyAndReturn({data:users});
    const ids = users.map(u => accounts.find(a => a.email === u.email).id);
    const organizerId = ids[0];
    const participant = userId => ({
      userId, approved:true, rulesAcceptedAt:accepted, shares:{create:[{}]},
    });
    const group = await tx.equb.create({
      data:{
        name:"Demo · Addis Weekly", organizerId, frequency:"WEEKLY", status:"ACTIVE",
        startDate, createdAt:accepted, amountSantim:100000, lateFeeSantim:5000, maxShares:5,
        inviteCode:randomBytes(24).toString("hex"),
        memberships:{create:ids.map(participant)},
        rounds:{create:schedule(startDate,"WEEKLY",ids.length)},
      },
      include:{memberships:{include:{shares:true}},rounds:{orderBy:{number:"asc"}}},
    });
    const shares = ids.map(id => group.memberships.find(m=>m.userId===id).shares[0]);
    const [first, second] = group.rounds;
    // Historical fixture only. Every live draw still uses the normal server action.
    const entries = [];
    function submit(round, index, status, time) {
      entries.push({
        status, data:{shareId:shares[index].id, roundId:round.id, actorId:ids[index],
          amountSantim:group.amountSantim, reference:"DEMO-" + round.number + "-" + index, createdAt:time},
      });
    }
    for (const i of [0,2,3,4]) submit(first,i,"CONFIRMED",new Date(+startDate+3600000));
    submit(second,0,"CONFIRMED",new Date(+now-60000));
    submit(second,1,"PENDING",new Date(+now-60000));
    submit(second,2,"REJECTED",new Date(+now-60000));
    const roots = await tx.contribution.createManyAndReturn({data:entries.map(e=>e.data)});
    await tx.contribution.createMany({data:entries.filter(e=>e.status!=="PENDING").map(({status,data})=>({
      ...data, status, actorId:organizerId, createdAt:new Date(+data.createdAt+30000),
      correctsId:roots.find(r=>r.shareId===data.shareId && r.roundId===data.roundId).id,
    }))});
    const winner = shares[2];
    const drawnAt = new Date(+startDate+15*3600000);
    await tx.round.update({where:{id:first.id},data:{
      winnerUserId:ids[2], winnerShareId:winner.id, winnerName:users[2].name, drawnAt,
    }});
    await tx.auditLog.create({data:{
      equbId:group.id, actorId:organizerId, action:"ETA", createdAt:drawnAt,
      details:{demo:true,roundId:first.id,eligible:shares.map(s=>s.id),winner:winner.id},
    }});
    const error = await payout(tx,group.id,organizerId,first.id,"Demo guarantor",400000);
    if (error) throw new Error(error);

    await tx.equb.create({data:{
      organizerId, name:"Demo · Monthly Circle", description:"Fictional group for exploring membership requests.",
      inviteCode:randomBytes(24).toString("hex"), isPublic:true, maxShares:6,
      startDate:new Date(today+14*day), frequency:"MONTHLY", amountSantim:50000,
      memberships:{create:[participant(organizerId), {userId:ids[4],requestedShares:2,rulesAcceptedAt:now}]},
    }});
    await tx.auditLog.create({data:{
      equbId:group.id,actorId:organizerId,action:marker,details:{demo:true},
    }});
    return true;
  }, {timeout:90000});
}
