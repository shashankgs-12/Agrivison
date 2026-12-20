import { prisma } from "@/lib/prisma";
import { addDays, countBefore, dateInZone, dayDiff, isOccurrence, occurrenceDate, occurrenceDates, validDate, zonedInstant } from "./schedule";
import { CalendarError } from "./server";

// List and board show one actionable occurrence per series. Completed and
// in-progress filters show their recorded occurrences individually.
export async function listTasks(userId:string, params:URLSearchParams) {
  const filter=params.get("filter")||"All";
  const allowed=["All","Today","Upcoming","In progress","Completed","Overdue"];
  const from=params.get("from")||"", to=params.get("to")||"";
  const page=Number(params.get("page")||1);
  const farm=params.get("farm")||"", crop=params.get("crop")||"", category=params.get("category")||"", priority=params.get("priority")||"", q=(params.get("q")||"").trim().slice(0,160);
  if(!allowed.includes(filter) || (from&&!validDate(from)) || (to&&!validDate(to)) || (from&&to&&from>to) ||
    !Number.isInteger(page) || page<1 || page>10000 || (farm && !/^\d+$/.test(farm)))
    throw new CalendarError("Invalid task filters.");
  const tasks=await prisma.farmTask.findMany({where:{userId,
    ...(farm?{farmId:Number(farm)}:{}),...(crop?{cropId:crop}:{}),...(category?{category}:{}),...(priority?{priority}:{}),
    ...(q?{OR:[{title:{contains:q,mode:"insensitive"}},{description:{contains:q,mode:"insensitive"}},{farm:{name:{contains:q,mode:"insensitive"}}},{crop:{name:{contains:q,mode:"insensitive"}}}]}:{})
  },include:{farm:{select:{id:true,name:true}},crop:{select:{id:true,name:true}},occurrences:true},orderBy:[{startDate:"asc"},{id:"asc"}]});
  const results:(Omit<(typeof tasks)[number],"occurrences"> & {date:string;occurrenceDue:string;status:string})[]=[];
  const now=new Date();
  for(const task of tasks) {
    const today=dateInZone(now,task.timeZone), offset=dayDiff(task.startDate,task.dueDate);
    const statuses=new Map(task.occurrences.filter(o=>isOccurrence(task,o.date)).map(o=>[o.date,o.status]));
    const {occurrences:unused,...base}=task; void unused;
    const emit=(d:string)=>{
      const due=addDays(d,offset);
      if((from&&due<from)||(to&&d>to)) return;
      results.push({...base,date:d,occurrenceDue:due,status:statuses.get(d)||"TODO"});
    };
    if(filter==="Completed" || filter==="In progress") {
      for(const [d,s] of statuses) if(s===(filter==="Completed"?"COMPLETED":"IN_PROGRESS")) emit(d);
      continue;
    }
    if(filter==="Today") {
      for(const d of occurrenceDates(task,today,today)) if(statuses.get(d)!=="COMPLETED") emit(d);
      continue;
    }
    const rangeStart=from?addDays(from,-offset):task.startDate;
    const lower=filter==="Upcoming" && today>rangeStart?today:rangeStart;
    const first=countBefore(task,lower);
    let found=false, lastCompleted:string|null=null;
    for(let i=first;i<100000;i++) {
      const d=occurrenceDate(task,i);
      if(!d || (to&&d>to)) break;
      const due=addDays(d,offset);
      const dueAt=zonedInstant(due,task.endTime,task.timeZone);
      if(filter==="Overdue" && (dueAt===null || dueAt>now.getTime())) break;
      if(statuses.get(d)==="COMPLETED") {lastCompleted=d;continue;}
      emit(d);found=true;break;
    }
    if(!found && filter==="All" && lastCompleted) emit(lastCompleted);
    if(params.get("board")==="1" && filter==="All") {
      const completed=[...statuses].filter(([,s])=>s==="COMPLETED").map(([d])=>d).sort().at(-1);
      if(completed && (found || !lastCompleted)) emit(completed);
      const progress=[...statuses].find(([,s])=>s==="IN_PROGRESS")?.[0];
      if(progress && !results.some(r=>r.id===task.id && r.date===progress)) emit(progress);
    }
  }
  results.sort((a,b)=>a.date.localeCompare(b.date)||a.startTime.localeCompare(b.startTime)||a.id.localeCompare(b.id));
  return {events:results.slice((page-1)*30,page*30),total:results.length,page};
}
