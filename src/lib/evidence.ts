import sharp from "sharp";

export async function normalizeEvidence(file: File, avatar = false) {
  if (file.size > 800 * 1024) throw new RangeError();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) &&
      !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new TypeError();
  const image = await sharp(bytes, { limitInputPixels: 16000000 })
    .rotate().resize(avatar ? { width: 256, height: 256, fit: "cover" } : { width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88 }).toBuffer();
  return new Uint8Array(image);
}