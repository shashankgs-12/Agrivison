import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isActiveAdmin } from "@/lib/auth/authorization";

const IMAGE_DATA_URL = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ feedbackId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (session.user.role !== "ADMIN" || !await isActiveAdmin(session.user.id)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { feedbackId } = await params;
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { imageData: true, imageType: true },
  });
  if (!feedback?.imageData || !feedback.imageType) {
    return NextResponse.json({ error: "No image is attached to this feedback." }, { status: 404 });
  }

  const match = IMAGE_DATA_URL.exec(feedback.imageData);
  if (!match || match[1] !== feedback.imageType) {
    return NextResponse.json({ error: "The stored image is invalid." }, { status: 415 });
  }

  const image = Buffer.from(match[2], "base64");
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": feedback.imageType,
      "Content-Length": String(image.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
