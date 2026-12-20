import { z } from "zod";
import { EquipmentCategory, RentalUnit } from "@prisma/client";

export const categories = Object.values(EquipmentCategory);
export const units = Object.values(RentalUnit);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === s;
});
const minute = z.number().int().min(0).max(1440);
export const interval = z.object({ start: minute, end: minute }).refine(v => v.end > v.start, "End must follow start");
export const equipmentSchema = z.object({
  name: z.string().trim().min(2).max(120), category: z.enum(EquipmentCategory),
  otherName: z.string().trim().max(120).optional(),
  description: z.string().trim().min(1).max(3000), condition: z.string().trim().min(1).max(80),
  images: z.array(z.string().max(350000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/).refine(s => {
    const b = Buffer.from(s.split(",")[1], "base64");
    return b.length >= 4 && b[0] === 255 && b[1] === 216 && b[b.length-2] === 255 && b[b.length-1] === 217;
  })).min(1).max(3),
  village: z.string().trim().min(1).max(100), town: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100), state: z.string().trim().min(1).max(100),
  contactPhone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  operatorAvailable: z.boolean(), transportationAvailable: z.boolean(),
  additionalCharges: z.number().min(0).max(1000000), conditions: z.string().trim().max(2000),
  available: z.boolean(), workingStart: minute, workingEnd: minute,
  prices: z.array(z.object({ unit: z.enum(RentalUnit), amount: z.number().positive().max(10000000) })).min(1).max(3)
}).refine(v => v.workingEnd > v.workingStart && new Set(v.prices.map(p=>p.unit)).size === v.prices.length && (v.latitude == null) === (v.longitude == null) && (v.category !== "OTHER" || !!v.otherName), "Check working hours, category name and pricing methods");
export const bookingSchema = z.object({
  requestKey: z.string().uuid(), equipmentId: z.string().min(1), date: dateSchema,
  start: minute, end: minute, unit: z.enum(RentalUnit), quantity: z.number().positive().max(10000),
  location: z.string().trim().min(1).max(500), notes: z.string().trim().max(2000).optional()
}).refine(v => v.end > v.start, "End must follow start");
export function estimate(unit: RentalUnit, start: number, end: number, quantity: number, price: number, charges: number) {
  const units = unit === "HOUR" ? (end-start)/60 : unit === "DAY" ? 1 : quantity;
  return Math.round((units*price+charges)*100)/100;
}
export function today() { return new Date().toISOString().slice(0,10); }
