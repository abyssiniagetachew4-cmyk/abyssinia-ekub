import { SignJWT, jwtVerify, errors } from "jose";
import { z } from "zod";

export const credentials = z.object({
  email: z.string().trim().max(254).email("errors.email").toLowerCase(),
  password: z.string().min(12, "errors.short")
    .refine(value => Buffer.byteLength(value) <= 72, "errors.long"),
});

export const registration = credentials.extend({
  name: z.string().trim().min(1, "errors.name").max(100),
});

export const lifetime = 7 * 24 * 60 * 60;

function key() {
  return new TextEncoder().encode(z.string().min(32).parse(process.env.SESSION_SECRET));
}

export function signSession(id: string, version = 0) {
  return new SignJWT({ version }).setProtectedHeader({ alg: "HS256" })
    .setSubject(id).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000) + lifetime)
    .sign(key());
}

export async function sessionClaims(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"], requiredClaims: ["exp", "sub"],
    });
    const claims = z.object({ sub: z.string().min(1), version: z.number().int().nonnegative().default(0) });
    return claims.safeParse(payload).data ?? null;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}

export async function verifySession(token?: string) {
  return (await sessionClaims(token))?.sub ?? null;
}
