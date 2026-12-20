import { config } from "dotenv";
import pg from "pg";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";

config({path:".env.local",quiet:true});
config({path:".env",quiet:true});
if(process.env.CALENDAR_CREATE_TEST_DATABASE!=="1") throw new Error("Explicit local test database opt-in required.");
const base=new URL(process.env.DATABASE_URL||"");
if(!["localhost","127.0.0.1"].includes(base.hostname)) throw new Error("Tests require a local PostgreSQL server.");
await new Promise((resolve,reject)=>{
  const probe=createServer();
  probe.once("error",()=>reject(new Error("Port 3101 is already in use.")));
  probe.listen(3101,"localhost",()=>probe.close(resolve));
});
const name="calendar_test_"+randomUUID().replaceAll("-","");
const url=new URL(base);url.pathname="/"+name;
const admin=new pg.Client({connectionString:base.toString()});
await admin.connect();
let created=false, server;
let logs="";
try {
  await admin.query(`CREATE DATABASE "${name}"`);
  created=true;
  const env={...process.env,DATABASE_URL:url.toString(),DATABASE_URL_UNPOOLED:url.toString(),
    AUTH_URL:"http://localhost:3101",NEXTAUTH_URL:"http://localhost:3101",AUTH_TRUST_HOST:"true",
    CALENDAR_DISPOSABLE_TEST:"1",CALENDAR_TEST_URL:"http://localhost:3101"};
  const migrate=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env,encoding:"utf8",timeout:120000});
  if(migrate.status!==0) throw new Error("Migration failed: "+(migrate.stderr||migrate.error?.message||"unknown error"));
  server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--port","3101"],{env,stdio:["ignore","pipe","pipe"]});
  const capture=chunk=>{logs=(logs+chunk.toString()).slice(-12000);};
  server.stdout.on("data",capture);server.stderr.on("data",capture);
  let ready=false;
  for(let i=0;i<120;i++) {
    if(server.exitCode!==null) break;
    try {const r=await fetch("http://localhost:3101/login");if(r.ok){ready=true;break;}} catch {}
    await new Promise(r=>setTimeout(r,1000));
  }
  if(!ready) throw new Error("Test server did not start. "+logs);
  const test=spawnSync(process.execPath,["tests/calendar-workflows.mjs"],{env,encoding:"utf8",timeout:180000});
  if(test.status!==0) throw new Error((test.stderr||test.error?.message||"Test failed")+"\nServer log:\n"+logs);
  process.stdout.write(test.stdout);
} finally {
  if(server?.pid && server.exitCode===null) {
    if(process.platform==="win32") spawnSync("taskkill",["/PID",String(server.pid),"/T","/F"],{stdio:"ignore"});
    else server.kill("SIGTERM");
  }
  if(created) {
    // Only the uniquely named database created by this process is removed.
    await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
  }
  await admin.end();
}
