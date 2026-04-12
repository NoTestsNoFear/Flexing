"use client";

import { PostModalProvider } from "@/context/PostModalContext";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PostModalProvider>
      {children}
    </PostModalProvider>
  );
}
