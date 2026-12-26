import test from "node:test";
import assert from "node:assert/strict";
import { readWithRetry, connectionFailed } from "../src/lib/database-read.ts";

test("a temporary Prisma initialization failure can recover", async () => {
  let calls = 0;
  const result = await readWithRetry(async () => {
    if (++calls === 1) throw Object.assign(new Error(), { errorCode: "P1001" });
    return 42;
  });
  assert.equal(result, 42);
  assert.equal(calls, 2);
});

test("persistent connection loss stops after one retry", async () => {
  let calls = 0;
  const failure = Object.assign(new Error(), { code: "P1017" });
  await assert.rejects(readWithRetry(async () => { calls++; throw failure; }), failure);
  assert.equal(calls, 2);
  assert.ok(connectionFailed(Object.assign(new Error(), { code: "P2024" })));
});

test("authentication and schema errors propagate immediately", async () => {
  for (const code of ["P1000", "P2021"]) {
    let calls = 0;
    const failure = Object.assign(new Error(), { code });
    await assert.rejects(readWithRetry(async () => { calls++; throw failure; }), failure);
    assert.equal(calls, 1);
  }
});
test("Prisma can omit the connection error code during initialization", () => {
  const error = new Error("Can't reach database server at localhost");
  assert.equal(connectionFailed(error), false);
  error.name = "PrismaClientInitializationError";
  assert.equal(connectionFailed(error), true);
  error.message = "Authentication failed";
  assert.equal(connectionFailed(error), false);
});
