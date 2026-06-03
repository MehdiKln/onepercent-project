"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface BlofinContextType {
  isPrivateMode: boolean;
  togglePrivateMode: () => void;
  formatValue: (value: number, prefix?: string) => string;
  accountValue: number;
  isLoadingAccount: boolean;
  getCredentials: () => { apiKey: string; apiSecret: string; passphrase: string } | null;
}

const BlofinContext = createContext<BlofinContextType | null>(null);

export function BlofinProvider({ children }: { children: ReactNode }) {
  const [isPrivateMode, setIsPrivateMode] = useState(false);
  const [accountValue, setAccountValue] = useState(0);
  const [isLoadingAccount, setIsLoadingAccount] = useState(true);

  // Load privacy setting from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("blofin-private-mode");
    if (saved === "true") {
      setIsPrivateMode(true);
    }
  }, []);

  function getCredentials() {
    const apiKey = localStorage.getItem("blofin-api-key");
    const apiSecret = localStorage.getItem("blofin-api-secret");
    const passphrase = localStorage.getItem("blofin-passphrase");
    if (apiKey && apiSecret && passphrase) {
      return { apiKey, apiSecret, passphrase };
    }
    return null;
  }

  // Fetch initial account value via server-side proxy
  useEffect(() => {
    const fetchAccountValue = async () => {
      try {
        const creds = getCredentials();
        let response: Response;

        if (creds) {
          response = await fetch("/api/blofin/account", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(creds),
          });
        } else {
          response = await fetch("/api/blofin/account");
        }

        if (response.ok) {
          const data = await response.json();
          setAccountValue(data.equity || 0);
        }
      } catch (error) {
        console.error("Error fetching Blofin account value:", error);
      } finally {
        setIsLoadingAccount(false);
      }
    };

    fetchAccountValue();
  }, []);

  const togglePrivateMode = () => {
    setIsPrivateMode((prev) => {
      const newValue = !prev;
      localStorage.setItem("blofin-private-mode", String(newValue));
      return newValue;
    });
  };

  const formatValue = (value: number, prefix: string = "$") => {
    if (isPrivateMode) {
      return `${prefix}****`;
    }
    return `${prefix}${(value ?? 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <BlofinContext.Provider
      value={{
        isPrivateMode,
        togglePrivateMode,
        formatValue,
        accountValue,
        isLoadingAccount,
        getCredentials,
      }}
    >
      {children}
    </BlofinContext.Provider>
  );
}

export function useBlofin() {
  const context = useContext(BlofinContext);
  if (!context) {
    throw new Error("useBlofin must be used within a BlofinProvider");
  }
  return context;
}
