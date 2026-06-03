const HYPERLIQUID_API_URL = "https://api.hyperliquid.xyz/info";
const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

// Candlestick data from Hyperliquid API
export interface HyperliquidCandle {
  t: number;   // open timestamp millis
  T: number;   // close timestamp millis
  s: string;   // coin
  i: string;   // interval
  o: string;   // open price
  c: string;   // close price
  h: string;   // high price
  l: string;   // low price
  v: string;   // volume
  n: number;   // number of trades
}

export interface CandlestickData {
  t: number;  // timestamp
  o: number;  // open
  h: number;  // high
  l: number;  // low
  c: number;  // close
  v: number;  // volume
}

export interface HyperliquidFill {
  coin: string;
  px: string;
  sz: string;
  side: string;
  time: number;
  startPosition: string;
  dir: string;
  closedPnl: string;
  hash: string;
  oid: number;
  crossed: boolean;
  fee: string;
  tid: number;
  liquidation?: {
    liqPx: string;
  };
}

export interface HyperliquidPosition {
  coin: string;
  entryPx: string;
  leverage: {
    type: string;
    value: number;
  };
  liquidationPx: string;
  marginUsed: string;
  positionValue: string;
  returnOnEquity: string;
  szi: string;
  unrealizedPnl: string;
  cumFunding: {
    allTime: string;
    sinceOpen: string;
  };
}

export async function fetchUserFills(
  wallet: string = DEFAULT_WALLET
): Promise<HyperliquidFill[]> {
  try {
    const response = await fetch(HYPERLIQUID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "userFills",
        user: wallet,
      }),
    });

    if (!response.ok) {
      throw new Error(`Hyperliquid API error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching Hyperliquid fills:", error);
    throw error;
  }
}

export async function fetchUserPositions(
  wallet: string = DEFAULT_WALLET
): Promise<{ assetPositions: { position: HyperliquidPosition }[] }> {
  try {
    const response = await fetch(HYPERLIQUID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "clearinghouseState",
        user: wallet,
      }),
    });

    if (!response.ok) {
      throw new Error(`Hyperliquid API error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching Hyperliquid positions:", error);
    throw error;
  }
}

export function mapFillToTrade(fill: HyperliquidFill) {
  const direction = fill.side === "B" ? "Long" : "Short";
  const pnl = parseFloat(fill.closedPnl);

  return {
    portfolio: "hyperliquid" as const,
    ticker: fill.coin,
    date: new Date(fill.time),
    dayOfWeek: new Date(fill.time).toLocaleDateString("en-US", { weekday: "long" }),
    session: "RTH" as const, // Default, can be updated manually
    direction,
    entryPrice: parseFloat(fill.px),
    exitPrice: parseFloat(fill.px),
    positionSize: Math.abs(parseFloat(fill.sz)),
    pnlDollar: pnl,
    pnlPercent: null, // Would need entry price to calculate
    result: pnl > 0 ? "Win" : pnl < 0 ? "Loss" : "Breakeven",
    emotions: "[]",
    externalId: `hl_${fill.tid}`,
    liquidationPrice: fill.liquidation ? parseFloat(fill.liquidation.liqPx) : null,
    funding: parseFloat(fill.fee) * -1, // Fees are negative
  };
}

// Calculate volume-weighted average price (VWAP) for a set of fills
function calculateVWAP(fills: HyperliquidFill[]): { avgPrice: number; totalSize: number } {
  if (fills.length === 0) {
    return { avgPrice: 0, totalSize: 0 };
  }

  let totalValue = 0;
  let totalSize = 0;

  for (const fill of fills) {
    const price = parseFloat(fill.px);
    const size = Math.abs(parseFloat(fill.sz));
    totalValue += price * size;
    totalSize += size;
  }

  return {
    avgPrice: totalSize > 0 ? totalValue / totalSize : 0,
    totalSize,
  };
}

