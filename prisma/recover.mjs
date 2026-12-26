import { PrismaClient } from "@prisma/client";
import { issueCode } from "../src/lib/recovery.ts";
import { credentials } from "../src/lib/auth.ts";
import { createInterface } from "node:readline/promises";

if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error("Use a private interactive terminal.");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const db = new PrismaClient();
try {
  const email = credentials.shape.email.safeParse(await terminal.question("Your account email: "));
  if (!email.success) throw Error("Enter a valid email address.");
  const code = await issueCode(db, email.data);
  console.log(code ? "Private reset code (15 minutes): " + code : "Check the email or wait one minute before retrying.");
} finally {
  terminal.close();
  await db.$disconnect();
}