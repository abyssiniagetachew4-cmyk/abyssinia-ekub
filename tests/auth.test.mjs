import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { registration, signSession, verifySession } from "../src/lib/auth.ts";

const data = { name: " Hana ", email: " Hana@Example.com ", password: "a long phrase" };

test("normalize account identifiers", () => {
  assert.deepEqual(registration.parse(data), { ...data, name: "Hana", email: "hana@example.com" });
});

test("reject invalid fields and bcrypt truncation", () => {
  for (const change of [{name:" "}, {email:"bad"}, {password:"short"}, {password:"ሀ".repeat(25)}])
    assert.equal(registration.safeParse({...data,...change}).success, false);
});

test("verify session identity and reject missing, malformed and incorrectly signed tokens", async () => {
  process.env.SESSION_SECRET = randomBytes(32).toString("hex");
  const token = await signSession("user1");
  assert.equal(await verifySession(token), "user1");
  assert.equal(await verifySession(), null);
  assert.equal(await verifySession("bad"), null);
  process.env.SESSION_SECRET = randomBytes(32).toString("hex");
  assert.equal(await verifySession(token), null);
});
