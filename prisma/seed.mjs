import { PrismaClient } from "@prisma/client";
import { seedDemo } from "./demo.mjs";

const db = new PrismaClient();
try {
  if (process.env.NODE_ENV === "production") throw new Error("Demo seed disabled in production.");
  const created = await seedDemo(db, process.env.DEMO_PASSWORD);
  console.log(created ? "Created five fictional accounts and two demo Ekubs. See README.md." :
    "Demo already exists. Accounts, passwords and ledger left unchanged.");
} finally {
  await db.$disconnect();
}
