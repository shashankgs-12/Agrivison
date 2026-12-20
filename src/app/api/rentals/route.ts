import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { equipmentSchema, bookingSchema, dateSchema, estimate, today } from "@/lib/rentals";
import { Prisma, EquipmentCategory, RentalStatus } from "@prisma/client";
import { z } from "zod";
import { normalizeEquipmentImages } from "@/lib/rentals/images";

class Failure extends Error { constructor(message: string, public status = 400) { super(message); } }
const fail = (message: string, status = 400): never => { throw new Failure(message,status); };
async function identity(sessionId?: string | null) {
  const id = sessionId === undefined ? (await auth())?.user?.id : sessionId;
  if (!id || isDemoUserId(id)) fail("Sign in to a registered account to use rentals.",401);
  const user = await prisma.user.findUnique({where:{id:id!},select:{id:true,isActive:true}});
  if (!user?.isActive) fail("Account unavailable.",403);
  return id!;
}
function errorResponse(e: unknown) {
  if (e instanceof Failure) return Response.json({error:e.message},{status:e.status});
  if (e instanceof z.ZodError) return Response.json({error:e.issues[0]?.message || "Invalid input."},{status:400});
  console.error("Rental API failed", e instanceof Error ? e.name : "unknown");
  return Response.json({error:"Rental service unavailable. Please retry."},{status:500});
}
async function lock(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "Equipment" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) fail("Equipment not found.",404);
  return tx.equipment.findUniqueOrThrow({where:{id},include:{prices:true}});
}
async function checkSlot(tx: Prisma.TransactionClient, id:string, date:string, start:number,end:number) {
  const [block, booking] = await Promise.all([
    tx.equipmentBlock.findFirst({where:{equipmentId:id,date,start:{lt:end},end:{gt:start}}}),
    tx.rentalBooking.findFirst({where:{equipmentId:id,date,status:"CONFIRMED",start:{lt:end},end:{gt:start}}})
  ]);
  if (block || booking) fail("This time slot is unavailable.",409);
}
const publicSelect = { id:true,name:true,category:true,otherName:true,description:true,condition:true,images:true,village:true,town:true,district:true,state:true,latitude:true,longitude:true,operatorAvailable:true,transportationAvailable:true,additionalCharges:true,conditions:true,available:true,workingStart:true,workingEnd:true,prices:true,owner:{select:{name:true}} } as const;
export async function GET(request: Request) {
  try {
    const p = new URL(request.url).searchParams;
    const sessionId = (await auth())?.user?.id;
    if (isDemoUserId(sessionId)) {
      if (p.has("id")) fail("Equipment not found.", 404);
      if (p.get("mode") === "bookings") return Response.json({ bookings: [], notifications: [], userId: sessionId });
      return Response.json({ items: [], total: 0, page: 1 });
    }
    const userId = await identity(sessionId ?? null);
    if (p.get("mode")==="mine") {
      const items=await prisma.equipment.findMany({where:{ownerId:userId,archived:false},select:{...publicSelect,images:false},orderBy:{createdAt:"desc"},take:100});
      return Response.json({items:items.map(i=>({...i,images:["/api/rentals/image?id="+encodeURIComponent(i.id)+"&index=0"]}))});
    }
    if (p.get("mode")==="bookings") {
      const bookings = await prisma.rentalBooking.findMany({where:{OR:[{farmerId:userId},{equipment:{ownerId:userId}}]},include:{equipment:{select:{id:true,name:true,ownerId:true}},farmer:{select:{name:true}}},orderBy:{createdAt:"desc"},take:100});
      const notifications = await prisma.rentalNotification.findMany({where:{userId},orderBy:{createdAt:"desc"},take:50});
      return Response.json({bookings,notifications,userId});
    }
    if (p.get("id")) {
      const item = await prisma.equipment.findFirst({where:{id:p.get("id")!,OR:[{archived:false},{ownerId:userId}]},select:{...publicSelect,images:false}});
      if (!item) fail("Equipment not found.",404);
      const date = dateSchema.parse(p.get("date") || today());
      const [blocks, bookings, imageCounts, owner] = await Promise.all([
        prisma.equipmentBlock.findMany({where:{equipmentId:item!.id,date}}),
        prisma.rentalBooking.findMany({where:{equipmentId:item!.id,date,status:"CONFIRMED"},select:{start:true,end:true}}),
        prisma.$queryRaw<Array<{count:number}>>`SELECT cardinality(images) AS count FROM "Equipment" WHERE id = ${item!.id}`,
        prisma.equipment.findUnique({where:{id:item!.id},select:{ownerId:true,contactPhone:true}})
      ]);
      return Response.json({item:{...item,images:Array.from({length:imageCounts[0]?.count||0},(_,i)=>"/api/rentals/image?id="+encodeURIComponent(item!.id)+"&index="+i)},blocks,bookings,isOwner:owner?.ownerId===userId, ...(owner?.ownerId===userId ? {contactPhone:owner.contactPhone}: {})});
    }
    const page = Math.max(1,Math.min(10000,Number(p.get("page"))||1));
    const category = p.get("category");
    const min = p.get("min"), max = p.get("max");
    const amount = (s:string|null) => s === null || s === "" ? undefined : z.coerce.number().min(0).max(10000000).parse(s);
    const where: Prisma.EquipmentWhereInput = {
      archived:false,
      ...(p.get("q") ? {name:{contains:p.get("q")!.slice(0,120),mode:"insensitive"}} : {}),
      ...(category ? {category:z.nativeEnum(EquipmentCategory).parse(category)} : {}),
      ...(p.get("town") ? {town:{contains:p.get("town")!.slice(0,100),mode:"insensitive"}} : {}), ...(p.get("district") ? {district:{contains:p.get("district")!.slice(0,100),mode:"insensitive"}} : {}), ...(p.get("state") ? {state:{contains:p.get("state")!.slice(0,100),mode:"insensitive"}} : {}),
      ...(p.get("village") ? {village:{contains:p.get("village")!.slice(0,100),mode:"insensitive"}} : {}),
      ...(p.has("available") ? {available:p.get("available")==="true"} : {}),
      ...(min || max ? {prices:{some:{amount:{gte:amount(min),lte:amount(max)}}}} : {})
    };
    if (p.has("lat") || p.has("lng")) {
      const lat=z.coerce.number().min(-90).max(90).parse(p.get("lat"));
      const lng=z.coerce.number().min(-180).max(180).parse(p.get("lng"));
      const radius=z.coerce.number().min(1).max(500).parse(p.get("radius") || 25);
      const nearby=await prisma.$queryRaw<Array<{id:string}>>`SELECT id FROM "Equipment" WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND 6371 * 2 * asin(sqrt(least(1, power(sin(radians(latitude - ${lat}) / 2), 2) + cos(radians(${lat})) * cos(radians(latitude)) * power(sin(radians(longitude - ${lng}) / 2), 2)))) <= ${radius}`;
      where.id={in:nearby.map(x=>x.id)};
    }
    const [items,total] = await Promise.all([
      prisma.equipment.findMany({where,select:{...publicSelect,images:false},orderBy:[{available:"desc"},{createdAt:"desc"}],skip:(Math.floor(page)-1)*12,take:12}),
      prisma.equipment.count({where})
    ]);
    return Response.json({items:items.map(i=>({...i,images:["/api/rentals/image?id="+encodeURIComponent(i.id)+"&index=0"]})),total,page:Math.floor(page)});
  } catch(e) { return errorResponse(e); }
}
export async function POST(request: Request) {
  try {
    const userId = await identity();
    if (Number(request.headers.get("content-length") || 0)>1100000) fail("Upload too large.",413);
    const reader = request.body?.getReader();
    if (!reader) fail("Missing body.");
    let size=0; const chunks: Uint8Array[]=[];
    while (true) { const r=await reader!.read(); if(r.done) break; size+=r.value.length; if(size>1100000) { await reader!.cancel(); fail("Upload too large.",413); } chunks.push(r.value); }
    const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (payload.action==="equipment") {
      const data=equipmentSchema.parse(payload.data);
      try { data.images = await normalizeEquipmentImages(data.images); }
      catch { fail("Choose valid JPEG equipment photos within the size limit."); }
      const {prices,...fields}=data;
      const item=await prisma.equipment.create({data:{...fields,ownerId:userId,prices:{create:prices}}});
      return Response.json({id:item.id},{status:201});
    }
    if (payload.action==="booking") {
      const b=bookingSchema.parse(payload.data);
      if(b.date<today()) fail("Choose a future date.");
      const result=await prisma.$transaction(async tx=>{
        const item=await lock(tx,b.equipmentId);
        const existing=await tx.rentalBooking.findUnique({where:{farmerId_requestKey:{farmerId:userId,requestKey:b.requestKey}}});
        if(existing) return existing;
        if(item.ownerId===userId) fail("You cannot book your own equipment.");
        if(item.archived || !item.available || b.start<item.workingStart || b.end>item.workingEnd) fail("Outside available working hours.",409);
        await checkSlot(tx,item.id,b.date,b.start,b.end);
        const price=item.prices.find(p=>p.unit===b.unit);
        if(!price) fail("Pricing method unavailable.");
        const booking=await tx.rentalBooking.create({data:{...b,farmerId:userId,estimatedPrice:estimate(b.unit,b.start,b.end,b.quantity,Number(price!.amount),item.additionalCharges)}});
        await tx.rentalNotification.create({data:{userId:item.ownerId,bookingId:booking.id,message:"New booking request for "+item.name}});
        return booking;
      });
      return Response.json({booking:result},{status:201});
    }
    fail("Unknown action.");
  } catch(e) { if(e instanceof SyntaxError) return Response.json({error:"Invalid JSON."},{status:400}); return errorResponse(e); }
}
export async function PATCH(request: Request) {
  try {
    const userId=await identity();
    const p=z.object({action:z.enum(["status","block","unblock","availability","read"]),id:z.string().min(1),status:z.enum(["CONFIRMED","REJECTED","CANCELLED","COMPLETED"]).optional(),reason:z.string().max(500).optional(),date:dateSchema.optional(),start:z.number().int().min(0).max(1440).optional(),end:z.number().int().min(0).max(1440).optional(),available:z.boolean().optional()}).parse(await request.json());
    if(p.action==="read") { await prisma.rentalNotification.updateMany({where:{id:p.id,userId},data:{read:true}}); return Response.json({ok:true}); }
    if(p.action==="status") {
      await prisma.$transaction(async tx=>{
        const b=await tx.rentalBooking.findUnique({where:{id:p.id}});
        if(!b) fail("Booking not found.",404);
        const item=await lock(tx,b!.equipmentId);
        const current=await tx.rentalBooking.findUniqueOrThrow({where:{id:p.id}});
        const owner=item.ownerId===userId, farmer=current.farmerId===userId;
        if(!owner && !(farmer && p.status==="CANCELLED")) fail("Forbidden.",403);
        if(!p.status || !(current.status==="PENDING" && ["CONFIRMED","REJECTED","CANCELLED"].includes(p.status) || current.status==="CONFIRMED" && ["CANCELLED","COMPLETED"].includes(p.status))) fail("Invalid status transition.",409);
        if(p.status==="CONFIRMED") {
          if(!item.available || current.date<today() || current.start<item.workingStart || current.end>item.workingEnd) fail("Equipment unavailable.",409);
          await checkSlot(tx,item.id,current.date,current.start,current.end);
        }
        await tx.rentalBooking.update({where:{id:p.id},data:{status:p.status as RentalStatus,rejectionReason:p.reason}});
        await tx.rentalNotification.create({data:{userId:owner?current.farmerId:item.ownerId,bookingId:current.id,message:"Booking "+p.status!.toLowerCase()+" for "+item.name}});
      });
    } else {
      await prisma.$transaction(async tx=>{
        const item=await lock(tx,p.id);
        if(item.ownerId!==userId) fail("Forbidden.",403);
        if(p.action==="availability") {
          if(p.available===undefined) fail("Availability required.");
          await tx.equipment.update({where:{id:item.id},data:{available:p.available}});
        } else if(p.action==="unblock") {
          if(!p.date || p.start===undefined || p.end===undefined) fail("Exact slot required.");
          await tx.equipmentBlock.deleteMany({where:{equipmentId:item.id,date:p.date,start:p.start,end:p.end}});
        } else {
          if(!p.date || p.start===undefined || p.end===undefined || p.end<=p.start) fail("Valid slot required.");
          await checkSlot(tx,item.id,p.date!,p.start!,p.end!);
          await tx.equipmentBlock.create({data:{equipmentId:item.id,date:p.date!,start:p.start!,end:p.end!}});
        }
      });
    }
    return Response.json({ok:true});
  } catch(e) { return errorResponse(e); }
}

export async function DELETE(request: Request) {
  try {
    const userId=await identity();
    const id=new URL(request.url).searchParams.get("id");
    if(!id) fail("Equipment ID required.");
    await prisma.$transaction(async tx=>{
      const item=await lock(tx,id!);
      if(item.ownerId!==userId) fail("Forbidden.",403);
      const active=await tx.rentalBooking.findFirst({where:{equipmentId:id!,status:{in:["PENDING","CONFIRMED"]}}});
      if(active) fail("Resolve pending and confirmed bookings before removing this equipment.",409);
      await tx.equipment.update({where:{id:id!},data:{archived:true,available:false}});
    });
    return Response.json({ok:true});
  } catch(e) { return errorResponse(e); }
}
