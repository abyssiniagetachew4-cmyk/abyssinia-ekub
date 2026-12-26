import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { normalizeEvidence } from "../src/lib/evidence.ts";
import { personalReceipts } from "../src/lib/receipts.ts";

test("personal receipts require the original submitter and exclude reversals", () => {
  assert.deepEqual(personalReceipts("payer"), {
    corrects: { actorId: "payer", status: "PENDING" },
    corrections: { none: {} }, status: "CONFIRMED",
  });
});

test("proof is decoded and resized, with spoofed or oversized images rejected", async () => {
  const png = await sharp({ create: { width: 2200, height: 100, channels: 3, background: "red" } }).png().toBuffer();
  const result = await normalizeEvidence(new File([png], "proof.png"));
  const metadata = await sharp(result).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.equal(metadata.width, 2048);
  await assert.rejects(normalizeEvidence(new File(["fake"], "fake.jpg", { type: "image/jpeg" })));
  await assert.rejects(normalizeEvidence(new File([png, Buffer.alloc(819200)], "large.png")));
});