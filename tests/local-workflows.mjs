// Run only against a disposable local database and server. See docs/agrivision-audit.md.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';

const base = new URL(process.env.AGRIVISION_TEST_BASE_URL || 'http://localhost:3101');
if (process.env.AGRIVISION_DISPOSABLE_TEST !== '1' || !['localhost', '127.0.0.1'].includes(base.hostname) || base.port !== '3101') {
  throw new Error('Requires an explicitly opted-in disposable server on localhost:3101.');
}

function client() {
  const cookies = new Map();
  return async (path, { method = 'GET', body, form, status = 200 } = {}) => {
    const headers = { cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join('; '), origin: base.origin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (form) { headers['content-type'] = 'application/x-www-form-urlencoded'; headers['X-Auth-Return-Redirect'] = '1'; }
    const response = await fetch(new URL(path, base), { method, headers, body: form ? new URLSearchParams(form) : body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      if (index >= 0) cookies.set(pair.slice(0,index), pair.slice(index+1));
    }
    const data = await response.json().catch(() => ({}));
    assert.ok((Array.isArray(status) ? status : [status]).includes(response.status), `${method} ${path}: ${response.status} ${JSON.stringify(data).slice(0,350)}`);
    return data;
  };
}

const anonymous = client();
await anonymous('/api/farms', {status:401});
const run = randomUUID();
async function account(label) {
  const request = client();
  const email = `${label}-${run}@example.test`;
  const password = 'Disposable-test-password-42';
  await request('/api/auth/register', {method:'POST', body:{name:label,email,password},status:201});
  await request('/api/auth/register', {method:'POST', body:{name:label,email,password},status:409});
  const {csrfToken} = await request('/api/auth/csrf');
  await request('/api/auth/callback/credentials', {method:'POST',form:{csrfToken,email,password,callbackUrl:base.origin+'/dashboard'}});
  assert.ok((await request('/api/auth/session')).user?.id, 'Session must identify the registered user');
  return request;
}
const owner = await account('owner');
const farmer = await account('farmer');
const farmData = {requestKey:randomUUID(),name:'Audit field',location:'Mudenur, Karnataka',boundary:[[14.6,75.7],[14.6,75.701],[14.601,75.701],[14.601,75.7]],soilType:'Loam',waterSource:'Rainwater, Borewell',irrigationDetails:'Drip lines',surveyMethod:'manual'};
const {farm} = await owner('/api/farms',{method:'POST',body:farmData,status:201});
assert.ok(farm.area > 0 && farm.perimeterMeters > 0);
assert.equal((await owner('/api/farms',{method:'POST',body:farmData})).farm.id,farm.id);
await farmer(`/api/farms/${farm.id}`,{method:'DELETE',status:404});
await owner(`/api/farms/${farm.id}`,{method:'PATCH',body:{name:'Updated field',location:'Mudenur',soilType:'Loam',waterSource:'Rainwater',irrigationDetails:'Drip'}});
assert.equal((await owner('/api/farms')).farms[0].name,'Updated field');
const {crop} = await owner('/api/crops',{method:'POST',status:201,body:{farmId:farm.id,name:'Paddy',sowingDate:'2026-06-01',lifecycleType:'ANNUAL',growthStage:'Vegetative',area:0.1,waterNeed:'High'}});
assert.ok(crop.id);
await farmer(`/api/crops/${crop.id}`,{method:'PATCH',status:404,body:{name:'Unauthorized'}});
await owner(`/api/crops/${crop.id}`,{method:'PATCH',body:{name:'Updated paddy',area:0.2}});
await owner(`/api/crops/${crop.id}`,{method:'PATCH',status:400,body:{area:99999}});
assert.equal((await owner('/api/crops')).crops[0].name,'Updated paddy');
const prefs = {disease:false,weather:true,irrigation:true,harvest:false,taskReminders:true};
await owner('/api/users/me/notification-preferences',{method:'PATCH',body:prefs});
assert.deepEqual((await owner('/api/users/me/notification-preferences')).preferences,prefs);
await owner('/api/feedback',{method:'POST',status:201,body:{type:'ISSUE',description:'Disposable integration feedback'}});
await owner('/api/feedback',{status:403});
const jpeg = 'data:image/jpeg;base64,' + (await sharp({create:{width:2,height:2,channels:3,background:'green'}}).jpeg().toBuffer()).toString('base64');
const equipment = {name:'Audit tractor',category:'TRACTOR',description:'Test listing',condition:'Good',images:[jpeg],village:'Mudenur',town:'Ranebennur',district:'Haveri',state:'Karnataka',contactPhone:'+919876543210',operatorAvailable:true,transportationAvailable:false,additionalCharges:0,conditions:'',available:true,workingStart:540,workingEnd:1020,prices:[{unit:'HOUR',amount:500},{unit:'DAY',amount:3000},{unit:'ACRE',amount:800}]};
await owner('/api/rentals',{method:'POST',status:400,body:{action:'equipment',data:{...equipment,images:['data:image/jpeg;base64,/9j/2Q==']}}});
const {id} = await owner('/api/rentals',{method:'POST',status:201,body:{action:'equipment',data:equipment}});
assert.equal((await farmer('/api/rentals?state=Karnataka')).items.length,1);
assert.equal((await farmer(`/api/rentals?id=${id}`)).contactPhone,undefined);
await farmer('/api/rentals',{method:'PATCH',status:403,body:{action:'availability',id,available:false}});
await owner('/api/rentals',{method:'PATCH',body:{action:'availability',id,available:false}});
assert.equal((await farmer(`/api/rentals?id=${id}`)).item.available,false);
await owner('/api/rentals',{method:'PATCH',body:{action:'availability',id,available:true}});
const date = new Date(Date.now()+7*86400000).toISOString().slice(0,10);
const bookingData = {requestKey:randomUUID(),equipmentId:id,date,start:600,end:720,unit:'HOUR',quantity:2,location:'Mudenur'};
const {booking} = await farmer('/api/rentals',{method:'POST',status:201,body:{action:'booking',data:bookingData}});
assert.equal(booking.status,'PENDING');
assert.equal(Number(booking.estimatedPrice),1000);
assert.equal((await farmer('/api/rentals',{method:'POST',status:201,body:{action:'booking',data:bookingData}})).booking.id,booking.id);
await farmer('/api/rentals',{method:'PATCH',status:403,body:{action:'status',id:booking.id,status:'CONFIRMED'}});
const second = await farmer('/api/rentals',{method:'POST',status:201,body:{action:'booking',data:{...bookingData,requestKey:randomUUID()}}});
const confirmations = await Promise.all([booking.id, second.booking.id].map(id =>
  owner('/api/rentals',{method:'PATCH',status:[200,409],body:{action:'status',id,status:'CONFIRMED'}})));
assert.equal(confirmations.filter(result => result.ok).length,1, 'Only one overlapping request may be confirmed');
const winner = confirmations[0].ok ? booking.id : second.booking.id;
const loser = winner === booking.id ? second.booking.id : booking.id;
await owner('/api/rentals',{method:'PATCH',body:{action:'status',id:loser,status:'REJECTED'}});
assert.ok((await farmer('/api/rentals?mode=bookings')).notifications.length);
await farmer('/api/rentals',{method:'PATCH',body:{action:'status',id:winner,status:'CANCELLED'}});
await owner('/api/rentals',{method:'PATCH',body:{action:'block',id,date,start:600,end:720}});
await owner('/api/rentals',{method:'PATCH',body:{action:'unblock',id,date,start:600,end:720}});
await owner(`/api/rentals?id=${id}`,{method:'DELETE'});
await owner(`/api/farms/${farm.id}`,{method:'DELETE'});
await anonymous('/api/weather?lat=999&lng=0',{status:400});
const resetEmail = `reset-${run}@example.test`;
await anonymous('/api/auth/register',{method:'POST',status:201,body:{name:'Reset test',email:resetEmail,password:'Disposable-test-password-42'}});
const reset = await anonymous('/api/auth/forgot-password',{method:'POST',body:{email:resetEmail}});
assert.ok(reset.devResetUrl, 'Run this test with development email delivery disabled');
const token = new URL(reset.devResetUrl).searchParams.get('token');
await anonymous('/api/auth/reset-password',{method:'POST',body:{token,password:'New-disposable-password-42'}});
await anonymous('/api/auth/reset-password',{method:'POST',status:400,body:{token,password:'New-disposable-password-42'}});
console.log('Local account, farm, crop, equipment, booking, permissions and weather validation workflows passed.');
