import assert from "node:assert/strict";
import { compare } from "bcryptjs";
import { withTestDatabase } from "./test-database.mjs";
import { issueCode, redeemCode } from "../src/lib/recovery.ts";
import { sessionClaims, signSession } from "../src/lib/auth.ts";

await withTestDatabase(async db => {
  const email = "recovery@example.invalid";
  const user = await db.user.create({ data: { email, name: "Test", passwordHash: "disabled" } });
  const old = await sessionClaims(await signSession(user.id));
  const password = "test recovery password";
  const expired = await issueCode(db, email, Date.now() - 960000);
  assert.equal(await redeemCode(db,email,expired,password),false);
  const code = await issueCode(db,email);
  assert.equal(code.length,24);
  assert.equal(await issueCode(db,email),null);
  assert.equal(await redeemCode(db,email,"invalid",password),false);
  const results = await Promise.all([1,2].map(()=>redeemCode(db,email,code,password)));
  assert.equal(results.filter(Boolean).length,1);
  const changed = await db.user.findUniqueOrThrow({ where: { email } });
  assert.equal(changed.resetDigest,null);
  assert.equal(await compare(password,changed.passwordHash),true);
  assert.equal(await db.user.findUnique({ where: { id: old.sub, sessionVersion: old.version } }),null);
  assert.equal(await redeemCode(db,email,code,password),false);
});