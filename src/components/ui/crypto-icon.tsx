"use client";

import { cn } from "@/lib/utils";

interface CryptoIconProps {
  symbol: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

// Map of special symbols to their CoinGecko IDs
const coinGeckoIds: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  HYPE: "hyperliquid",
  BNB: "binancecoin",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  DOT: "polkadot",
  MATIC: "matic-network",
  LINK: "chainlink",
  AVAX: "avalanche-2",
  ATOM: "cosmos",
  UNI: "uniswap",
  LTC: "litecoin",
  ARB: "arbitrum",
  OP: "optimism",
  APT: "aptos",
  SUI: "sui",
  SEI: "sei-network",
  INJ: "injective-protocol",
  TIA: "celestia",
  NEAR: "near",
  FTM: "fantom",
  AAVE: "aave",
  MKR: "maker",
  CRV: "curve-dao-token",
  LDO: "lido-dao",
  RNDR: "render-token",
  FET: "fetch-ai",
  WIF: "dogwifcoin",
  PEPE: "pepe",
  SHIB: "shiba-inu",
  BONK: "bonk",
  JUP: "jupiter-exchange-solana",
  PYTH: "pyth-network",
  JTO: "jito-governance-token",
  WLD: "worldcoin-wld",
  STRK: "starknet",
  MANTA: "manta-network",
  DYM: "dymension",
  PENDLE: "pendle",
  ENA: "ethena",
  PUMP: "pumpbtc",
};

export function CryptoIcon({ symbol, size = "md", className }: CryptoIconProps) {
  // Clean the symbol (remove -PERP, /USD, etc.)
  const cleanSymbol = symbol
    .replace(/-PERP$/i, "")
    .replace(/\/.*$/, "")
    .replace(/-.*$/, "")
    .toUpperCase();

  // Use local icon for HYPE (Hyperliquid)
  if (cleanSymbol === "HYPE") {
    return (
      <img
        src="/hyperliquid.png"
        alt="HYPE"
        className={cn("rounded-full object-cover", sizeClasses[size], className)}
      />
    );
  }

  // Use direct CoinGecko URL for PUMP (pump.fun)
  if (cleanSymbol === "PUMP") {
    return (
      <img
        src="https://coin-images.coingecko.com/coins/images/67164/small/pump.jpg"
        alt="PUMP"
        className={cn("rounded-full object-cover", sizeClasses[size], className)}
      />
    );
  }

  // Get CoinGecko ID or use lowercase symbol as fallback
  const coinGeckoId = coinGeckoIds[cleanSymbol] || cleanSymbol.toLowerCase();

  // Use CoinGecko CDN for icons
  const imageUrl = `https://assets.coingecko.com/coins/images/1/small/${coinGeckoId}.png`;
  // Fallback to cryptocurrency-icons repository
  const fallbackUrl = `https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/32/color/${cleanSymbol.toLowerCase()}.png`;
  // Second fallback to CoinGecko search by symbol
  const fallbackUrl2 = `https://assets.coingecko.com/coins/images/4128/small/${cleanSymbol.toLowerCase()}.png`;

  return (
    <img
      src={`https://coin-images.coingecko.com/coins/images/${getCoinGeckoImageId(cleanSymbol)}/small/${coinGeckoId}.png`}
      alt={cleanSymbol}
      className={cn("rounded-full object-cover", sizeClasses[size], className)}
      onError={(e) => {
        const target = e.target as HTMLImageElement;
        if (!target.dataset.fallback) {
          target.dataset.fallback = "1";
          target.src = fallbackUrl;
        } else if (target.dataset.fallback === "1") {
          target.dataset.fallback = "2";
          target.src = fallbackUrl2;
        }
      }}
    />
  );
}

// CoinGecko image IDs for common coins
function getCoinGeckoImageId(symbol: string): string {
  const imageIds: Record<string, string> = {
    BTC: "1",
    ETH: "279",
    SOL: "4128",
    BNB: "825",
    XRP: "44",
    ADA: "975",
    DOGE: "5",
    DOT: "12171",
    MATIC: "4713",
    LINK: "877",
    AVAX: "12559",
    ATOM: "1481",
    UNI: "12504",
    LTC: "2",
    ARB: "16547",
    OP: "25244",
    APT: "26455",
    SUI: "26375",
    SEI: "28205",
    INJ: "12882",
    TIA: "22861",
    NEAR: "10365",
    FTM: "4001",
    AAVE: "12645",
    MKR: "1364",
    CRV: "12124",
    LDO: "13573",
    RNDR: "11636",
    FET: "5681",
    WIF: "33566",
    PEPE: "29850",
    SHIB: "11939",
    BONK: "28600",
    JUP: "29210",
    PYTH: "28177",
    JTO: "33228",
    WLD: "31069",
    STRK: "26997",
    MANTA: "30959",
    DYM: "33457",
    PENDLE: "15069",
    ENA: "36085",
    PUMP: "39498",
  };
  return imageIds[symbol] || "1";
}
