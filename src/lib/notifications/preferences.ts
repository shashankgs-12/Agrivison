import { z } from "zod";

export const notificationPreferencesSchema = z.object({
  disease: z.boolean(), weather: z.boolean(), irrigation: z.boolean(), harvest: z.boolean(),
  taskReminders: z.boolean().default(true),
});
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;
export const defaultNotificationPreferences: NotificationPreferences = {
  disease: true, weather: true, irrigation: true, harvest: true, taskReminders: true,
};
