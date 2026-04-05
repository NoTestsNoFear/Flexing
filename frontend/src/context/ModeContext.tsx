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
  const [mode, setModeState] = useState<Mode>("human");

  const applyMode = useCallback((m: Mode) => {
    document.documentElement.setAttribute("data-mode", m);
  }, []);

  // On mount, read from localStorage if available
  useEffect(() => {
    const stored = localStorage.getItem("marketplace-mode") as Mode | null;
    if (stored === "agent" || stored === "human") {
      setModeState(stored);
      applyMode(stored);
    } else {
      applyMode("human");
    }
  }, [applyMode]);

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
