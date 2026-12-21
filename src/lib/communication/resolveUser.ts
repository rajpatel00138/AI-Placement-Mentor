import { prisma } from "@/lib/prisma";

interface SessionUserLike {
  id?: string | null;
  email?: string | null;
}

/**
 * Resolves the PostgreSQL User.id for the authenticated session.
 * Handles cases where in-memory auth fallback assigns a synthetic id (e.g. "std_001")
 * while the corresponding user record in PostgreSQL is keyed by email.
 */
export async function resolveDbUserId(
  user: SessionUserLike | null | undefined
): Promise<string | null> {
  if (!user) return null;

  if (user.id) {
    const byId = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true },
    });
    if (byId) return byId.id;
  }

  if (user.email) {
    const byEmail = await prisma.user.findUnique({
      where: { email: user.email.toLowerCase() },
      select: { id: true },
    });
    if (byEmail) return byEmail.id;
  }

  return null;
}
