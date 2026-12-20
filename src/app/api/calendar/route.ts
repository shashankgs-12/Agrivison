import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { calendarUser, calendarError, CalendarError, taskSchema, checkLinks } from "@/lib/calendar/server";
import { validDate, validZone, dateInZone, addDays, dayDiff, countBefore, occurrenceDates, isOccurrence, zonedInstant } from "@/lib/calendar/schedule";
import { listTasks } from "@/lib/calendar/task-list";

const links={farm:{select:{id:true,name:true}},crop:{select:{id:true,name:true}}} as const;
const date=z.string().refine(validDate);
export async function GET(request:Request) {
  try {
    const userId=await calendarUser();
    const p=new URL(request.url).searchParams;
    if(p.get("mode")==="tasks") {
      if(isDemoUserId(userId)) return Response.json({events:[],total:0,page:1});
      return Response.json(await listTasks(userId,p));
    }
    const from=p.get("from")||"", to=p.get("to")||"", zone=p.get("zone")||"Asia/Kolkata";
    if(!validDate(from)||!validDate(to)||dayDiff(from,to)<0||dayDiff(from,to)>62||!validZone(zone))
      throw new CalendarError("Choose a valid date range of up to 63 days.");
    if(isDemoUserId(userId)) return Response.json({events:[],stats:{upcoming:0,completed:0,overdue:0,total:0},progress:0});
    const [tasks,visible]=await Promise.all([
      prisma.farmTask.findMany({where:{userId},select:{startDate:true,dueDate:true,startTime:true,endTime:true,timeZone:true,
        recurrence:true,repeatInterval:true,repeatUntil:true,occurrences:{select:{date:true,status:true}}}}),
      prisma.farmTask.findMany({where:{userId,startDate:{lte:to},OR:[
        {recurrence:"NONE",dueDate:{gte:from}},
        {recurrence:{not:"NONE"},OR:[{repeatUntil:null},{repeatUntil:{gte:addDays(from,-31)}}]}
      ]},include:{...links,occurrences:true},orderBy:{startDate:"asc"}})
    ]);
    const now=new Date();
    const stats={upcoming:0,completed:0,overdue:0,total:tasks.length};
    const events=[];
    for(const task of tasks) {
      const today=dateInZone(now,task.timeZone);
      const statuses=new Map(task.occurrences.filter(o=>isOccurrence(task,o.date)).map(o=>[o.date,o.status]));
      const offset=dayDiff(task.startDate,task.dueDate);
      const dueCutoff=addDays(today,-offset);
      let overdue=countBefore(task,dueCutoff);
      const todayDue=zonedInstant(today,task.endTime,task.timeZone);
      if(todayDue!==null && todayDue<=now.getTime() && isOccurrence(task,dueCutoff)) overdue++;
      const todayStart=zonedInstant(today,task.startTime,task.timeZone);
      let upcoming=countBefore(task,addDays(today,31))-countBefore(task,addDays(today,1));
      if(todayStart!==null && todayStart>now.getTime() && isOccurrence(task,today)) upcoming++;
      for(const [d,status] of statuses) {
        if(status!=="COMPLETED") continue;
        stats.completed++;
        const due=addDays(d,offset);
        const dueInstant=zonedInstant(due,task.endTime,task.timeZone);
        if(dueInstant!==null && dueInstant<=now.getTime()) overdue--;
        if((d>today && d<=addDays(today,30)) || (d===today && todayStart!==null && todayStart>now.getTime())) upcoming--;
      }
      stats.overdue+=Math.max(0,overdue);
      stats.upcoming+=Math.max(0,upcoming);
    }
    for(const task of visible) {
      const statuses=new Map(task.occurrences.map(o=>[o.date,o.status]));
      const offset=dayDiff(task.startDate,task.dueDate);
      const {occurrences: _occurrences,...base}=task; void _occurrences;
      for(const d of occurrenceDates(task,from,to)) {
        if(events.length>=3000) throw new CalendarError("Too many activities. Choose a shorter date range.");
        events.push({...base,date:d,occurrenceDue: addDays(d,offset),status:statuses.get(d)||"TODO"});
      }
    }
    const pending=stats.upcoming+stats.overdue;
    return Response.json({events,stats,progress:stats.completed+pending ? Math.round(100*stats.completed/(stats.completed+pending)):0});
  } catch(e){return calendarError(e);}
}
export async function POST(request:Request) {
  try {
    const userId=await calendarUser(true);
    const body=z.object({id:z.string().uuid(),task:taskSchema}).parse(await request.json());
    await checkLinks(userId,body.task.farmId,body.task.cropId);
    const existing=await prisma.farmTask.findUnique({where:{id:body.id}});
    if(existing) {
      if(existing.userId!==userId) throw new CalendarError("Task not found.",404);
      return Response.json({id:existing.id});
    }
    try {
      const task=await prisma.farmTask.create({data:{id:body.id,userId,...body.task}});
      return Response.json({id:task.id},{status:201});
    } catch(e) {
      if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==="P2002") {
        const saved=await prisma.farmTask.findFirst({where:{id:body.id,userId},select:{id:true}});
        if(saved) return Response.json(saved);
      }
      throw e;
    }
  } catch(e){return calendarError(e);}
}
export async function PATCH(request:Request) {
  try {
    const userId=await calendarUser(true);
    const body=z.discriminatedUnion("action",[
      z.object({action:z.literal("edit"),id:z.string(),task:taskSchema}),
      z.object({action:z.literal("status"),id:z.string(),date,status:z.enum(["TODO","IN_PROGRESS","COMPLETED"])}),
    ]).parse(await request.json());
    const task=await prisma.farmTask.findFirst({where:{id:body.id,userId}});
    if(!task) throw new CalendarError("Task not found.",404);
    if(body.action==="status") {
      if(!isOccurrence(task,body.date)) throw new CalendarError("Occurrence not found.",404);
      await prisma.$transaction(async tx=>{
        await tx.taskOccurrence.upsert({where:{taskId_date:{taskId:task.id,date:body.date}},create:{taskId:task.id,date:body.date,status:body.status},update:{status:body.status}});
        if(body.status==="COMPLETED") await tx.taskAlert.updateMany({where:{taskId:task.id,date:body.date,readAt:null},data:{readAt:new Date()}});
      });
    } else {
      await checkLinks(userId,body.task.farmId,body.task.cropId);
      await prisma.$transaction(async tx=>{
        await tx.farmTask.update({where:{id:task.id},data:body.task});
        const occurrences=await tx.taskOccurrence.findMany({where:{taskId:task.id}});
        const obsolete=occurrences.filter(o=>!isOccurrence(body.task,o.date)).map(o=>o.date);
        if(obsolete.length) await tx.taskOccurrence.deleteMany({where:{taskId:task.id,date:{in:obsolete}}});
        const scheduleChanged=(["startDate","dueDate","startTime","endTime","timeZone","recurrence","repeatInterval","repeatUntil","reminderMinutes"] as const)
          .some(key=>task[key]!==body.task[key]);
        if(scheduleChanged) await tx.taskAlert.deleteMany({where:{taskId:task.id}});
      });
    }
    return Response.json({ok:true});
  } catch(e){return calendarError(e);}
}
export async function DELETE(request:Request) {
  try {
    const userId=await calendarUser(true);
    const id=new URL(request.url).searchParams.get("id");
    if(!id || !(await prisma.farmTask.deleteMany({where:{id,userId}})).count) throw new CalendarError("Task not found.",404);
    return Response.json({ok:true});
  } catch(e){return calendarError(e);}
}
