import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { profileDetails } from "../src/lib/profile.ts";
import { normalizeEvidence } from "../src/lib/evidence.ts";

test("profile details normalize phone numbers and ignore uneditable fields", () => {
  const data = { name: " Hana ", phone: "+251 911-123-456", email: "other@example.test", id: "another" };
  assert.deepEqual(profileDetails.parse(data), { name: "Hana", phone: "+251911123456" });
  assert.equal(profileDetails.safeParse({ ...data, phone: "" }).success, true);
  assert.equal(profileDetails.safeParse({ ...data, phone: "123abc" }).success, false);
  assert.equal(profileDetails.safeParse({ ...data, name: " " }).success, false);
});

test("profile photos are cropped to a square JPEG", async () => {
  const png = await sharp({ create: { width: 600, height: 400, channels: 3, background: "red" } }).png().toBuffer();
  const result = await normalizeEvidence(new File([png], "profile.png"), true);
  const { width, height, format } = await sharp(result).metadata();
  assert.deepEqual([width, height, format], [256,256,"jpeg"]);
});