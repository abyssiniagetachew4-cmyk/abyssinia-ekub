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

export function signSession(id: string) {
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" })
    .setSubject(id).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000) + lifetime)
    .sign(key());
}

export async function verifySession(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"], requiredClaims: ["exp", "sub"],
    });
    return z.string().min(1).safeParse(payload.sub).data ?? null;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}
