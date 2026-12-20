import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { isActiveAdmin } from "@/lib/auth/authorization";

const feedbackSchema = z.object({
  type: z.enum(["ISSUE", "APPRECIATION"]),
  description: z.string().trim().min(5).max(5000),
  image: z.string().max(4_200_000).optional().nullable(),
  imageType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to send feedback." }, { status: 401 });
  if (isDemoUserId(userId)) return NextResponse.json({ error: "The live demo is read-only." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 4_300_000) return NextResponse.json({ error: "Feedback is too large." }, { status: 413 });
  try {
    const parsed = feedbackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your feedback and try again." }, { status: 400 });
    }
    const { type, description, image, imageType } = parsed.data;
    if (image) {
      const imageMatch = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
      if (!imageMatch || !imageType || imageMatch[1] !== imageType) {
        return NextResponse.json({ error: "Choose a valid image file." }, { status: 400 });
      }
      if (Buffer.from(imageMatch[2], "base64").byteLength > 3 * 1024 * 1024) {
        return NextResponse.json({ error: "Images must be 3 MB or smaller." }, { status: 413 });
      }
    }
    const feedback = await prisma.feedback.create({
      data: { userId, type, description, imageData: image || null, imageType: image ? imageType : null },
      select: { id: true, type: true, createdAt: true },
    });
    return NextResponse.json({ feedback }, { status: 201 });
  } catch (error) {
    console.error("Feedback submission failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: "Unable to save feedback right now." }, { status: 500 });
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (session.user.role !== "ADMIN" || !await isActiveAdmin(session.user.id)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const feedback = await prisma.feedback.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, description: true, imageType: true, status: true, createdAt: true, user: { select: { name: true, email: true, phone: true } } },
  });
  return NextResponse.json({ feedback: feedback.map(({ imageType, ...item }) => ({ ...item, hasImage: Boolean(imageType) })) });
}

const statusSchema = z.object({ status: z.enum(["NEW", "REVIEWING", "RESOLVED"]) });

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (session.user.role !== "ADMIN" || !await isActiveAdmin(session.user.id)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const payload = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().min(1), status: statusSchema.shape.status }).safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid feedback status." }, { status: 400 });
  const feedback = await prisma.feedback.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status }, select: { id: true, status: true } }).catch(() => null);
  if (!feedback) return NextResponse.json({ error: "Feedback not found." }, { status: 404 });
  return NextResponse.json({ feedback });
}
