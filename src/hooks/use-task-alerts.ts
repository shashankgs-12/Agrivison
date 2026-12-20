"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { isDemoUserId } from "@/lib/demo/demo-data";
import { calendarApi } from "@/components/calendar/shared";
type Alert={id:string;date:string;kind:string;readAt:string|null;createdAt:string;taskId:string;task:{title:string}};
export function useTaskAlerts() {
  const userId=useAuthStore(s=>s.user?.uid);
  const client=useQueryClient();
  const key=["task-alerts",userId];
  const query=useQuery({queryKey:key,enabled:Boolean(userId&&!isDemoUserId(userId)),refetchInterval:60000,staleTime:30000,
    queryFn:({signal})=>calendarApi<{alerts:Alert[]}>("/alerts","GET",undefined,signal)});
  async function markRead(id:string) {
    await calendarApi("/alerts","PATCH",{id});
    await client.invalidateQueries({queryKey:key});
  }
  return {alerts:query.data?.alerts||[],error:query.error,markRead};
}
