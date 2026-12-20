"use client";
import { useEffect, useRef, useState, useId } from "react";
import { Check, X, Clock, CalendarDays, AlertTriangle } from "lucide-react";
import { categories, palette, taskColor } from "@/lib/calendar/schedule";
import { CategoryIcon, fieldClass, primaryClass, secondaryClass, type TaskInput } from "./shared";

export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return ()=>{if(dialog?.open) dialog.close();};
  },[]);
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget) onClose();}}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(44rem,calc(100%-1.5rem))] overflow-y-auto rounded-2xl border border-emerald-800 bg-[#14231c] p-0 text-zinc-100 shadow-2xl backdrop:bg-black/70">
    <div className="p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 id={titleId} className="text-xl font-bold">{title}</h2>
        <button type="button" aria-label="Close dialog" className={secondaryClass} onClick={onClose}><X size={18}/></button></div>
      {children}
    </div>
  </dialog>;
}
type Option={id:string;name:string;farmId:string};
export function TaskEditor({initial,farms,crops,onClose,onSave,editing}:{
  initial:TaskInput;farms:{id:string;name:string}[];crops:Option[];onClose:()=>void;
  onSave:(task:TaskInput)=>Promise<void>;editing:boolean;
}) {
  const [task,setTask]=useState(initial);
  const [custom,setCustom]=useState(Boolean(initial.color&&!palette.some(p=>p[1]===initial.color)));
  const [hex,setHex]=useState(initial.color||"#36B88A");
  const [hue,setHue]=useState(155),[light,setLight]=useState(48);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const lock=useRef(false);
  const set=<K extends keyof TaskInput>(key:K,value:TaskInput[K])=>setTask(t=>({...t,[key]:value}));
  const setCustomHue=(h:number,l:number)=>{
    const a=0.78*Math.min(l/100,1-l/100);
    const channel=(n:number)=>{const k=(n+h/30)%12;return Math.round(255*(l/100-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,"0");};
    const color=("#"+channel(0)+channel(8)+channel(4)).toUpperCase();
    setHex(color);set("color",color);
  };
  const selectedColor=taskColor(task.category,task.color);
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(lock.current)return;
    if(custom&&!/^#[0-9a-fA-F]{6}$/.test(hex)){setError("Enter a six-digit hex colour.");return;}
    lock.current=true;setBusy(true);setError("");
    try {await onSave({...task,color:custom?hex:task.color});}
    catch(e){setError(e instanceof Error?e.message:"Could not save task.");}
    finally {lock.current=false;setBusy(false);}
  };
  return <Modal title={editing?"Edit task series":"Add farm task"} onClose={()=>{if(!busy)onClose();}}>
    <form onSubmit={save} className="space-y-5">
      <label className="block space-y-1 text-sm">Task title<input required maxLength={160} className={fieldClass} value={task.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Inspect north field"/></label>
      <label className="block space-y-1 text-sm">Description<textarea maxLength={4000} className={fieldClass} value={task.description} onChange={e=>set("description",e.target.value)} placeholder="What needs to be done?"/></label>
      <fieldset><legend className="mb-2 font-semibold">Activity category</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {categories.map(([key,name,desc,color])=><button key={key} type="button" aria-pressed={task.category===key}
            onClick={()=>set("category",key)} className={"flex min-h-14 items-center gap-3 rounded-xl border p-3 text-left transition "+(task.category===key?"border-emerald-400 bg-emerald-950":"border-emerald-900 bg-[#192a22] hover:border-emerald-700")}>
            <span className="rounded-lg p-2" style={{color,backgroundColor:color+"20"}}><CategoryIcon category={key}/></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{name}</span><span className="block text-xs text-zinc-400">{desc}</span></span>
            {task.category===key&&<Check size={16} className="text-emerald-300"/>}
          </button>)}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">Farm<select className={fieldClass} value={task.farmId??""} onChange={e=>setTask(t=>({...t,farmId:e.target.value?Number(e.target.value):null,cropId:null}))}><option value="">No farm selected</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label className="space-y-1 text-sm">Crop<select className={fieldClass} disabled={!task.farmId} value={task.cropId??""} onChange={e=>set("cropId",e.target.value||null)}><option value="">No crop selected</option>{crops.filter(c=>Number(c.farmId)===task.farmId).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["startDate","Start date","date"],["dueDate","Due date","date"],["startTime","Start time","time"],["endTime","End time","time"]] as const).map(([key,label,type])=><label key={key} className="space-y-1 text-sm">{label}<input required type={type} className={fieldClass} value={task[key]} onChange={e=>set(key,e.target.value)}/></label>)}
      </div>
      <label className="block space-y-1 text-sm">Time zone<input required className={fieldClass} value={task.timeZone} onChange={e=>set("timeZone",e.target.value)} placeholder="Asia/Kolkata"/></label>
      <fieldset><legend className="mb-2 font-semibold">Priority</legend><div className="grid grid-cols-3 gap-2">
        {([["LOW","Low","text-emerald-300"],["MEDIUM","Medium","text-amber-300"],["HIGH","High","text-rose-300"]] as const).map(([v,label,color])=><button type="button" key={v} aria-pressed={task.priority===v} onClick={()=>set("priority",v)} className={`flex min-h-11 items-center justify-center gap-1 rounded-xl border ${color} `+(task.priority===v?"border-current bg-white/5":"border-emerald-900")}><AlertTriangle size={15}/>{label}</button>)}
      </div></fieldset>
      <fieldset><legend className="mb-2 font-semibold">Task colour</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!task.color&&!custom} onClick={()=>{setCustom(false);set("color",null);}} className={secondaryClass+(!task.color&&!custom?" border-emerald-300":"")}>Auto</button>
          {palette.map(([name,color])=><button type="button" key={color} title={name} aria-label={name} aria-pressed={!custom&&task.color===color} onClick={()=>{setCustom(false);set("color",color);}}
            className={"flex h-10 w-10 items-center justify-center rounded-xl border-2 transition "+(!custom&&task.color===color?"border-white":"border-transparent")} style={{backgroundColor:color}}>
            {!custom&&task.color===color&&<Check className="text-[#102019]" size={18}/>}</button>)}
          <button type="button" aria-pressed={custom} className={secondaryClass+(custom?" border-emerald-300":"")} onClick={()=>{setCustom(true);setHex(selectedColor);set("color",selectedColor);}}>Custom</button>
        </div>
        <p className="mt-2 text-xs text-zinc-400">Selected · {custom?"Custom":!task.color?"Category default":palette.find(p=>p[1]===task.color)?.[0]||"Custom"}</p>
        {custom&&<div className="mt-3 space-y-2 rounded-xl border border-emerald-900 p-3">
          <label className="block text-sm">Hue<input type="range" min="0" max="360" value={hue} onChange={e=>{const h=Number(e.target.value);setHue(h);setCustomHue(h,light);}} className="block w-full accent-emerald-400"/></label>
          <label className="block text-sm">Lightness<input type="range" min="20" max="80" value={light} onChange={e=>{const l=Number(e.target.value);setLight(l);setCustomHue(hue,l);}} className="block w-full accent-emerald-400"/></label>
          <label className="block text-sm">Hex colour<input className={fieldClass} value={hex} maxLength={7} onChange={e=>{setHex(e.target.value);set("color",e.target.value);}}/></label>
        </div>}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span className="flex items-center gap-1"><CalendarDays size={15}/> Repeat</span>
          <select className={fieldClass} value={task.recurrence} onChange={e=>setTask(t=>({...t,recurrence:e.target.value as TaskInput["recurrence"],repeatUntil:e.target.value==="NONE"?null:t.repeatUntil}))}>
            <option value="NONE">Does not repeat</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option>
          </select></label>
        {task.recurrence!=="NONE"&&<><label className="space-y-1 text-sm">Repeat interval ({task.recurrence==="DAILY"?"days":task.recurrence==="WEEKLY"?"weeks":"months"})<input type="number" min={1} max={365} required className={fieldClass} value={task.repeatInterval} onChange={e=>set("repeatInterval",Number(e.target.value))}/></label>
          <label className="space-y-1 text-sm">Repeat until (optional)<input type="date" min={task.startDate} className={fieldClass} value={task.repeatUntil||""} onChange={e=>set("repeatUntil",e.target.value||null)}/></label></>}
        <label className="space-y-1 text-sm"><span className="flex items-center gap-1"><Clock size={15}/> Reminder</span>
          <select className={fieldClass} value={task.reminderMinutes??""} onChange={e=>set("reminderMinutes",e.target.value===""?null:Number(e.target.value))}>
            {[[ "", "No reminder"],["0","At start"],["15","15 minutes before"],["60","1 hour before"],["1440","1 day before"],["10080","1 week before"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select></label>
      </div>
      <label className="block space-y-1 text-sm">Notes<textarea maxLength={4000} className={fieldClass} value={task.notes} onChange={e=>set("notes",e.target.value)}/></label>
      {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
      {editing&&<p className="text-xs text-zinc-400">Changes apply to the entire recurring series. Status changes apply to one occurrence.</p>}
      <div className="flex justify-end gap-2"><button type="button" disabled={busy} className={secondaryClass} onClick={onClose}>Cancel</button><button disabled={busy} className={primaryClass}>{busy?"Saving…":"Save task"}</button></div>
    </form>
  </Modal>;
}
