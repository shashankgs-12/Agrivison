"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Tractor, Plus, Search, CalendarDays, ArrowLeft, ChevronLeft, ChevronRight, Clock, LandPlot, UploadCloud, X, Check, LoaderCircle, Trash2 } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";

const categories = ["TRACTOR","PLOUGH","CULTIVATOR","ROTAVATOR","SEED_DRILL","HARVESTER","TRACTOR_TRAILER","SPRAYER","POWER_TILLER","OTHER"];
const units = ["HOUR","DAY","ACRE"];
const label = (s:string) => s.toLowerCase().replaceAll("_"," ").replace(/^./, c=>c.toUpperCase());
type Item = {id:string;name:string;category:string;otherName?:string|null;description:string;condition:string;images:string[];village:string;town:string;district:string;state:string;available:boolean;workingStart:number;workingEnd:number;operatorAvailable:boolean;transportationAvailable:boolean;additionalCharges:number;conditions:string;owner:{name:string|null};prices:{unit:string;amount:string}[]};
type Slot = {start:number;end:number};
type Booking = Slot & {id:string;date:string;unit:string;status:string;estimatedPrice:string;equipment:{id:string;name:string;ownerId:string};farmer:{name:string|null}};
type Notice = {id:string;message:string;read:boolean};
const localDate = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
const time = (n:number) => String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const minutes = (s:string) => { const [h,m]=s.split(":").map(Number); return h*60+m; };
const money = (n:number|string) => "₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
const field = "min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 active:scale-[.98] disabled:opacity-50";
const secondary = "inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition hover:border-emerald-500 hover:bg-emerald-50";
const panel = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
function AvailabilitySwitch({available,onChange,disabled=false}:{available:boolean;onChange:()=>void;disabled?:boolean}) {
  return <button type="button" role="switch" aria-label="Equipment availability" aria-checked={available}
    disabled={disabled} onClick={onChange}
    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left disabled:opacity-60">
    <span>Equipment availability</span>
    <span className="flex shrink-0 items-center gap-2 text-sm">
      <span className={available?"font-semibold text-emerald-800":"font-semibold text-rose-700"}>{available?"Available":"Unavailable"}</span>
      <span aria-hidden="true" className={"relative inline-block h-6 w-11 rounded-full transition-colors motion-reduce:transition-none "+(available?"bg-emerald-600":"bg-slate-400")}>
        <span className={"absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform motion-reduce:transition-none "+(available?"translate-x-5":"translate-x-0")}/>
      </span>
    </span>
  </button>;
}
// Session-local cache. Clear on every successful write and when identity changes.
const responses=new Map<string,{at:number;data:unknown}>();
async function api(method:string, body?:unknown, query="", signal?:AbortSignal, onProgress?:(percent:number)=>void) {
  const identity=useAuthStore.getState().user?.uid || "";
  const cacheKey=identity+"|"+query;
  const cached=responses.get(cacheKey);
  if(method==="GET" && cached && Date.now()-cached.at<15000) return cached.data as Awaited<ReturnType<Response["json"]>>;
  const r=onProgress ? await new Promise<Response>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open(method,"/api/rentals"+query);
    xhr.setRequestHeader("Content-Type","application/json");
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    xhr.onload=()=>resolve(new Response(xhr.responseText,{status:xhr.status}));
    xhr.onerror=()=>reject(new Error("Upload failed. Check your connection and retry."));
    xhr.onabort=()=>reject(new Error("Upload cancelled."));
    xhr.send(JSON.stringify(body));
  }) : await fetch("/api/rentals"+query,{method,signal,headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,cache:"no-store"});
  const data=await r.json();
  if(!r.ok) throw new Error(data.error || "Request failed.");
  if(method==="GET") {
    if(responses.size>=40) responses.delete(responses.keys().next().value!);
    if(identity && identity===useAuthStore.getState().user?.uid) responses.set(cacheKey,{at:Date.now(),data});
  } else responses.clear();
  return data;
}
async function imageData(file:File):Promise<string> {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>10*1024*1024) throw new Error("Choose JPEG, PNG or WebP images under 10 MB.");
  const bitmap=await createImageBitmap(file);
  try {
    const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas"); canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Image processing unavailable.");
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.78,.6,.4,.25]) { const value=canvas.toDataURL("image/jpeg",quality); if(value.length<=350000) return value; }
    throw new Error("Image is too large. Choose a smaller image.");
  } finally { bitmap.close(); }
}
export function RentalWorkspace() {
  const [tab,setTab]=useState<"market"|"add"|"bookings"|"details"|"mine">("market");
  const [mine,setMine]=useState<Item[]>([]);
  const [items,setItems]=useState<Item[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1);
  const [filters,setFilters]=useState({q:"",category:"",village:"",town:"",district:"",state:"",min:"",max:"",available:"",near:""});
  const [searchOpen,setSearchOpen]=useState(false),[locationOpen,setLocationOpen]=useState(false),[category,setCategory]=useState("TRACTOR");
  const [coords,setCoords]=useState<{lat:number;lng:number}|null>(null);
  const [listingCoords,setListingCoords]=useState<{lat:number;lng:number}|null>(null);
  const [selected,setSelected]=useState<Item|null>(null),[slots,setSlots]=useState<Slot[]>([]),[blocks,setBlocks]=useState<Slot[]>([]);
  const [owner,setOwner]=useState(false),[phone,setPhone]=useState(""),[date,setDate]=useState(localDate);
  const [bookings,setBookings]=useState<Booking[]>([]),[notices,setNotices]=useState<Notice[]>([]),[userId,setUserId]=useState("");
  const [error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const [uploadProgress,setUploadProgress]=useState<number|null>(null);
  const [images,setImages]=useState<string[]>([]),[chosen,setChosen]=useState<string[]>(["HOUR"]);
  const [available,setAvailable]=useState(true);
  const availabilityPending=useRef(false);
  const uploadRef=useRef<HTMLInputElement>(null);
  const addImages=(files:File[])=>void run(async()=>{
    if(images.length+files.length>3) throw new Error("Choose up to three images.");
    const processed=await Promise.all(files.map(imageData));
    setImages(old=>[...old,...processed].slice(0,3));
  });
  const [gallery,setGallery]=useState(0);
  const requestKey=useRef("");
  const user=useAuthStore(s=>s.user);
  useEffect(()=>{responses.clear();},[user?.uid]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setMessage("");try{await fn();}catch(e){setError(e instanceof Error?e.message:"Something went wrong.");}finally{setBusy(false);}};
  const locate=(forListing:boolean)=>{
    if(!navigator.geolocation){setError("Location is not supported by this browser.");return;}
    navigator.geolocation.getCurrentPosition(p=>{
      const point={lat:p.coords.latitude,lng:p.coords.longitude};
      if(forListing) setListingCoords(point); else {setCoords(point);setPage(1);}
      setError("");setMessage(forListing?"Listing location captured.":"Nearby filter enabled.");
    },()=>setError("Location unavailable. Check browser permissions or enter the location manually."),
    {enableHighAccuracy:true,timeout:15000,maximumAge:0});
  };
  const loadMarket=useCallback(async(signal:AbortSignal)=>{
    const p=new URLSearchParams(); Object.entries(filters).forEach(([k,v])=>{if(v && k!=="near") p.set(k,v)}); p.set("page",String(page));
    if(coords) {p.set("lat",String(coords.lat));p.set("lng",String(coords.lng));}
    const data=await api("GET",undefined,"?"+p,signal); if(!signal.aborted){setItems(data.items);setTotal(data.total);}
  },[filters,page,coords]);
  useEffect(()=>{if(tab!=="market"||searchOpen||locationOpen)return; const controller=new AbortController(); const timer=setTimeout(()=>{void loadMarket(controller.signal).catch(e=>{if(!controller.signal.aborted)setError(e.message)});},250);return()=>{controller.abort();clearTimeout(timer)}},[tab,loadMarket,searchOpen,locationOpen]);
  useEffect(()=>{if(tab!=="bookings")return; void api("GET",undefined,"?mode=bookings").then(d=>{setBookings(d.bookings);setNotices(d.notifications);setUserId(d.userId)}).catch(e=>setError(e.message));},[tab]);
  useEffect(()=>{if(tab==="mine") void api("GET",undefined,"?mode=mine").then(d=>setMine(d.items)).catch(e=>setError(e.message));},[tab]);
  const details=async(id:string,d:string)=>{const data=await api("GET",undefined,"?"+new URLSearchParams({id,date:d}));setSelected(data.item);setSlots(data.bookings);setBlocks(data.blocks);setOwner(data.isOwner);setPhone(data.contactPhone||"");};
  const open=(id:string)=>run(async()=>{setDate(localDate());setTab("details");setSelected([...items,...mine].find(i=>i.id===id)||null);setOwner(false);setPhone("");setSlots([]);setBlocks([]);setGallery(0);const d=await api("GET",undefined,"?"+new URLSearchParams({id,date:localDate()}));setSelected(d.item);setSlots(d.bookings);setBlocks(d.blocks);setOwner(d.isOwner);setPhone(d.contactPhone||"");setUnit(d.item.prices[0].unit);});
  const update=async(data:unknown)=>{await api("PATCH",data);};
  const remove=async(id:string)=>{
    if(!window.confirm("Remove this equipment from the marketplace? Booking history will be preserved.")) return;
    await run(async()=>{await api("DELETE",undefined,"?id="+encodeURIComponent(id));setMine(old=>old.filter(i=>i.id!==id));setTab("mine");setMessage("Equipment removed.");});
  };
  const navigate=(t:typeof tab)=>{setTab(t);window.scrollTo({top:0,behavior:"smooth"});setError("");setMessage("");};
  const submitEquipment=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault(); const f=new FormData(e.currentTarget);void run(async()=>{
    const data={name:f.get("name"),otherName:String(f.get("otherName")||""),category:f.get("category"),description:f.get("description"),condition:f.get("condition"),images,village:f.get("village"),town:f.get("town"),district:f.get("district"),state:f.get("state"),latitude:listingCoords?.lat,longitude:listingCoords?.lng,contactPhone:f.get("phone"),operatorAvailable:f.has("operator"),transportationAvailable:f.has("transport"),additionalCharges:Number(f.get("charges")),conditions:f.get("conditions"),available,workingStart:minutes(String(f.get("start"))),workingEnd:minutes(String(f.get("end"))),prices:chosen.map(unit=>({unit,amount:Number(f.get(unit))}))};
    setUploadProgress(0);
    try { await api("POST",{action:"equipment",data},"",undefined,setUploadProgress); }
    finally { setUploadProgress(null); }
    setImages([]);setChosen(["HOUR"]);setAvailable(true);setCategory("TRACTOR");setListingCoords(null);setTab("mine");setPage(1);setMessage("Equipment published.");
  });};
  const [unit,setUnit]=useState("HOUR"),[start,setStart]=useState("09:00"),[end,setEnd]=useState("10:00"),[quantity,setQuantity]=useState(1);
  const price=selected?.prices.find(p=>p.unit===unit);
  const estimate=selected && price ? Math.round(((unit==="HOUR"?(minutes(end)-minutes(start))/60:unit==="DAY"?1:quantity)*Number(price.amount)+selected.additionalCharges)*100)/100 : 0;
  const submitBooking=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{
    if(!selected)return;
    if(!requestKey.current) requestKey.current=crypto.randomUUID();
    await api("POST",{action:"booking",data:{requestKey:requestKey.current,equipmentId:selected.id,date,start:minutes(start),end:minutes(end),unit,quantity:unit==="ACRE"?quantity:1,location:f.get("location"),notes:f.get("notes")}});
    requestKey.current="";setTab("bookings");setMessage("Booking request sent for owner approval.");
  });};
  const visibleItems=items;
  const changeAvailability=()=> {
    if(!selected || busy || availabilityPending.current) return;
    availabilityPending.current=true;
    const item=selected, next=!item.available;
    const apply=(value:boolean)=>{
      setSelected(old=>old?.id===item.id?{...old,available:value}:old);
      setMine(old=>old.map(i=>i.id===item.id?{...i,available:value}:i));
      setItems(old=>old.map(i=>i.id===item.id?{...i,available:value}:i));
    };
    apply(next);
    void run(async()=>{
      try { await update({action:"availability",id:item.id,available:next}); }
      catch(error) { apply(item.available); throw error; }
      finally { availabilityPending.current=false; }
      setMessage("Availability updated.");
    });
  };
  return <div className="mx-auto max-w-7xl space-y-5 text-slate-900">
    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#eaf3e9] to-white p-5 sm:p-7">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700"><Tractor size={18}/> AgriVision marketplace</p>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Rental Manager</h1><button className={button+" bg-gradient-to-r from-emerald-700 to-emerald-500 shadow-lg shadow-emerald-950/50"} onClick={()=>navigate("add")}><Plus size={18}/> Add Equipment</button></div>
      <p className="mt-1 text-sm text-slate-900">Find machinery near your farm and manage rental requests.</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <button className={tab==="market"?button:secondary} onClick={()=>navigate("market")}>Marketplace</button>

      <button className={tab==="mine"?button:secondary} onClick={()=>navigate("mine")}>My Equipment</button>
      <button className={tab==="bookings"?button:secondary} onClick={()=>navigate("bookings")}><CalendarDays size={16}/> My bookings & requests</button>
    </div>
    {error && <p role="alert" className="rounded-xl border border-rose-800 bg-rose-950/60 p-3 text-sm">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-700 bg-emerald-50 p-3 text-sm">{message}</p>}
    {(searchOpen||locationOpen)&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={()=>{setSearchOpen(false);setLocationOpen(false)}}><section role="dialog" aria-modal="true" aria-label={locationOpen?"Location":"Search equipment"} className={panel+" w-full max-w-md max-h-[85dvh] overflow-y-auto space-y-3"} onClick={e=>e.stopPropagation()}>
      <h2 className="text-xl font-bold">{locationOpen?"Location":"Search equipment"}</h2>
      {searchOpen&&<><label>Equipment name<input className={field} value={filters.q} onChange={e=>setFilters({...filters,q:e.target.value})}/></label><label>Category<select className={field} value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label>
      <label>Availability<select className={field} value={filters.available} onChange={e=>setFilters({...filters,available:e.target.value})}><option value="">All</option><option value="true">Available</option><option value="false">Unavailable</option></select></label>
      {(["min","max"] as const).map(k=><label key={k}>{k==="min"?"Minimum price":"Maximum price"}<input type="number" min="0" className={field} value={filters[k]} onChange={e=>setFilters({...filters,[k]:e.target.value})}/></label>)}</>}
      {locationOpen&&(["village","town","district","state"] as const).map(k=><label key={k}>{label(k)}<input className={field} value={filters[k]} onChange={e=>setFilters({...filters,[k]:e.target.value})}/></label>)}
      <button className={button} onClick={()=>{setPage(1);setSearchOpen(false);setLocationOpen(false)}}>Apply</button>
    </section></div>}
    {tab==="market" && <>
      <div className={panel+" flex flex-wrap items-center justify-between gap-3"}><span className="font-semibold">Equipment marketplace</span><div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>setLocationOpen(true)}>{[filters.village,filters.town,filters.district,filters.state].filter(Boolean).join(", ")||"Location"}</button><button className={secondary} onClick={()=>setSearchOpen(true)}><Search size={16}/> Search</button><button className={secondary} onClick={()=>coords?(setCoords(null),setPage(1)):locate(false)}>{coords?"Clear nearby filter":"Within 25 km"}</button></div></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibleItems.map(i=><article key={i.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-600">
          {/* User uploads are bounded JPEG data URLs. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={i.images[0]} alt={i.name} className="aspect-[16/10] w-full object-cover" loading="lazy"/>
          <div className="space-y-2 p-4"><div className="flex flex-wrap justify-between gap-2 text-xs text-emerald-800"><span>{i.category==="OTHER"&&i.otherName?i.otherName:label(i.category)}</span><span className={i.available?"text-emerald-800":"text-rose-700"}>{i.available?"Available":"Unavailable"}</span></div>
          <h2 className="break-words text-xl font-bold">{i.name}</h2><p className="text-sm text-slate-900">{i.owner.name||"Farmer"} · {i.village}</p>
          <p className="font-semibold">{i.prices.map(p=>money(p.amount)+" / "+label(p.unit)).join(" · ")}</p>
          <button className={secondary} disabled={busy} onClick={()=>void open(i.id)}>View details</button></div>
        </article>)}
      </div>
      {!items.length && <p className={panel}>No equipment found. Try adjusting your filters or add a listing.</p>}
      <div className="flex items-center gap-3"><button className={secondary} disabled={page===1} onClick={()=>setPage(page-1)}><ChevronLeft size={16}/> Previous</button><span>Page {page}</span><button className={secondary} disabled={page*12>=total} onClick={()=>setPage(page+1)}>Next <ChevronRight size={16}/></button></div>
    </>}
    {tab==="mine" && <section className={panel}><h2 className="text-xl font-bold">My Equipment</h2>{!mine.length&&<p>No listings yet.</p>}{mine.map(i=><article key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-3"><span className="min-w-0 flex-1 break-words">{i.name} · <span className={i.available?"text-emerald-700":"text-red-400"}>{i.available?"Available":"Unavailable"}</span></span><div className="flex w-full flex-wrap gap-2 sm:w-auto"><button type="button" className={secondary+" min-h-10 flex-1 sm:flex-none"} onClick={()=>void open(i.id)}>Manage</button><button type="button" aria-label={"Remove "+i.name} disabled={busy} className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-3 py-2 text-sm font-semibold text-rose-700 transition-[background-color,border-color,color,box-shadow] duration-200 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-rose-100 disabled:cursor-not-allowed disabled:border-rose-200 disabled:bg-rose-50 disabled:text-rose-500 disabled:opacity-100 sm:flex-none" onClick={()=>void remove(i.id)}><Trash2 size={16} aria-hidden="true"/> Remove</button></div></article>)}</section>}
    {tab==="add" && <form className={panel+" space-y-4"} onSubmit={submitEquipment}>
      <h2 className="text-xl font-bold">List equipment</h2>
      <h3 className="border-b border-slate-200 pb-2 font-semibold text-emerald-700">Equipment information</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label>Name<input name="name" className={field} required maxLength={120}/></label>
        <label>Category<select name="category" className={field} value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label>
        {category==="OTHER"&&<label>Other equipment name<input name="otherName" className={field} required maxLength={120}/></label>}
      <label>Condition<input name="condition" className={field} required placeholder="e.g. Good"/></label>
        <h3 className="border-b border-slate-200 pb-2 font-semibold text-emerald-700 sm:col-span-2">Owner information</h3>
        <label>Owner name<input className={field} value={user?.name||"Farmer"} readOnly/></label>
        <label>Mobile number (private)<input name="phone" type="tel" className={field} defaultValue={user?.phone||""} required/></label>
        <h3 className="border-b border-slate-200 pb-2 font-semibold text-emerald-700 sm:col-span-2">Location information</h3>
        {["village","town","district","state"].map(k=><label key={k}>{label(k)}<input name={k} className={field} required maxLength={100}/></label>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={secondary} onClick={()=>locate(true)}>{listingCoords?"Update listing location":"Use current location for nearby search"}</button>
        {listingCoords&&<button type="button" className={secondary} onClick={()=>setListingCoords(null)}>Remove GPS location</button>}
      </div>
      <label>Description<textarea name="description" className={field} required maxLength={3000}/></label>
      <section className="space-y-3">
        <h3 className="font-semibold">Equipment photos</h3>
        <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)addImages(Array.from(e.dataTransfer.files));}} className="rounded-2xl border border-dashed border-emerald-600/70 bg-gradient-to-br from-emerald-950/70 to-white p-6 text-center">
          <UploadCloud className="mx-auto mb-2 text-emerald-700" size={32}/>
          <p className="text-sm text-slate-900">Drop photos here · JPEG, PNG or WebP · up to 3</p>
          <input ref={uploadRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>{addImages(Array.from(e.target.files||[]));e.target.value="";}}/>
          <button type="button" className={button+" mt-3"} disabled={busy||images.length>=3} onClick={()=>uploadRef.current?.click()}>{busy?<LoaderCircle className="animate-spin" size={16}/>:<Plus size={16}/>} Select images</button>
        </div>
        <div className="flex flex-wrap gap-3">{images.map((src,i)=><div key={i} className="relative"><img src={src} alt={"Preview "+(i+1)} className="h-20 w-24 rounded-xl object-cover"/><button type="button" aria-label={"Remove photo "+(i+1)} className="absolute right-1 top-1 rounded-full bg-black/80 p-1" onClick={()=>setImages(images.filter((_,n)=>n!==i))}><X size={14}/></button></div>)}</div>
      </section>
      <fieldset><legend className="mb-1 font-semibold">Rental pricing</legend><p className="mb-3 text-xs text-slate-600">Select one or more pricing methods.</p><div className="grid gap-3 sm:grid-cols-3">{units.map(u=>{
        const Icon=u==="HOUR"?Clock:u==="DAY"?CalendarDays:LandPlot;
        const active=chosen.includes(u);
        return <div key={u} className={"group relative overflow-hidden rounded-2xl border transition-[border-color,background-color,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none focus-within:ring-2 focus-within:ring-emerald-600/30 focus-within:ring-offset-2 "+(active?"border-emerald-600 bg-emerald-50 shadow-sm shadow-emerald-900/5":"border-emerald-950/15 bg-white hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/40 hover:shadow-sm")}>
          <input type="checkbox" aria-label={(u==="HOUR"?"Hourly":u==="DAY"?"Daily":"Per acre")+" pricing"} checked={active} onChange={()=>setChosen(active?chosen.filter(x=>x!==u):[...chosen,u])} className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"/>
          <span aria-hidden="true" className="pointer-events-none relative z-0 flex min-h-16 items-center gap-3 rounded-2xl p-4 text-left">
            <span className="rounded-xl bg-emerald-100 p-2 text-emerald-800 transition-colors duration-200 group-hover:bg-emerald-100"><Icon size={21}/></span>
            <span className="flex-1 text-slate-900"><strong>{u==="HOUR"?"Hourly":u==="DAY"?"Daily":"Per acre"}</strong><small className="block text-slate-600">Charge per {label(u).toLowerCase()}</small></span>
            <span className={"flex h-5 w-5 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-200 "+(active?"scale-100 border-emerald-700 bg-emerald-700 text-white":"scale-95 border-emerald-900/30 bg-white text-transparent")}>{active&&<Check size={14}/>}</span>
          </span>
          {active&&<label className="pointer-events-none relative z-20 mx-4 mb-4 block text-xs font-medium text-slate-800">Price (₹)<input name={u} type="number" min=".01" max="10000000" step=".01" required placeholder="Enter price" className={field+" pointer-events-auto mt-1 cursor-text bg-white text-slate-900 placeholder:text-slate-500"}/></label>}
        </div>;
      })}</div></fieldset>
      <h3 className="border-b border-slate-200 pb-2 font-semibold text-emerald-700">Availability and working hours</h3>
      <div className="grid gap-3 sm:grid-cols-2"><label>Working start<input name="start" type="time" defaultValue="09:00" required className={field}/></label><label>Working end<input name="end" type="time" defaultValue="17:00" required className={field}/></label>
      <label>Additional charges (₹)<input name="charges" type="number" min="0" step=".01" defaultValue="0" className={field}/></label></div>
      <AvailabilitySwitch available={available} onChange={()=>setAvailable(v=>!v)}/>
      <div className="grid gap-3 sm:grid-cols-2">
        {[["operator","Operator / driver available"],["transport","Transportation available"]].map(([name,text])=><label key={name} className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
          {text}<input name={name} type="checkbox" className="h-5 w-5 accent-emerald-500"/>
        </label>)}
      </div>
      <label>Rental conditions<textarea name="conditions" className={field} maxLength={2000}/></label>
      {uploadProgress!==null&&<div role="status" className="space-y-1 text-sm text-emerald-800"><span>{uploadProgress<100?`Uploading ${uploadProgress}%`:"Saving equipment…"}</span><progress className="w-full accent-emerald-500" max={100} value={uploadProgress}/></div>}
      <button disabled={busy||!images.length||!chosen.length} className={button}>{busy&&<LoaderCircle className="animate-spin" size={16}/>} {busy?"Processing…":"Publish equipment"}</button>
    </form>}
    {tab==="details" && selected && <div className="grid gap-5 lg:grid-cols-2">
      <section className={panel+" space-y-3"}>
        <button className={secondary} onClick={()=>navigate("market")}><ArrowLeft size={16}/> Marketplace</button>
        <img src={selected.images[gallery]} alt={selected.name} className="aspect-[16/10] w-full rounded-xl object-cover"/>
        <div className="flex gap-2">{selected.images.map((src,i)=><button key={i} onClick={()=>setGallery(i)} aria-label={"Show photo "+(i+1)}><img src={src} alt="" className={"h-14 w-16 rounded-lg object-cover "+(gallery===i?"ring-2 ring-emerald-400":"")}/></button>)}</div>
        <h2 className="text-2xl font-bold">{selected.name}</h2><p className="text-emerald-700">{selected.category==="OTHER"&&selected.otherName?selected.otherName:label(selected.category)} · {selected.condition}</p>
        <p>{selected.description}</p><p>{selected.owner.name||"Farmer"} · {selected.village}, {selected.town}, {selected.district}, {selected.state}</p>
        {owner&&<p>Private contact: {phone}</p>}
        <p>{selected.prices.map(p=>money(p.amount)+" / "+label(p.unit)).join(" · ")}</p>
        <p className="text-sm">Conditions: {selected.conditions||"None listed"}</p>
        <p className="text-sm text-slate-900">Operator {selected.operatorAvailable?"available":"unavailable"} · Transportation {selected.transportationAvailable?"available":"unavailable"}</p>
      </section>
      <section className={panel+" space-y-3"}>
        <h2 className="text-xl font-bold">Availability & booking</h2>
        <label>Date<input type="date" min={localDate()} value={date} className={field} onChange={e=>{const d=e.target.value;setDate(d);if(d)void run(()=>details(selected.id,d));}}/></label>
        <p className="text-sm">Working hours {time(selected.workingStart)} – {time(selected.workingEnd)}</p>
        <div className="space-y-1 text-sm"><p className="font-semibold">Reserved and blocked slots</p>
          {[...slots,...blocks].length?[...slots,...blocks].map((s,i)=><p key={i} className="rounded-lg bg-rose-50 px-3 py-2 text-rose-800">{time(s.start)} – {time(s.end)} unavailable</p>):<p className="text-emerald-700">No reserved or blocked slots for this date.</p>}
        </div>
        {owner ? <div className="space-y-3">
          <AvailabilitySwitch available={selected.available} disabled={busy} onChange={changeAvailability}/>
          <form className="space-y-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{await update({action:"block",id:selected.id,date,start:minutes(String(f.get("s"))),end:minutes(String(f.get("e")))});await details(selected.id,date);});}}>
            <label>Block from<input name="s" type="time" required className={field}/></label><label>Until<input name="e" type="time" required className={field}/></label><button className={button} disabled={busy}>Block time</button>
          </form>
          {blocks.map((b,i)=><button key={i} className={secondary} onClick={()=>void run(async()=>{await update({action:"unblock",id:selected.id,date,...b});await details(selected.id,date);})}>Unblock {time(b.start)}–{time(b.end)}</button>)}
        </div> : <form onSubmit={submitBooking} className="space-y-3">
          <div className="grid grid-cols-2 gap-2"><label>Start<input type="time" required value={start} onChange={e=>setStart(e.target.value)} className={field}/></label><label>End<input type="time" required value={end} onChange={e=>setEnd(e.target.value)} className={field}/></label></div>
          <label>Pricing method<select value={selected.prices.some(p=>p.unit===unit)?unit:selected.prices[0]?.unit} onChange={e=>setUnit(e.target.value)} className={field}>{selected.prices.map(p=><option key={p.unit} value={p.unit}>{label(p.unit)} · {money(p.amount)}</option>)}</select></label>
          {unit==="ACRE"&&<label>Land area (acres)<input type="number" min=".01" step=".01" value={quantity} onChange={e=>setQuantity(Number(e.target.value))} required className={field}/></label>}
          <label>Farmer location<input name="location" required maxLength={500} className={field}/></label><label>Notes<textarea name="notes" maxLength={2000} className={field}/></label>
          <p className="font-semibold text-emerald-700">Estimated total {price&&estimate>=0?money(estimate):"—"}</p>
          <button className={button} disabled={busy||!selected.available||!date||minutes(end)<=minutes(start)}>Request booking</button>
        </form>}
      </section>
    </div>}
    {tab==="bookings"&&<div className="space-y-4">
      {notices.length>0&&<section className={panel}><h2 className="font-bold">Notifications</h2>{notices.slice(0,10).map(n=><div key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{n.message}</span>{!n.read&&<button className={secondary} onClick={()=>void run(async()=>{await update({action:"read",id:n.id});setNotices(notices.map(x=>x.id===n.id?{...x,read:true}:x));})}>Mark read</button>}</div>)}</section>}
      {(["My bookings","Booking requests","Confirmed bookings","Rental history"] as const).map((heading,index)=>{
        const rows=bookings.filter(b=>index===0?b.farmer?.name!==undefined&&b.equipment.ownerId!==userId&&b.status==="PENDING":index===1?b.equipment.ownerId===userId&&b.status==="PENDING":index===2?b.status==="CONFIRMED":["REJECTED","CANCELLED","COMPLETED"].includes(b.status));
        return <section key={heading} className={panel}><h2 className="mb-3 text-lg font-bold">{heading}</h2>{!rows.length&&<p className="text-sm text-slate-600">No records yet.</p>}{rows.map(b=><article key={b.id} className="space-y-2 border-t border-slate-200 py-3"><h3 className="font-semibold">{b.equipment.name} · {b.status}</h3><p className="text-sm">{b.date} · {time(b.start)}–{time(b.end)} · {money(b.estimatedPrice)}</p>
          {b.equipment.ownerId===userId&&b.status==="PENDING"&&(["CONFIRMED","REJECTED"] as const).map(status=><button key={status} disabled={busy} className={secondary+" mr-2"} onClick={()=>void run(async()=>{await update({action:"status",id:b.id,status});setBookings(old=>old.map(x=>x.id===b.id?{...x,status}:x));setMessage("Booking updated.");})}>{status==="CONFIRMED"?"Accept":"Reject"}</button>)}
          {["PENDING","CONFIRMED"].includes(b.status)&&<button className={secondary} disabled={busy} onClick={()=>void run(async()=>{await update({action:"status",id:b.id,status:"CANCELLED"});setBookings(old=>old.map(x=>x.id===b.id?{...x,status:"CANCELLED"}:x));})}>Cancel</button>}
          {b.equipment.ownerId===userId&&b.status==="CONFIRMED"&&<button className={secondary} onClick={()=>void run(async()=>{await update({action:"status",id:b.id,status:"COMPLETED"});setBookings(old=>old.map(x=>x.id===b.id?{...x,status:"COMPLETED"}:x));})}>Complete</button>}
        </article>)}</section>;
      })}
    </div>}
  </div>;
}
