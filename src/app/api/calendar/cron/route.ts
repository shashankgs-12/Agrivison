import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { refreshTaskAlerts } from "@/lib/calendar/server";

export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  const provided=request.headers.get("authorization") || "";
  const expected=secret ? `Bearer ${secret}` : "";
  if(!secret || Buffer.byteLength(provided)!==Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(provided),Buffer.from(expected)))
    return Response.json({error:"Unauthorized."},{status:401});
  try {
    let cursor:string|undefined;
    let processed=0;
    while(true) {
      const users=await prisma.user.findMany({where:{isActive:true,farmTasks:{some:{}}},select:{id:true},orderBy:{id:"asc"},take:100,...(cursor?{cursor:{id:cursor},skip:1}:{})});
      if(!users.length) break;
      for(const user of users) await refreshTaskAlerts(user.id);
      processed+=users.length;
      cursor=users.at(-1)!.id;
    }
    return Response.json({processed});
  } catch {
    return Response.json({error:"Reminder processing failed."},{status:500});
  }
}
