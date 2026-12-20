import test from "node:test";
import assert from "node:assert/strict";
import { addDays, addMonths, countBefore, dateInZone, isOccurrence, occurrenceDates, occurrenceDate, validDate, zonedInstant } from "../src/lib/calendar/schedule.ts";

const schedule={startDate:"2026-01-31",dueDate:"2026-01-31",startTime:"09:00",endTime:"10:00",timeZone:"Asia/Kolkata",recurrence:"MONTHLY",repeatInterval:1,repeatUntil:null};
test("validates civil dates and clamps monthly repeats without drifting",()=>{
  assert.equal(validDate("2026-02-30"),false);
  assert.equal(validDate("2028-02-29"),true);
  assert.equal(addMonths("2026-01-31",1),"2026-02-28");
  assert.equal(occurrenceDate(schedule,2),"2026-03-31");
  assert.equal(isOccurrence(schedule,"2026-03-28"),false);
  assert.equal(isOccurrence(schedule,"2026-03-31"),true);
});
test("recurrence bounds, intervals and overlapping multi-day tasks",()=>{
  const weekly={...schedule,startDate:"2026-01-01",dueDate:"2026-01-03",recurrence:"WEEKLY",repeatInterval:2,repeatUntil:"2026-02-01"};
  assert.deepEqual(occurrenceDates(weekly,"2026-01-16","2026-02-28"),["2026-01-15","2026-01-29"]);
  assert.equal(countBefore(weekly,"2026-02-02"),3);
  assert.equal(occurrenceDate(weekly,3),null);
  assert.deepEqual(occurrenceDates({...weekly,recurrence:"NONE",repeatUntil:null},"2026-01-01","2026-02-01"),["2026-01-01"]);
  assert.equal(addDays("2028-02-28",1),"2028-02-29");
});
test("converts local time and rejects nonexistent daylight-saving times",()=>{
  assert.equal(new Date(zonedInstant("2026-01-01","09:00","Asia/Kolkata")).toISOString(),"2026-01-01T03:30:00.000Z");
  assert.equal(zonedInstant("2026-03-08","02:30","America/New_York"),null);
  assert.equal(dateInZone(new Date("2026-01-01T20:00:00Z"),"Asia/Kolkata"),"2026-01-02");
});
