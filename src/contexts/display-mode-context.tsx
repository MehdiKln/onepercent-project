"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type DisplayMode = "rr" | "pnl" | "pnlDollar";

interface DisplayModeContextType {
  displayMode: DisplayMode;
  toggleDisplayMode: () => void;
  setDisplayMode: (mode: DisplayMode) => void;
}

const DisplayModeContext = createContext<DisplayModeContextType | null>(null);

export function DisplayModeProvider({ children }: { children: ReactNode }) {
  const [displayMode, setDisplayModeState] = useState<DisplayMode>("rr");

  // Load setting from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("journal-display-mode") as DisplayMode | null;
    if (saved === "pnl" || saved === "rr" || saved === "pnlDollar") {
      setDisplayModeState(saved);
    }
  }, []);

  const toggleDisplayMode = () => {
    setDisplayModeState((prev) => {
      const newValue = prev === "rr" ? "pnl" : "rr";
      localStorage.setItem("journal-display-mode", newValue);
      return newValue;
    });
  };

  const setDisplayMode = (mode: DisplayMode) => {
    setDisplayModeState(mode);
    localStorage.setItem("journal-display-mode", mode);
  };

  return (
    <DisplayModeContext.Provider
      value={{
        displayMode,
        toggleDisplayMode,
        setDisplayMode,
      }}
    >
      {children}
    </DisplayModeContext.Provider>
  );
}

export function useDisplayMode() {
  const context = useContext(DisplayModeContext);
  if (!context) {
    throw new Error("useDisplayMode must be used within a DisplayModeProvider");
  }
  return context;
}
