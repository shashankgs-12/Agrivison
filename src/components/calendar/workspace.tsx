"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, CheckCircle2, AlertTriangle, Tractor, List, Columns3, Clock, Droplets, Search, CloudSun, Check, Pencil, Trash2, RotateCcw } from "lucide-react";
import { categories, addDays, addMonths, dateInZone, dayDiff, taskColor, type Status } from "@/lib/calendar/schedule";
import { useFarms } from "@/hooks/use-farms";
import { useCrops } from "@/hooks/use-crops";
import { useWeather } from "@/hooks/use-weather";
import { useAuthStore } from "@/stores/auth-store";
import { WeatherIcon } from "@/components/weather/weather-icon";
import { Modal, TaskEditor } from "./task-editor";
import { CategoryIcon, calendarApi, displayDate, fieldClass, primaryClass, secondaryClass, surface, type TaskEvent, type TaskInput } from "./shared";

type Payload={events:TaskEvent[];stats:{upcoming:number;completed:number;overdue:number;total:number};progress:number};
type View="Month"|"Week"|"Day"|"List"|"Board";
type Filter="All"|"Today"|"Upcoming"|"In progress"|"Completed"|"Overdue";
const statuses:Status[]=["TODO","IN_PROGRESS","COMPLETED"];
const statusName=(s:Status)=>s==="TODO"?"To do":s==="IN_PROGRESS"?"In progress":"Completed";
const categoryName=(c:string)=>categories.find(x=>x[0]===c)?.[1]||c;
const weekStart=(s:string)=>addDays(s,-new Date(s+"T12:00:00Z").getUTCDay());
const monthStart=(s:string)=>s.slice(0,7)+"-01";
const subscribeZone=()=>()=>{};
const browserZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata";
const serverZone=()=>"Asia/Kolkata";
const range=(anchor:string,view:View):[string,string]=>{
  if(view==="Month") {const first=weekStart(monthStart(anchor));return [first,addDays(first,41)];}
  if(view==="Week") {const first=weekStart(anchor);return [first,addDays(first,6)];}
  if(view==="Day") return [anchor,anchor];
  return [addDays(anchor,-14),addDays(anchor,45)];
};
function initialTask(date:string,zone:string):TaskInput {
  return {title:"",description:"",notes:"",farmId:null,cropId:null,category:"GENERAL",startDate:date,dueDate:date,
    startTime:"09:00",endTime:"10:00",timeZone:zone,priority:"MEDIUM",color:null,recurrence:"NONE",repeatInterval:1,repeatUntil:null,reminderMinutes:null};
}
function taskInput(e:TaskEvent):TaskInput {
  const {title,description,notes,farmId,cropId,category,startDate,dueDate,startTime,endTime,timeZone,priority,color,recurrence,repeatInterval,repeatUntil,reminderMinutes}=e;
  return {title,description,notes,farmId,cropId,category,startDate,dueDate,startTime,endTime,timeZone,priority,color,recurrence,repeatInterval,repeatUntil,reminderMinutes};
}
export function CalendarWorkspace() {
  const userId=useAuthStore(s=>s.user?.uid);
  const zone=useSyncExternalStore(subscribeZone,browserZone,serverZone);
  const [anchor,setAnchor]=useState(()=>dateInZone(new Date(),"Asia/Kolkata"));
  const [selectedDate,setSelectedDate]=useState(anchor);
  const [view,setView]=useState<View>("Month");
  const [editing,setEditing]=useState<{task:TaskInput;id?:string}|null>(null);
  const [detail,setDetail]=useState<TaskEvent|null>(null);
  const [filter,setFilter]=useState<Filter>("All");
  const [page,setPage]=useState(1),[search,setSearch]=useState("");
  const [filters,setFilters]=useState({q:"",farm:"",crop:"",category:"",priority:"",from:"",to:""});
  const [toast,setToast]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [panelOpen,setPanelOpen]=useState(true);
  const lock=useRef(false);
  const createId=useRef("");
  const client=useQueryClient();
  const {farms,error:farmError}=useFarms();
  const {allCrops:crops,error:cropError}=useCrops();
  const {weather,loading:weatherLoading,error:weatherError}=useWeather();
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),3500);return()=>clearTimeout(t);},[toast]);
  useEffect(()=>{const t=setTimeout(()=>setSearch(filters.q),250);return()=>clearTimeout(t);},[filters.q]);
  const today=dateInZone(new Date(),zone);
  const [from,to]=range(anchor,view);
  const query=useQuery({queryKey:["farm-calendar",userId,from,to,zone],enabled:Boolean(userId),staleTime:15000,
    queryFn:({signal})=>calendarApi<Payload>("?"+new URLSearchParams({from,to,zone}),"GET",undefined,signal)});
  const taskMode=view==="List"||view==="Board";
  const listQuery=useQuery({queryKey:["farm-calendar",userId,"tasks",view,filter,filters.farm,filters.crop,filters.category,filters.priority,filters.from,filters.to,search,page],enabled:Boolean(userId&&taskMode),staleTime:15000,
    queryFn:({signal})=>{
      const params=new URLSearchParams({mode:"tasks",filter,page:String(page),q:search,board:view==="Board"?"1":"0"});
      for(const [key,value] of Object.entries(filters)) if(key!=="q"&&value) params.set(key,value);
      return calendarApi<{events:TaskEvent[];total:number;page:number}>("?"+params,"GET",undefined,signal);
    }});
  const updateFilters=(next:typeof filters)=>{setFilters(next);setPage(1);};
  const events=query.data?.events||[];
  const dates=useMemo(()=>Array.from({length:dayDiff(from,to)+1},(_,i)=>addDays(from,i)),[from,to]);
  const matches=events;
  const forDate=(d:string)=>matches.filter(e=>e.date<=d&&e.occurrenceDue>=d);
  const refresh=()=>{void client.invalidateQueries({queryKey:["farm-calendar",userId]});void client.invalidateQueries({queryKey:["task-alerts",userId]});};
  const act=async(fn:()=>Promise<void>,message:string)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try {await fn();refresh();setToast(message);}
    catch(e){setError(e instanceof Error?e.message:"Could not update task.");}
    finally {lock.current=false;setBusy(false);}
  };
  const add=(d=selectedDate)=>{createId.current="";setDetail(null);setEditing({task:initialTask(d,zone)});};
  const closeEditor=()=>{setEditing(null);createId.current="";};
  const save=async(task:TaskInput)=>{
    if(editing?.id) await calendarApi("","PATCH",{action:"edit",id:editing.id,task});
    else {
      // Keep the same id on retry if the response was lost.
      if(!createId.current) createId.current=crypto.randomUUID();
      await calendarApi("","POST",{id:createId.current,task});
    }
    createId.current="";setAnchor(task.startDate);setSelectedDate(task.startDate);
    setEditing(null);refresh();setToast("Task saved.");
  };
  const changeView=(v:View)=>{setView(v);};
  const move=(n:number)=>{
    const next=view==="Month"?addMonths(anchor,n):addDays(anchor,n*(view==="Week"?7:view==="List"||view==="Board"?60:1));
    setAnchor(next);setSelectedDate(next);
  };
  const goToday=()=>{setAnchor(today);setSelectedDate(today);};
  const setStatus=(e:TaskEvent,status:Status)=>void act(async()=>{
    await calendarApi("","PATCH",{action:"status",id:e.id,date:e.date,status});setDetail(null);
  },status==="COMPLETED"?"Task completed.":"Task status updated.");
  const remove=(e:TaskEvent)=>{
    if(!window.confirm("Delete this task and all its recurring occurrences?"))return;
    void act(async()=>{await calendarApi("?id="+encodeURIComponent(e.id),"DELETE");setDetail(null);},"Task deleted.");
  };
  const statCards=[
    ["Upcoming Tasks",query.data?.stats.upcoming,CalendarDays,"text-sky-300","Upcoming"],
    ["Completed Tasks",query.data?.stats.completed,CheckCircle2,"text-emerald-700","Completed"],
    ["Overdue Tasks",query.data?.stats.overdue,AlertTriangle,"text-amber-800","Overdue"],
    ["Total Farm Activities",query.data?.stats.total,Tractor,"text-emerald-700","All"],
  ] as const;
  const showFilter=(f:Filter)=>{setFilter(f);setPage(1);setView("List");setAnchor(today);};
  const eventChip=(e:TaskEvent,compact=false)=><button key={e.id+e.date} type="button" onClick={ev=>{ev.stopPropagation();setSelectedDate(e.date);setPanelOpen(true);setDetail(e);}}
    className={"flex w-full min-w-0 items-center gap-1.5 rounded-lg text-left transition hover:brightness-125 "+(compact?"px-1.5 py-1 text-[11px]":"px-3 py-2 text-sm")}
    style={{backgroundColor:taskColor(e.category,e.color)+"26",color:"#203328",borderLeft:"3px solid "+taskColor(e.category,e.color)}}>
    <span style={{color:taskColor(e.category,e.color)}}><CategoryIcon category={e.category} size={compact?12:18}/></span>
    <span className="min-w-0 flex-1 truncate">{e.title}</span>{!compact&&<span className="text-xs text-slate-900">{e.startTime}</span>}
  </button>;
  const sideEvents=forDate(selectedDate);
  return <div className="mx-auto max-w-[1600px] space-y-5 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><span className="rounded-2xl bg-emerald-50 p-3 text-emerald-700"><CalendarDays size={26}/></span>
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Farm Activity Calendar</h1><p className="text-sm text-slate-600">Plan and manage your farm activities</p></div></div>
      <button className={primaryClass} onClick={()=>add()}><Plus size={18}/> Add Task</button>
    </header>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {statCards.map(([name,value,Icon,color,f])=><button key={name} onClick={()=>showFilter(f)} className={surface+" flex items-center gap-3 p-3 text-left transition hover:border-emerald-600 sm:p-4"}>
        <span className={"rounded-xl bg-emerald-50 p-2.5 "+color}><Icon size={23}/></span>
        <span className="min-w-0 flex-1"><strong className="block text-2xl leading-tight">{value??"–"}</strong><span className="text-xs text-slate-900">{name}</span></span><ChevronRight size={16} className="hidden text-slate-500 sm:block"/>
      </button>)}
    </div>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_17rem] 2xl:grid-cols-[minmax(0,1fr)_19rem]">
      <section className={surface+" p-3 sm:p-4"}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            {!taskMode&&<><button aria-label="Previous period" className={secondaryClass} onClick={()=>move(-1)}><ChevronLeft size={17}/></button>
            <button aria-label="Next period" className={secondaryClass} onClick={()=>move(1)}><ChevronRight size={17}/></button>
            </>}
            <h2 className="px-1 text-base font-bold sm:text-lg">{taskMode?"Task management":view==="Day"?displayDate(anchor):displayDate(anchor,{month:"long",year:"numeric"})}</h2>
            {!taskMode&&<button className={secondaryClass} onClick={goToday}>Today</button>}
          </div>
          <div className="flex flex-wrap gap-1" aria-label="Calendar view">
            {(["Month","Week","Day","List","Board"] as View[]).map(v=><button key={v} aria-pressed={view===v} className={(view===v?primaryClass:secondaryClass)+" px-2 sm:px-3"} onClick={()=>changeView(v)}>{v==="List"?<List size={15}/>:v==="Board"?<Columns3 size={15}/>:null}{v}</button>)}
          </div>
        </div>
        {(query.error||error)&&<p role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error||query.error?.message} <button className="underline" onClick={()=>{setError("");void query.refetch();}}>Retry</button></p>}
        {query.isPending?<div role="status" className="grid grid-cols-7 gap-1">{Array.from({length:35},(_,i)=><div key={i} className="h-16 animate-pulse rounded-lg bg-emerald-900/30 motion-reduce:animate-none sm:h-24"/>)}</div>:
        view==="Month"?<>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-600">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><span key={d} className="py-2">{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {dates.map(d=>{const entries=forDate(d);return <div key={d} onClick={()=>{setSelectedDate(d);setPanelOpen(true);}} className={"min-h-12 min-w-0 cursor-pointer rounded-lg border p-1 transition-[border-color,background-color,box-shadow] duration-150 ease-out motion-reduce:transition-none sm:min-h-24 "+(d===selectedDate?"border-emerald-500 bg-emerald-50 shadow-sm shadow-emerald-900/5":"border-slate-200 bg-slate-50 hover:border-emerald-300 hover:bg-emerald-50/60")}>
              <button type="button" aria-label={displayDate(d)+", "+entries.length+" activities"} aria-pressed={d===selectedDate}
                onClick={()=>{setSelectedDate(d);setPanelOpen(true);}} className={"flex min-h-8 w-full items-center rounded-md px-1 text-left text-xs font-semibold sm:text-sm "+(d===today?"text-emerald-700":d.slice(0,7)!==anchor.slice(0,7)?"text-slate-500":"text-slate-900")}>{Number(d.slice(-2))}{d===today&&<span className="ml-1 h-1.5 w-1.5 rounded-full bg-emerald-500"/>}</button>
              <div className="hidden space-y-1 sm:block">{entries.slice(0,2).map(e=>eventChip(e,true))}{entries.length>2&&<button className="text-xs text-emerald-700" onClick={()=>{setSelectedDate(d);setPanelOpen(true);}}>+{entries.length-2} more</button>}</div>
              <div className="pointer-events-none flex flex-wrap gap-0.5 sm:hidden">{entries.slice(0,5).map(e=><span key={e.id+e.date} className="h-1.5 w-1.5 rounded-full" style={{backgroundColor:taskColor(e.category,e.color)}}/>)}</div>
            </div>;})}
          </div>
        </>:view==="Week"||view==="Day"?<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {dates.map(d=><div key={d} onClick={()=>{setSelectedDate(d);setPanelOpen(true);}} className="min-w-0 cursor-pointer space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 transition-[border-color,background-color,box-shadow] duration-150 ease-out hover:border-emerald-300 hover:bg-emerald-50/60 motion-reduce:transition-none">
            <button className="font-semibold text-emerald-800" onClick={()=>{setSelectedDate(d);setPanelOpen(true);}}>{displayDate(d,{weekday:"short",day:"numeric",month:"short"})}</button>
            {forDate(d).map(e=>eventChip(e))}<button className="text-xs text-emerald-700" onClick={()=>add(d)}>+ Add task</button>
          </div>)}</div>:
        <>
          <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex items-center gap-2"><Search size={16}/><input aria-label="Search tasks" placeholder="Search tasks" className={fieldClass} value={filters.q} onChange={e=>updateFilters({...filters,q:e.target.value})}/></label>
            <select aria-label="Task status filter" className={fieldClass} value={filter} onChange={e=>{setFilter(e.target.value as Filter);setPage(1);}}>{(["All","Today","Upcoming","In progress","Completed","Overdue"] as Filter[]).map(f=><option key={f}>{f}</option>)}</select>
            <select aria-label="Filter farm" className={fieldClass} value={filters.farm} onChange={e=>updateFilters({...filters,farm:e.target.value,crop:""})}><option value="">All farms</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
            <select aria-label="Filter crop" className={fieldClass} value={filters.crop} onChange={e=>updateFilters({...filters,crop:e.target.value})}><option value="">All crops</option>{crops.filter(c=>!filters.farm||c.farmId===filters.farm).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select aria-label="Filter category" className={fieldClass} value={filters.category} onChange={e=>updateFilters({...filters,category:e.target.value})}><option value="">All categories</option>{categories.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select>
            <select aria-label="Filter priority" className={fieldClass} value={filters.priority} onChange={e=>updateFilters({...filters,priority:e.target.value})}><option value="">All priorities</option>{["LOW","MEDIUM","HIGH"].map(p=><option key={p}>{p}</option>)}</select>
            {(["from","to"] as const).map(k=><label key={k} className="text-xs text-slate-600">{k==="from"?"From date":"To date"}<input type="date" className={fieldClass} value={filters[k]} onChange={e=>updateFilters({...filters,[k]:e.target.value})}/></label>)}
          </div>
          <p className="mb-3 text-xs text-slate-600">Recurring schedules show their next actionable occurrence. Completed and in-progress filters show recorded occurrences.</p>
          {listQuery.isPending?<p role="status">Loading tasks…</p>:listQuery.error?<p role="alert" className="text-rose-700">{listQuery.error.message} <button className="underline" onClick={()=>void listQuery.refetch()}>Retry</button></p>:
            view==="Board"?<div className="grid gap-3 lg:grid-cols-3">{statuses.map(s=><div key={s} className="space-y-2 rounded-xl border border-slate-200 p-3"><h3 className="font-semibold">{statusName(s)}</h3>{listQuery.data?.events.filter(e=>e.status===s).map(e=>eventChip(e))}</div>)}</div>:
            <div className="space-y-2">{listQuery.data?.events.map(e=>eventChip(e))}</div>}
          {!listQuery.isPending&&!listQuery.error&&!listQuery.data?.events.length&&<p className="py-6 text-center text-sm text-slate-600">No tasks match these filters.</p>}
          <div className="mt-3 flex items-center gap-3"><button className={secondaryClass} disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span className="text-xs">Page {page}</span>
            <button className={secondaryClass} disabled={page*30>=(listQuery.data?.total||0)} onClick={()=>setPage(p=>p+1)}>Next</button></div>
        </>}
      </section>
      <aside className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <section className={surface+" space-y-3 p-4"}>
          <button className="flex w-full items-center justify-between font-bold" aria-expanded={panelOpen} onClick={()=>setPanelOpen(!panelOpen)}>Selected activities <ChevronRight size={16} className={panelOpen?"rotate-90":""}/></button>
          <p className="text-sm text-emerald-700">{displayDate(selectedDate)}</p>
          {panelOpen&&<>{sideEvents.length?sideEvents.map(e=><div key={e.id+e.date} className="space-y-1">{eventChip(e)}<p className="pl-3 text-xs text-slate-600">{e.startTime} · {e.priority} · {statusName(e.status)}</p></div>):<p className="text-sm text-slate-600">No activities scheduled.</p>}
            <button className={secondaryClass+" w-full"} onClick={()=>add(selectedDate)}><Plus size={16}/> Add for this date</button></>}
        </section>
        <section className={surface+" space-y-3 p-4"}>
          <h2 className="flex items-center gap-2 font-bold"><CloudSun size={18} className="text-emerald-700"/> Weather</h2>
          {weather?<><p className="text-xs text-slate-600">{weather.locationName}{weather.source!=="live"?" · unavailable":""}</p><div className="flex items-center gap-3"><WeatherIcon condition={weather.condition}/><strong className="text-2xl">{Math.round(weather.temperature)}°C</strong></div>
            <p className="text-sm">{weather.condition}</p><p className="flex flex-wrap gap-3 text-xs text-slate-900"><span><Droplets size={13} className="inline"/> {weather.humidity}%</span><span>Wind {weather.windSpeed} km/h</span><span>Rain {weather.rainProbability}%</span></p></>:<p className="text-sm text-slate-600">{weatherLoading?"Loading weather…":weatherError||"Weather unavailable."}</p>}
        </section>
        <section className={surface+" space-y-3 p-4"}><h2 className="font-bold">Task progress</h2><div className="h-2 overflow-hidden rounded-full bg-emerald-50"><div className="h-full rounded-full bg-emerald-500" style={{width:(query.data?.progress||0)+"%"}}/></div>
          <p className="text-sm text-slate-900">{query.data?.progress||0}% complete</p><p className="text-xs text-slate-600">Completed {query.data?.stats.completed||0} · Pending {(query.data?.stats.upcoming||0)+(query.data?.stats.overdue||0)}</p></section>
      </aside>
    </div>
    {(farmError||cropError)&&<p role="alert" className="text-sm text-amber-800">Farm or crop options could not be refreshed. {farmError||cropError}</p>}
    {editing&&<TaskEditor key={editing.id||"new"} initial={editing.task} farms={farms} crops={crops} editing={Boolean(editing.id)} onClose={closeEditor} onSave={save}/>}
    {detail&&<Modal title={detail.title} onClose={()=>setDetail(null)}>
      <div className="space-y-3">
        <p className="flex items-center gap-2" style={{color:taskColor(detail.category,detail.color)}}><CategoryIcon category={detail.category}/>{categoryName(detail.category)}</p>
        <p className="text-sm text-slate-900">{displayDate(detail.date)} {detail.startTime} – {displayDate(detail.occurrenceDue)} {detail.endTime} · {detail.timeZone}</p>
        <p>Farm {detail.farm?.name||"None"} · Crop {detail.crop?.name||"None"}</p><p>Priority {detail.priority} · {statusName(detail.status)}</p>
        {detail.description&&<p className="whitespace-pre-wrap">{detail.description}</p>}{detail.notes&&<p className="whitespace-pre-wrap text-slate-900">Notes · {detail.notes}</p>}
        <p className="flex items-center gap-2 text-sm text-slate-600"><Clock size={15}/>{detail.reminderMinutes===null?"No reminder":`Reminder ${detail.reminderMinutes} min before`}</p>
        <div className="flex flex-wrap gap-2">
          {statuses.filter(s=>s!==detail.status).map(s=><button key={s} disabled={busy} className={secondaryClass} onClick={()=>setStatus(detail,s)}>{s==="COMPLETED"?<Check size={16}/>:<RotateCcw size={16}/>} {s==="COMPLETED"?"Complete":s==="TODO"?"Reopen":"Start"}</button>)}
          <button className={secondaryClass} onClick={()=>{setEditing({id:detail.id,task:taskInput(detail)});setDetail(null);}}><Pencil size={16}/> Edit / reschedule</button>
          <button className={secondaryClass+" text-rose-700"} disabled={busy} onClick={()=>remove(detail)}><Trash2 size={16}/> Delete</button>
        </div>
        {error&&<p role="alert" className="text-rose-700">{error}</p>}
      </div>
    </Modal>}
    {toast&&<div role="status" className="fixed bottom-20 right-4 z-50 rounded-xl border border-emerald-700 bg-emerald-800 text-white px-4 py-3 text-sm shadow-xl md:bottom-5">{toast}</div>}
  </div>;
}
