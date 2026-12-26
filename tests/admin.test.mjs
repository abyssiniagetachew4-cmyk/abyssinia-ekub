import test from "node:test";
import assert from "node:assert/strict";
import { dashboardPath, isAdmin, moderate } from "../src/lib/admin.ts";

test("administration defaults to disabled and matches only full user IDs", () => {
  assert.equal(isAdmin("a", ""), false);
  assert.equal(isAdmin("", ""), false);
  assert.equal(isAdmin("one", "someone, two"), false);
  assert.equal(isAdmin("two", "one, two"), true);
});

test("non-admin actions stop before database access", async () => {
  process.env.ADMIN_USER_IDS = "owner";
  for (const action of ["hideListing","restoreListing","endSessions"]) {
    assert.equal(await moderate({}, "member", "other", action), false);
  }
  assert.equal(await moderate({}, "owner", "owner", "endSessions"), false);
});
test("the signed-in account determines its default dashboard", () => {
  process.env.ADMIN_USER_IDS = "owner, second";
  assert.equal(dashboardPath("owner"), "/admin");
  assert.equal(dashboardPath("second"), "/admin");
  assert.equal(dashboardPath("member"), "/dashboard");
  assert.equal(dashboardPath("own"), "/dashboard");
});
