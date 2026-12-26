import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import sharp from "sharp";

test("standalone app icons match the manifest", async () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest","utf8"));
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) {
    const image = await sharp("public"+icon.src).metadata();
    assert.equal(image.width+"x"+image.height, icon.sizes);
  }
});

test("offline fallback only handles navigation GETs", async () => {
  let handler;
  const origin = "https://example.invalid";
  runInNewContext(readFileSync("public/sw.js","utf8"), {
    self: { location: { origin }, addEventListener(_, callback) { handler = callback; } },
    URL, Response, fetch: async () => { throw Error("offline"); },
  });
  const request = { method:"GET", mode:"navigate", url:origin+"/dashboard" };
  let response;
  const respondWith = result => { response = result; };
  handler({ request: { ...request, method:"POST" }, respondWith });
  handler({ request: { ...request, mode:"cors" }, respondWith });
  assert.equal(response, undefined);
  handler({ request, respondWith });
  assert.equal((await response).status, 503);
  assert.equal((await response).headers.get("Cache-Control"), "no-store");
});