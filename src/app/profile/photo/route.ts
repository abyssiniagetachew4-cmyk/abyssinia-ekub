import { currentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { readWithRetry } from "@/lib/database-read";

export async function GET(request: Request) {
  const user = await currentUser();
  const key = new URL(request.url).searchParams.get("v");
  if (!user || !key || key !== user.avatarKey) return new Response(null, { status: 404 });
  const row = await readWithRetry(() => prisma.user.findUnique({
    where: { id: user.id, avatarKey: key }, select: { avatar: true },
  }));
  if (!row?.avatar) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.avatar), { headers: {
    "Content-Type": "image/jpeg", "Cache-Control": "private,no-store", "X-Content-Type-Options": "nosniff",
  } });
}