// Group fills into trades by analyzing position changes
// Uses startPosition from API to detect when positions are fully closed
// Multiple fills closing the same position are aggregated into one trade
export function groupFillsIntoTrades(fills: HyperliquidFill[]) {
  // Sort by time
  const sortedFills = [...fills].sort((a, b) => a.time - b.time);

  const trades: {
    coin: string;
    fills: HyperliquidFill[];
    entryPrice: number;
    exitPrice: number;
    direction: string;
    size: number;
    pnl: number;
    entryTime: number;
    exitTime: number;
    fees: number;
  }[] = [];

  // Track closing fills by coin - fills that are part of closing a position
  const closingSessionsByCoin: Map<
    string,
    { fills: HyperliquidFill[]; totalPnl: number }
  > = new Map();

  for (const fill of sortedFills) {
    const coin = fill.coin;
    const closedPnl = parseFloat(fill.closedPnl);
    const startPos = parseFloat(fill.startPosition);
    const size = parseFloat(fill.sz);
    const signedSize = fill.side === "B" ? size : -size;
    const endPos = startPos + signedSize;

    // If this fill has a closedPnl, it's closing (partially or fully) a position
    if (closedPnl !== 0) {
      // Check for time gap - if more than 1 hour since last fill, finalize previous session
      const existingSession = closingSessionsByCoin.get(coin);
      if (existingSession && existingSession.fills.length > 0) {
        const lastFillTime = existingSession.fills[existingSession.fills.length - 1].time;
        const timeGap = fill.time - lastFillTime;
        const ONE_HOUR = 60 * 60 * 1000;

        if (timeGap > ONE_HOUR && existingSession.totalPnl !== 0) {
          // Finalize the previous session as a trade
          const exitFills = existingSession.fills;
          const exitVWAP = calculateVWAP(exitFills);
          const firstExitFill = exitFills[0];
          const direction = firstExitFill.side === "A" ? "Long" : "Short";
          const totalSize = exitVWAP.totalSize;
          const grossPnl = existingSession.totalPnl;
          const entryPrice = direction === "Long"
            ? exitVWAP.avgPrice - (grossPnl / totalSize)
            : exitVWAP.avgPrice + (grossPnl / totalSize);

          trades.push({
            coin,
            fills: [...exitFills],
            entryPrice,
            exitPrice: exitVWAP.avgPrice,
            direction,
            size: totalSize,
            pnl: grossPnl,
            entryTime: exitFills[0].time,
            exitTime: exitFills[exitFills.length - 1].time,
            fees: exitFills.reduce((sum, f) => sum + parseFloat(f.fee), 0),
          });

          closingSessionsByCoin.delete(coin);
        }
      }

      if (!closingSessionsByCoin.has(coin)) {
        closingSessionsByCoin.set(coin, { fills: [], totalPnl: 0 });
      }

      const session = closingSessionsByCoin.get(coin)!;
      session.fills.push(fill);
      session.totalPnl += closedPnl;

      // Check if position is now fully closed (endPos ~= 0)
      if (Math.abs(endPos) < 0.0001) {
        // Position fully closed - create the trade
        const exitFills = session.fills;
        const exitVWAP = calculateVWAP(exitFills);

        // Determine direction: if we were selling to close, it was a Long
        // If we were buying to close, it was a Short
        const firstExitFill = exitFills[0];
        const direction = firstExitFill.side === "A" ? "Long" : "Short";

        // For entry price, we need to calculate from P&L
        // P&L = (exitPrice - entryPrice) * size for Long
        // P&L = (entryPrice - exitPrice) * size for Short
        // So: entryPrice = exitPrice - (P&L / size) for Long
        //     entryPrice = exitPrice + (P&L / size) for Short
        const totalSize = exitVWAP.totalSize;
        const grossPnl = session.totalPnl;
        let entryPrice: number;

        if (direction === "Long") {
          entryPrice = exitVWAP.avgPrice - (grossPnl / totalSize);
        } else {
          entryPrice = exitVWAP.avgPrice + (grossPnl / totalSize);
        }

        const exitTime = exitFills[exitFills.length - 1].time;
        // Entry time is unknown since we may not have entry fills, use exit time
        const entryTime = exitFills[0].time;

        trades.push({
          coin,
          fills: [...exitFills],
          entryPrice,
          exitPrice: exitVWAP.avgPrice,
          direction,
          size: totalSize,
          pnl: grossPnl,
          entryTime,
          exitTime,
          fees: exitFills.reduce((sum, f) => sum + parseFloat(f.fee), 0),
        });

        // Reset the closing session for this coin
        closingSessionsByCoin.delete(coin);
      }
    }
  }

  // Handle any remaining partial closes (position not fully closed yet)
  // These are trades where we closed part of the position but still have some open
  for (const [coin, session] of closingSessionsByCoin.entries()) {
    if (session.fills.length > 0 && session.totalPnl !== 0) {
      const exitFills = session.fills;
      const exitVWAP = calculateVWAP(exitFills);

      const firstExitFill = exitFills[0];
      const direction = firstExitFill.side === "A" ? "Long" : "Short";

      const totalSize = exitVWAP.totalSize;
      const grossPnl = session.totalPnl;
      let entryPrice: number;

      if (direction === "Long") {
        entryPrice = exitVWAP.avgPrice - (grossPnl / totalSize);
      } else {
        entryPrice = exitVWAP.avgPrice + (grossPnl / totalSize);
      }

      const exitTime = exitFills[exitFills.length - 1].time;
      const entryTime = exitFills[0].time;

      trades.push({
        coin,
        fills: [...exitFills],
        entryPrice,
        exitPrice: exitVWAP.avgPrice,
        direction,
        size: totalSize,
        pnl: grossPnl,
        entryTime,
        exitTime,
        fees: exitFills.reduce((sum, f) => sum + parseFloat(f.fee), 0),
      });
    }
  }

  return trades;
}

