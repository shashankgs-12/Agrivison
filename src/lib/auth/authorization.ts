import { prisma } from "@/lib/prisma";

export async function isActiveAdmin(userId: string | undefined) {
  if (!userId) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } });
  return user?.isActive === true && user.role === "ADMIN";
}
