"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export function useUnreadCount(userId: string | undefined) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();

  const fetchCount = useCallback(() => {
    if (!userId) return;
    fetch("/api/conversations/unread-count")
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
    if (pathname?.startsWith("/messages")) {
      return;
    }
    fetchCount();
  }, [fetchCount, pathname]);

  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`unread-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          fetchCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchCount]);

  return pathname?.startsWith("/messages") ? 0 : count;
}
