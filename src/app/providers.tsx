"use client";

import { ModeProvider } from "@/context/ModeContext";
import { PostModalProvider } from "@/context/PostModalContext";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ModeProvider>
      <PostModalProvider>
        {children}
      </PostModalProvider>
    </ModeProvider>
  );
}
