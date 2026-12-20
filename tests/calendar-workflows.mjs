import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const base=new URL(process.env.CALENDAR_TEST_URL||"http://localhost:3101");
if(process.env.CALENDAR_DISPOSABLE_TEST!=="1" || !["localhost","127.0.0.1"].includes(base.hostname) || base.port!=="3101")
  throw new Error("Use the isolated calendar test server on localhost:3101.");
function client() {
  const cookies=new Map();
  return async(path,{method="GET",body,form,status=200}={})=>{
    const headers={cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join("; "),origin:base.origin};
    if(body!==undefined) headers["content-type"]="application/json";
    if(form) {headers["content-type"]="application/x-www-form-urlencoded";headers["X-Auth-Return-Redirect"]="1";}
    const r=await fetch(new URL(path,base),{method,headers,body:form?new URLSearchParams(form):body===undefined?undefined:JSON.stringify(body),redirect:"manual"});
    for(const cookie of r.headers.getSetCookie()) {const pair=cookie.split(";")[0], i=pair.indexOf("=");if(i>=0) cookies.set(pair.slice(0,i),pair.slice(i+1));}
    const data=await r.json().catch(()=>({}));
    assert.ok((Array.isArray(status)?status:[status]).includes(r.status),`${method} ${path}: ${r.status} ${JSON.stringify(data).slice(0,250)}`);
    return data;
  };
}
async function account() {
  const request=client(),email=`calendar-${randomUUID()}@example.test`,password="Calendar-test-password-42";
  await request("/api/auth/register",{method:"POST",body:{name:"Calendar test",email,password},status:201});
  const {csrfToken}=await request("/api/auth/csrf");
  await request("/api/auth/callback/credentials",{method:"POST",form:{csrfToken,email,password,callbackUrl:base.origin+"/calendar"}});
  assert.ok((await request("/api/auth/session")).user?.id);
  return request;
}
await client()("/api/calendar?from=2026-01-01&to=2026-01-31",{status:401});
const owner=await account(),other=await account();
const image="data:image/jpeg;base64,"+(await sharp({create:{width:2,height:2,channels:3,background:"green"}}).jpeg().toBuffer()).toString("base64");
const equipment={name:"Test tractor",category:"TRACTOR",description:"Test",condition:"Good",images:[image],village:"Mudenur",town:"Ranebennur",district:"Haveri",state:"Karnataka",contactPhone:"+919876543210",operatorAvailable:false,transportationAvailable:false,additionalCharges:0,conditions:"",available:true,workingStart:540,workingEnd:1020,prices:[{unit:"HOUR",amount:500}]};
const {id:equipmentId}=await owner("/api/rentals",{method:"POST",body:{action:"equipment",data:equipment},status:201});
await other("/api/rentals",{method:"PATCH",body:{action:"availability",id:equipmentId,available:false},status:403});
for(const available of [false,true]) {
  await owner("/api/rentals",{method:"PATCH",body:{action:"availability",id:equipmentId,available}});
  assert.equal((await other(`/api/rentals?id=${equipmentId}`)).item.available,available);
}
const farmData={requestKey:randomUUID(),name:"Calendar field",location:"Karnataka",boundary:[[14.6,75.7],[14.6,75.701],[14.601,75.701],[14.601,75.7]],soilType:"Loam",waterSource:"Rainwater",irrigationDetails:"",surveyMethod:"manual"};
const {farm}=await owner("/api/farms",{method:"POST",body:farmData,status:201});
const {crop}=await owner("/api/crops",{method:"POST",status:201,body:{farmId:farm.id,name:"Paddy",sowingDate:"2026-01-01",lifecycleType:"ANNUAL",growthStage:"Vegetative",area:1,waterNeed:"High"}});
const today=new Date().toISOString().slice(0,10);
const task={title:"Irrigation",description:"Check water",notes:"",farmId:Number(farm.id),cropId:crop.id,category:"IRRIGATION",
  startDate:today,dueDate:today,startTime:"00:00",endTime:"00:01",timeZone:"UTC",priority:"HIGH",color:"#63A8D8",
  recurrence:"DAILY",repeatInterval:1,repeatUntil:null,reminderMinutes:0};
const id=randomUUID();
await owner("/api/calendar",{method:"POST",body:{id,task},status:201});
await owner("/api/calendar",{method:"POST",body:{id,task}});
await other("/api/calendar",{method:"POST",body:{id:randomUUID(),task},status:404});
await other("/api/calendar",{method:"PATCH",body:{action:"status",id,date:today,status:"COMPLETED"},status:404});
const range=`/api/calendar?from=${today}&to=${today}&zone=UTC`;
let data=await owner(range);
assert.equal(data.events.length,1);
assert.equal(data.events[0].color,"#63A8D8");
assert.equal((await other(range)).events.length,0);
await owner("/api/calendar",{method:"PATCH",body:{action:"edit",id,task:{...task,color:"#D87570"}}});
assert.equal((await owner(range)).events[0].color,"#D87570");
await owner("/api/calendar",{method:"PATCH",body:{action:"status",id,date:today,status:"IN_PROGRESS"}});
assert.equal((await owner("/api/calendar?mode=tasks&filter=In%20progress")).events[0].status,"IN_PROGRESS");
await owner("/api/calendar",{method:"PATCH",body:{action:"status",id,date:today,status:"COMPLETED"}});
data=await owner(range);
assert.equal(data.events[0].status,"COMPLETED");
assert.equal(data.stats.completed,1);
assert.equal((await owner("/api/calendar?mode=tasks&filter=Completed")).events.length,1);
await owner("/api/calendar",{method:"PATCH",body:{action:"status",id,date:today,status:"TODO"}});
const alerts=await owner("/api/calendar/alerts");
assert.ok(alerts.alerts.some(a=>a.kind==="OVERDUE"));
const alert=alerts.alerts[0];
await other("/api/calendar/alerts",{method:"PATCH",body:{id:alert.id},status:404});
await owner("/api/calendar/alerts",{method:"PATCH",body:{id:alert.id}});
assert.ok((await owner("/api/calendar/alerts")).alerts.find(a=>a.id===alert.id).readAt);
assert.equal((await owner("/api/calendar/alerts")).alerts.length,alerts.alerts.length);
await client()("/api/calendar/cron",{status:401});
await owner("/api/calendar",{method:"POST",body:{id:randomUUID(),task:{...task,color:"bad"}},status:400});
await other(`/api/calendar?id=${id}`,{method:"DELETE",status:404});
await owner(`/api/calendar?id=${id}`,{method:"DELETE"});
assert.equal((await owner(range)).events.length,0);
await owner(`/api/farms/${farm.id}`,{method:"DELETE"});
console.log("Calendar database workflows passed.");
