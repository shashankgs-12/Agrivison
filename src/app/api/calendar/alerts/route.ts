import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { calendarUser, calendarError, CalendarError, refreshTaskAlerts } from "@/lib/calendar/server";
import { z } from "zod";

export async function GET() {
  try {
    const userId=await calendarUser();
    if(isDemoUserId(userId)) return Response.json({alerts:[]});
    await refreshTaskAlerts(userId);
    const alerts=await prisma.taskAlert.findMany({where:{task:{userId}},include:{task:{select:{title:true}}},orderBy:{createdAt:"desc"},take:100});
    return Response.json({alerts});
  } catch(e){return calendarError(e);}
}
export async function PATCH(request:Request) {
  try {
    const userId=await calendarUser(true);
    const {id}=z.object({id:z.string().min(1).max(100)}).parse(await request.json());
    const result=await prisma.taskAlert.updateMany({where:{id,task:{userId}},data:{readAt:new Date()}});
    if(!result.count) throw new CalendarError("Alert not found.",404);
    return Response.json({ok:true});
  } catch(e){return calendarError(e);}
}
