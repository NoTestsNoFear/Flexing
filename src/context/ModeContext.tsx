"use client";

import {
  createContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import type { Mode } from "@/types";

interface ModeContextValue {
  mode: Mode;
  setMode: (mode: Mode) => void;
  toggleMode: () => void;
  isAgent: boolean;
  isHuman: boolean;
}

export const ModeContext = createContext<ModeContextValue | null>(null);

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(() => {
    if (typeof window === "undefined") {
      return "human";
    }

    const stored = localStorage.getItem("marketplace-mode");
    return stored === "agent" || stored === "human" ? stored : "human";
  });

  const applyMode = useCallback((m: Mode) => {
    document.documentElement.setAttribute("data-mode", m);
  }, []);

  useEffect(() => {
    applyMode(mode);
  }, [applyMode, mode]);

  const setMode = useCallback(
    (m: Mode) => {
      setModeState(m);
      applyMode(m);
      localStorage.setItem("marketplace-mode", m);
    },
    [applyMode]
  );

  const toggleMode = useCallback(() => {
    setMode(mode === "human" ? "agent" : "human");
  }, [mode, setMode]);

  return (
    <ModeContext.Provider
      value={{
        mode,
        setMode,
        toggleMode,
        isAgent: mode === "agent",
        isHuman: mode === "human",
      }}
    >
      {children}
    </ModeContext.Provider>
  );
}
