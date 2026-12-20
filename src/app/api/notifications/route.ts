import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { z } from "zod";

export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId)
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  if (isDemoUserId(userId)) return NextResponse.json({ notifications: [] });
  try {
    const notifications = await prisma.rentalNotification.findMany({
      where: { userId },
      select: {
        id: true,
        message: true,
        bookingId: true,
        read: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json({ notifications });
  } catch {
    return NextResponse.json(
      { error: "Notifications could not be loaded." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId)
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  if (isDemoUserId(userId))
    return NextResponse.json(
      { error: "The live demo is read-only." },
      { status: 403 },
    );
  const parsed = z
    .object({ id: z.string().min(1).max(128) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid notification." },
      { status: 400 },
    );
  try {
    const result = await prisma.rentalNotification.updateMany({
      where: { id: parsed.data.id, userId },
      data: { read: true },
    });
    if (!result.count)
      return NextResponse.json(
        { error: "Notification not found." },
        { status: 404 },
      );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Notification could not be updated." },
      { status: 500 },
    );
  }
}
