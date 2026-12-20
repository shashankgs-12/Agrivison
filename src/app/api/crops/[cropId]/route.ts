import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  variety: z.string().trim().max(120).nullable().optional(),
  sowingDate: z.string().date().optional(),
  expectedHarvest: z.string().date().nullable().optional(),
  growthStage: z.enum(["Seedling", "Vegetative", "Flowering", "Fruiting", "Maturation", "Harvesting"]).optional(),
  area: z.number().finite().positive().optional(),
  waterNeed: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
  health: z.enum(["Excellent", "Good", "Fair", "Under Stress", "Diseased"]).nullable().optional(),
  diseaseStatus: z.string().trim().max(160).nullable().optional(),
}).refine(value => Object.keys(value).length > 0, "No changes supplied.");

export async function PATCH(request: Request, { params }: { params: Promise<{ cropId: string }> }) {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (isDemoUserId(userId)) return NextResponse.json({ error: "The live demo is read-only." }, { status: 403 });
  const { cropId } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the crop details and try again." }, { status: 400 });
  try {
    const crop = await prisma.crop.findFirst({ where: { id: cropId, farm: { ownerId: userId } }, select: { farm: { select: { area: true } } } });
    if (!crop) return NextResponse.json({ error: "Crop not found for this account." }, { status: 404 });
    if (parsed.data.area !== undefined && parsed.data.area > crop.farm.area)
      return NextResponse.json({ error: "Crop area cannot exceed the linked farm area." }, { status: 400 });
    const updated = await prisma.crop.updateMany({ where: { id: cropId, farm: { ownerId: userId } }, data: parsed.data });
    if (!updated.count) return NextResponse.json({ error: "Crop not found for this account." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Crop could not be updated." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ cropId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (isDemoUserId(userId)) return NextResponse.json({ error: "The live demo is read-only." }, { status: 403 });
  const { cropId } = await params;
  if (!cropId || cropId.length > 100) return NextResponse.json({ error: "The selected crop ID is invalid." }, { status: 400 });
  try {
    const result = await prisma.crop.deleteMany({ where: { id: cropId, farm: { ownerId: userId } } });
    if (result.count === 0) return NextResponse.json({ error: "Crop not found for this account." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Crop delete failed:", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: "Crop could not be deleted." }, { status: 500 });
  }
}
