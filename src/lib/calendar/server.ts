import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { defaultNotificationPreferences, notificationPreferencesSchema } from "@/lib/notifications/preferences";
import { categories, validDate, validZone, dayDiff, dateInZone, addDays, occurrenceDates, zonedInstant } from "./schedule";

export class CalendarError extends Error {
  constructor(message:string, public status=400){super(message);}
}
export async function calendarUser(write=false) {
  const id=(await auth())?.user?.id;
  if(!id || (write && isDemoUserId(id))) throw new CalendarError("Sign in to manage your tasks.",401);
  if(!isDemoUserId(id) && !await prisma.user.findFirst({where:{id,isActive:true},select:{id:true}}))
    throw new CalendarError("Account unavailable.",401);
  return id;
}
const date=z.string().refine(validDate,"Enter a valid date.");
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const taskSchema=z.object({
  title:z.string().trim().min(1).max(160), description:z.string().max(4000).default(""),
  notes:z.string().max(4000).default(""), farmId:z.number().int().positive().nullable(),
  cropId:z.string().max(100).nullable(), category:z.string().refine(v=>categories.some(c=>c[0]===v)),
  startDate:date,dueDate:date,startTime:time,endTime:time,
  timeZone:z.string().max(100).refine(validZone),priority:z.enum(["LOW","MEDIUM","HIGH"]),
  color:z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
  recurrence:z.enum(["NONE","DAILY","WEEKLY","MONTHLY"]),repeatInterval:z.number().int().min(1).max(365),
  repeatUntil:date.nullable(),reminderMinutes:z.number().int().min(0).max(10080).nullable(),
}).superRefine((v,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:"custom",message});
  const days=dayDiff(v.startDate,v.dueDate);
  if(days<0 || days>31 || (days===0 && v.endTime<=v.startTime)) fail("Due time must follow the start, within 31 days.");
  if(v.repeatUntil && (v.recurrence==="NONE" || v.repeatUntil<v.startDate)) fail("Check the recurrence end date.");
  if(!zonedInstant(v.startDate,v.startTime,v.timeZone) || !zonedInstant(v.dueDate,v.endTime,v.timeZone)) fail("This time does not exist in the selected time zone.");
  if(v.cropId && !v.farmId) fail("Select a farm for this crop.");
});
export async function checkLinks(userId:string, farmId:number|null,cropId:string|null) {
  if(farmId && !await prisma.farm.findFirst({where:{id:farmId,ownerId:userId},select:{id:true}}))
    throw new CalendarError("Farm not found.",404);
  if(cropId && !await prisma.crop.findFirst({where:{id:cropId,farmId: farmId!,farm:{ownerId:userId}},select:{id:true}}))
    throw new CalendarError("Crop does not belong to the selected farm.",404);
}
export function calendarError(e:unknown) {
  if(e instanceof CalendarError) return Response.json({error:e.message},{status:e.status});
  if(e instanceof z.ZodError) return Response.json({error:e.issues[0]?.message || "Invalid task."},{status:400});
  if(e instanceof SyntaxError) return Response.json({error:"Invalid JSON."},{status:400});
  console.error("Calendar operation failed",e instanceof Error?e.name:"Unknown error");
  return Response.json({error:"Calendar unavailable. Please retry."},{status:500});
}
// Alerts are durable and idempotent. Called by the authenticated polling endpoint and the optional cron.
export async function refreshTaskAlerts(userId:string, now=new Date()) {
  const user=await prisma.user.findUnique({where:{id:userId},select:{notificationPreferences:true}});
  const preferences=notificationPreferencesSchema.safeParse(user?.notificationPreferences);
  if(!(preferences.success?preferences.data:defaultNotificationPreferences).taskReminders) return;
  const utc=now.toISOString().slice(0,10);
  const tasks=await prisma.farmTask.findMany({where:{userId,startDate:{lte:addDays(utc,8)},OR:[
    {recurrence:"NONE",dueDate:{gte:addDays(utc,-9)}},
    {recurrence:{not:"NONE"},OR:[{repeatUntil:null},{repeatUntil:{gte:addDays(utc,-40)}}]}
  ]},select:{id:true,startDate:true,dueDate:true,startTime:true,endTime:true,timeZone:true,recurrence:true,
    repeatInterval:true,repeatUntil:true,reminderMinutes:true,occurrences:{select:{date:true,status:true}}}});
  const rows:{taskId:string;date:string;kind:string}[]=[];
  for(const task of tasks) {
    const today=dateInZone(now,task.timeZone);
    const statuses=new Map(task.occurrences.map(o=>[o.date,o.status]));
    const offset=dayDiff(task.startDate,task.dueDate);
    for(const date of occurrenceDates(task,addDays(today,-7),addDays(today,7))) {
      if(statuses.get(date)==="COMPLETED") continue;
      const start=zonedInstant(date,task.startTime,task.timeZone);
      const due=zonedInstant(addDays(date,offset),task.endTime,task.timeZone);
      if(start===null || due===null) continue;
      if(task.reminderMinutes!==null && start-task.reminderMinutes*60000<=now.getTime() && now.getTime()<due)
        rows.push({taskId:task.id,date,kind:"REMINDER"});
      if(due<=now.getTime() && due>now.getTime()-7*86400000) rows.push({taskId:task.id,date,kind:"OVERDUE"});
    }
  }
  if(rows.length) await prisma.taskAlert.createMany({data:rows,skipDuplicates:true});
}
