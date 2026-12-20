export const categories = [
  ["IRRIGATION","Irrigation","Water a field or crop","#438FAF"],
  ["FERTILIZER","Fertilizer Application","Plan nutrient application","#D9A441"],
  ["SPRAYING","Pesticide Spraying","Schedule a spraying visit","#9476B8"],
  ["INSPECTION","Crop Inspection","Check plant health","#36B88A"],
  ["PLANTING","Planting","Prepare and plant a crop","#83A98A"],
  ["HARVEST","Harvesting","Plan crop collection","#D68B54"],
  ["MAINTENANCE","Equipment Maintenance","Service farm machinery","#81909A"],
  ["BOOKING","Equipment Booking","Plan a machinery rental","#9B86CE"],
  ["SOIL","Soil Testing","Collect or review soil samples","#63A8D8"],
  ["GENERAL","General Farm Work","Organize everyday work","#287A55"],
  ["CUSTOM","Custom Activity","Create your own activity","#D77F91"],
] as const;
export const palette = [
  ["Soft Emerald","#36B88A"],["Forest Green","#287A55"],["Sage Green","#83A98A"],
  ["Sky Blue","#63A8D8"],["Ocean Blue","#438FAF"],["Lavender","#9B86CE"],
  ["Soft Purple","#9476B8"],["Warm Amber","#D9A441"],["Soft Orange","#D68B54"],
  ["Rose","#D77F91"],["Coral","#D87570"],["Slate","#81909A"],
] as const;
export type Status = "TODO" | "IN_PROGRESS" | "COMPLETED";
export type Recurrence = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
export type Schedule = {
  startDate: string; dueDate: string; recurrence: string; repeatInterval: number;
  repeatUntil: string | null; startTime: string; endTime: string; timeZone: string;
};
const DAY = 86400000;
export function validDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= "1900-01-01" && s <= "2100-12-31" &&
    Number.isFinite(Date.parse(s+"T00:00:00Z")) && new Date(s+"T00:00:00Z").toISOString().slice(0,10) === s;
}
export function addDays(s: string, n: number) {
  return new Date(Date.parse(s+"T00:00:00Z")+n*DAY).toISOString().slice(0,10);
}
export function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/DAY);
}
export function addMonths(s: string, n: number) {
  const [y,m,d]=s.split("-").map(Number);
  const first=new Date(Date.UTC(y,m-1+n,1));
  const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  first.setUTCDate(Math.min(d,last));
  return first.toISOString().slice(0,10);
}
export function dateInZone(now: Date, zone: string) {
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get=(type:string)=>parts.find(p=>p.type===type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function validZone(zone: string) {
  try { new Intl.DateTimeFormat("en",{timeZone:zone}).format(); return true; } catch { return false; }
}
// Convert a wall-clock time to an instant. Reject nonexistent DST times.
export function zonedInstant(date: string, time: string, zone: string): number | null {
  const target=Date.parse(date+"T"+time+":00Z");
  if(!Number.isFinite(target) || !validZone(zone)) return null;
  const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  let guess=target;
  for(let i=0;i<4;i++){
    const parts=formatter.formatToParts(new Date(guess));
    const get=(type:string)=>parts.find(p=>p.type===type)!.value;
    const wall=Date.parse(`${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:00Z`);
    if(wall===target) return guess;
    guess+=target-wall;
  }
  return null;
}
export function occurrenceDate(s: Schedule, index: number): string | null {
  if(index<0 || (s.recurrence==="NONE" && index>0)) return null;
  const step=index*s.repeatInterval;
  if(s.recurrence==="MONTHLY" ? step>2412 : step*(s.recurrence==="WEEKLY"?7:1)>dayDiff(s.startDate,"2100-12-31")) return null;
  let date:string;
  if(s.recurrence==="MONTHLY") date=addMonths(s.startDate,index*s.repeatInterval);
  else date=addDays(s.startDate,index*s.repeatInterval*(s.recurrence==="WEEKLY"?7:1));
  if(date>"2100-12-31" || (s.repeatUntil && date>s.repeatUntil)) return null;
  return date;
}
// Binary search avoids walking years of daily occurrences for a single month.
export function countBefore(s: Schedule, date: string) {
  let lo=0,hi=100000;
  while(lo<hi) {
    const mid=Math.floor((lo+hi)/2), d=occurrenceDate(s,mid);
    if(d && d<date) lo=mid+1; else hi=mid;
  }
  return lo;
}
export function occurrenceDates(s: Schedule, from: string, to: string) {
  const offset=dayDiff(s.startDate,s.dueDate);
  const first=countBefore(s,addDays(from,-offset));
  const result:string[]=[];
  for(let i=first;i<100000;i++){
    const d=occurrenceDate(s,i);
    if(!d || d>to) break;
    result.push(d);
  }
  return result;
}
export function isOccurrence(s: Schedule, date: string) {
  const i=countBefore(s,date);
  return occurrenceDate(s,i)===date;
}
export function taskColor(category: string, color: string | null) {
  return color || categories.find(c=>c[0]===category)?.[3] || "#36B88A";
}
