"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export function useNotificationCount(userId: string | undefined) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();

  const fetchCount = useCallback(() => {
    if (!userId) return;
    fetch("/api/notifications/unread-count")
      .then((res) => {
        if (res.ok) return res.json();
      })
      .then((json) => {
        if (json) setCount(json.data.count);
      })
      .catch(() => {
        // Silently fail — badge is non-critical
      });
  }, [userId]);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `target_profile_id=eq.${userId}`,
        },
        () => {
          fetchCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchCount]);

  return { count, refetch: fetchCount };
}
