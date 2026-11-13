import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolve the employee row for a logged-in user.
 * Prefer Employee.userId; if missing, auto-link when exactly one unlinked
 * company employee shares the user's email (work or personal).
 */
export async function resolveEmployeeForUser(
  prisma: PrismaService,
  companyId: string,
  userId: string,
) {
  const linked = await prisma.employee.findFirst({
    where: { companyId, userId, deletedAt: null },
  });
  if (linked) return linked;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  const email = user?.email?.trim().toLowerCase();
  if (!email) return null;

  const matches = await prisma.employee.findMany({
    where: {
      companyId,
      deletedAt: null,
      userId: null,
      OR: [
        { email: { equals: email, mode: 'insensitive' } },
        { personalEmail: { equals: email, mode: 'insensitive' } },
      ],
    },
  });
  if (matches.length !== 1) return null;

  try {
    return await prisma.employee.update({
      where: { id: matches[0].id },
      data: { userId },
    });
  } catch {
    return prisma.employee.findFirst({
      where: { companyId, userId, deletedAt: null },
    });
  }
}
