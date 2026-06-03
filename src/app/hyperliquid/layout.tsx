"use client";

import { HyperliquidProvider } from "@/contexts/hyperliquid-context";

export default function HyperliquidLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <HyperliquidProvider>
      {children}
    </HyperliquidProvider>
  );
}
