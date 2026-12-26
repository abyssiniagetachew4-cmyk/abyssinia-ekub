import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";

export async function GET(_: Request, context: RouteContext<"/evidence/[id]">) {
  const user = await requireUser();
  const { id } = await context.params;
  const evidence = await readWithRetry(() => prisma.evidence.findFirst({
    where: { contributionId: id, contribution: { OR: [
      { actorId: user.id }, { round: { equb: { organizerId: user.id } } },
    ] } },
    select: { image: true },
  }));
  if (!evidence) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(evidence.image), { headers: {
    "Content-Type": "image/jpeg", "Cache-Control": "private,no-store", "X-Content-Type-Options": "nosniff",
  } });
}