// List of coins available on Hyperliquid (common ones)
const HYPERLIQUID_COINS = [
  "BTC", "ETH", "SOL", "AVAX", "ARB", "OP", "MATIC", "DOGE", "LTC", "LINK",
  "UNI", "AAVE", "CRV", "SNX", "SUSHI", "YFI", "COMP", "MKR", "FTM", "ATOM",
  "NEAR", "APT", "SUI", "SEI", "TIA", "INJ", "RUNE", "STX", "ORDI", "WIF",
  "PEPE", "SHIB", "BONK", "JTO", "JUP", "PYTH", "W", "ENA", "ETHFI", "ONDO"
];

/**
 * Check if a ticker is available on Hyperliquid
 */
export function isHyperliquidCoin(ticker: string): boolean {
  const normalizedTicker = ticker.toUpperCase().replace(/USDT?$|PERP$/i, "");
  return HYPERLIQUID_COINS.includes(normalizedTicker);
}

/**
 * Normalize ticker to Hyperliquid format (e.g., "BTCUSDT" -> "BTC")
 */
export function normalizeToHyperliquidTicker(ticker: string): string {
  return ticker.toUpperCase().replace(/USDT?$|PERP$/i, "");
}

/**
 * Fetch candlestick data from Hyperliquid API
 * @param coin - Coin symbol (e.g., "BTC")
 * @param startTime - Start timestamp in milliseconds
 * @param endTime - End timestamp in milliseconds
 * @param interval - Candle interval (e.g., "1m", "5m", "15m", "1h")
 */
