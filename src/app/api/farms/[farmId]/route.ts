import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { z } from "zod";

export async function PATCH(request:Request,{params}:{params:Promise<{farmId:string}>}) {
  const userId=(await auth())?.user?.id;
  if(!userId) return NextResponse.json({error:"Authentication required."},{status:401});
  if(isDemoUserId(userId)) return NextResponse.json({error:"The live demo is read-only."},{status:403});
  const {farmId}=await params;
  if(!/^\d+$/.test(farmId)) return NextResponse.json({error:"Invalid farm ID."},{status:400});
  const schema=z.object({name:z.string().trim().min(1).max(120),location:z.string().trim().min(1).max(500),
    soilType:z.string().trim().max(120).nullable(),waterSource:z.string().trim().max(120).nullable(),
    irrigationDetails:z.string().trim().max(1000).nullable().optional()});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Check the farm name and location."},{status:400});
  try {
    const result=await prisma.farm.updateMany({where:{id:Number(farmId),ownerId:userId},data:parsed.data});
    if(!result.count) return NextResponse.json({error:"Farm not found for this account."},{status:404});
    return NextResponse.json({ok:true});
  } catch {
    return NextResponse.json({error:"Farm could not be updated."},{status:500});
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ farmId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (isDemoUserId(userId)) return NextResponse.json({ error: "The live demo is read-only." }, { status: 403 });
  const { farmId } = await params;
  if (!/^\d+$/.test(farmId)) return NextResponse.json({ error: "The selected farm ID is invalid." }, { status: 400 });

  try {
    const result = await prisma.farm.deleteMany({ where: { id: Number(farmId), ownerId: userId } });
    if (result.count === 0) return NextResponse.json({ error: "Farm not found for this account." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Farm delete failed:", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: "Farm could not be deleted." }, { status: 500 });
  }
}
