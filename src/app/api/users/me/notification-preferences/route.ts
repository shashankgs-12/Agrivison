import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { defaultNotificationPreferences, notificationPreferencesSchema } from "@/lib/notifications/preferences";

export async function GET() {
  const id = (await auth())?.user?.id;
  if (!id) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (isDemoUserId(id)) return Response.json({ preferences: defaultNotificationPreferences });
  try {
    const user = await prisma.user.findUnique({ where: { id }, select: { isActive: true, notificationPreferences: true } });
    if (!user?.isActive) return Response.json({ error: "Account unavailable." }, { status: 403 });
    const parsed = notificationPreferencesSchema.safeParse(user.notificationPreferences);
    return Response.json({ preferences: parsed.success ? parsed.data : defaultNotificationPreferences });
  } catch { return Response.json({ error: "Preferences could not be loaded." }, { status: 500 }); }
}

export async function PATCH(request: Request) {
  const id = (await auth())?.user?.id;
  if (!id) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (isDemoUserId(id)) return Response.json({ error: "The live demo is read-only." }, { status: 403 });
  const parsed = notificationPreferencesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid preferences." }, { status: 400 });
  try {
    const result = await prisma.user.updateMany({ where: { id, isActive: true }, data: { notificationPreferences: parsed.data } });
    if (!result.count) return Response.json({ error: "Account unavailable." }, { status: 403 });
    return Response.json({ preferences: parsed.data });
  } catch { return Response.json({ error: "Preferences could not be saved." }, { status: 500 }); }
}