export async function fetchCandlesticks(
  coin: string,
  startTime: number,
  endTime: number,
  interval: string = "1m"
): Promise<CandlestickData[]> {
  try {
    const response = await fetch(HYPERLIQUID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "candleSnapshot",
        req: {
          coin: normalizeToHyperliquidTicker(coin),
          interval,
          startTime,
          endTime,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Hyperliquid API error: ${response.status}`);
    }

    const data: HyperliquidCandle[] = await response.json();

    // Convert Hyperliquid format to our internal format
    return data.map((candle) => ({
      t: candle.t,
      o: parseFloat(candle.o),
      h: parseFloat(candle.h),
      l: parseFloat(candle.l),
      c: parseFloat(candle.c),
      v: parseFloat(candle.v),
    }));
  } catch (error) {
    console.error("Error fetching Hyperliquid candlesticks:", error);
    throw error;
  }
}

/**
 * Calculate MAE and MFE prices from candlestick data
 * @param candles - Array of candlestick data
 * @param direction - Trade direction ("Long" or "Short")
 * @param entryPrice - Entry price of the trade
 */
export function calculateMAEMFEFromCandles(
  candles: CandlestickData[],
  direction: string,
  entryPrice: number
): { maePrice: number; mfePrice: number } {
  if (candles.length === 0) {
    return { maePrice: entryPrice, mfePrice: entryPrice };
  }

  // Find the lowest and highest prices during the trade
  let lowestPrice = Infinity;
  let highestPrice = -Infinity;

  for (const candle of candles) {
    if (candle.l < lowestPrice) lowestPrice = candle.l;
    if (candle.h > highestPrice) highestPrice = candle.h;
  }

  if (direction === "Long") {
    // For Long: MAE = lowest price (max drawdown), MFE = highest price (max profit)
    return {
      maePrice: lowestPrice,
      mfePrice: highestPrice,
    };
  } else {
    // For Short: MAE = highest price (max drawdown), MFE = lowest price (max profit)
    return {
      maePrice: highestPrice,
      mfePrice: lowestPrice,
    };
  }
}

/**
 * Auto-fetch MAE/MFE for a trade if conditions are met
 * Uses Blofin candles for Blofin trades, Hyperliquid candles otherwise
 */
export async function autoFetchMAEMFE(
  ticker: string,
  direction: string,
  entryPrice: number,
  entryTime: Date | null,
  exitTime: Date | null,
  exchange?: string
): Promise<{ maePrice: number; mfePrice: number } | null> {
  // Check if we have all required data
  if (!entryTime || !exitTime || !entryPrice || !direction) {
    return null;
  }

  try {
    const startTime = entryTime.getTime();
    const endTime = exitTime.getTime();

    // Don't fetch if trade duration is invalid
    if (endTime <= startTime) {
      return null;
    }

    // Determine appropriate interval based on trade duration
    const durationMs = endTime - startTime;
    const durationMinutes = durationMs / (1000 * 60);

    let candles: CandlestickData[];

    if (exchange === "blofin") {
      // Use Blofin candles
      const { fetchBlofinCandlesticks, toBlofinInstId } = await import("@/lib/blofin");
      const instId = toBlofinInstId(ticker);

      // Blofin intervals: "1m", "5m", "15m", "1H", "1D"
      let bar = "1m";
      if (durationMinutes > 60 * 24) {
        bar = "1H";
      } else if (durationMinutes > 60 * 4) {
        bar = "15m";
      } else if (durationMinutes > 60) {
        bar = "5m";
      }

      candles = await fetchBlofinCandlesticks(instId, startTime, endTime, bar);
    } else {
      // Use Hyperliquid candles
      if (!isHyperliquidCoin(ticker)) {
        return null;
      }

      let interval = "1m";
      if (durationMinutes > 60 * 24) {
        interval = "1h";
      } else if (durationMinutes > 60 * 4) {
        interval = "15m";
      } else if (durationMinutes > 60) {
        interval = "5m";
      }

      candles = await fetchCandlesticks(ticker, startTime, endTime, interval);
    }

    if (candles.length === 0) {
      return null;
    }

    return calculateMAEMFEFromCandles(candles, direction, entryPrice);
  } catch (error) {
    console.error("Error auto-fetching MAE/MFE:", error);
    return null;
  }
}
