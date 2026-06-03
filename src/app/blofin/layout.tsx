"use client";

import { BlofinProvider } from "@/contexts/blofin-context";

export default function BlofinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BlofinProvider>
      {children}
    </BlofinProvider>
  );
}
