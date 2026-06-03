"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface HyperliquidContextType {
  isPrivateMode: boolean;
  togglePrivateMode: () => void;
  formatValue: (value: number, prefix?: string) => string;
  accountValue: number;
  isLoadingAccount: boolean;
}

const HyperliquidContext = createContext<HyperliquidContextType | null>(null);

const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

export function HyperliquidProvider({ children }: { children: ReactNode }) {
  const [isPrivateMode, setIsPrivateMode] = useState(false);
  const [accountValue, setAccountValue] = useState(0);
  const [isLoadingAccount, setIsLoadingAccount] = useState(true);

  // Load privacy setting from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("hyperliquid-private-mode");
    if (saved === "true") {
      setIsPrivateMode(true);
    }
  }, []);

  // Fetch initial account value
  useEffect(() => {
    const fetchAccountValue = async () => {
      try {
        const response = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "clearinghouseState",
            user: DEFAULT_WALLET,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const value = parseFloat(data?.marginSummary?.accountValue || "0");
          setAccountValue(value);
        }
      } catch (error) {
        console.error("Error fetching account value:", error);
      } finally {
        setIsLoadingAccount(false);
      }
    };

    fetchAccountValue();
  }, []);

  const togglePrivateMode = () => {
    setIsPrivateMode((prev) => {
      const newValue = !prev;
      localStorage.setItem("hyperliquid-private-mode", String(newValue));
      return newValue;
    });
  };

  const formatValue = (value: number, prefix: string = "$") => {
    if (isPrivateMode) {
      return `${prefix}****`;
    }
    return `${prefix}${value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <HyperliquidContext.Provider
      value={{
        isPrivateMode,
        togglePrivateMode,
        formatValue,
        accountValue,
        isLoadingAccount,
      }}
    >
      {children}
    </HyperliquidContext.Provider>
  );
}

export function useHyperliquid() {
  const context = useContext(HyperliquidContext);
  if (!context) {
    throw new Error("useHyperliquid must be used within a HyperliquidProvider");
  }
  return context;
}
