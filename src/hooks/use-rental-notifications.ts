"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { isDemoUserId } from "@/lib/demo/demo-data";

type Notice = {
  id: string;
  message: string;
  bookingId: string;
  read: boolean;
  createdAt: string;
};

export function useRentalNotifications() {
  const userId = useAuthStore((state) => state.user?.uid);
  const client = useQueryClient();
  const key = ["rental-notifications", userId];
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(userId && !isDemoUserId(userId)),
    refetchInterval: 60_000,
    queryFn: async (): Promise<Notice[]> => {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error("Notifications could not be loaded.");
      return (await response.json()).notifications;
    },
  });
  async function markRead(id: string) {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) throw new Error("Notification could not be updated.");
    client.setQueryData<Notice[]>(key, (old) =>
      old?.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
    void client.invalidateQueries({ queryKey: key });
  }
  return {
    notices: query.isError ? [] : (query.data ?? []),
    error: query.error,
    markRead,
  };
}
