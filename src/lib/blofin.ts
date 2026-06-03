import crypto from "crypto";

const BLOFIN_API_URL = "https://openapi.blofin.com";

// --- Interfaces ---

export interface BlofinBalanceResponse {
  totalEquity: string;
  isolatedEquity: string;
  ts: string;
  details: BlofinBalance[];
}

export interface BlofinBalance {
  currency: string;
  balance: string;
  available: string;
  frozen: string;
  equity: string;
  equityUsd: string;
  isolatedUnrealizedPnl: string;
}

export interface BlofinPosition {
  positionId: string;
  instId: string;
  instType: string;
  marginMode: string;
  positionSide: string; // "long" | "short" | "net"
  positions: string; // position quantity
  availablePositions: string;
  averagePrice: string;
  unrealizedPnl: string;
  unrealizedPnlRatio: string;
  leverage: string;
  liquidationPrice: string;
  markPrice: string;
  margin: string;
  marginRatio: string;
  maintenanceMargin: string;
  initialMargin?: string;
  createTime: string;
  updateTime: string;
}

export interface BlofinPositionHistory {
  historyId: string;
  positionId: string;
  instId: string;
  instType: string;
  marginMode: string;
  positionSide: string; // "long" | "short"
  closePositions: string;
  maxPositions: string;
  liquidationPositions: string;
  openAveragePrice: string;
  closeAveragePrice: string;
  createTime: string;
  updateTime: string;
  leverage: string;
  realizedPnl: string;
  realizedPnlRatio: string;
  fee: string;
}

export interface BlofinFill {
  instId: string;
  tradeId: string;
  orderId: string;
  billId: string;
  fillPx: string;
  fillSz: string;
  side: string; // "buy" | "sell"
  posSide: string; // "long" | "short" | "net"
  fee: string;
  ts: string; // timestamp ms
  pnl: string;
}

export interface BlofinOrderHistory {
  instId: string;
  orderId: string;
  side: string;
  posSide: string;
  avgPx: string;
  sz: string;
  fillSz: string;
  pnl: string;
  fee: string;
  state: string;
  lever: string;
  cTime: string;
  uTime: string;
}

// --- Credentials type ---

export interface BlofinCredentials {
  apiKey: string;
  apiSecret: string;
  passphrase: string;
}

// --- Auth helpers ---

function generateSignature(
  timestamp: string,
  method: string,
  requestPath: string,
  body: string,
  secretKey: string,
  nonce: string
): string {
  const prehash = requestPath + method.toUpperCase() + timestamp + nonce + body;
  const hexSignature = crypto
    .createHmac("sha256", secretKey)
    .update(prehash)
    .digest("hex");
  return Buffer.from(hexSignature).toString("base64");
}

/**
 * Resolve credentials: use explicit credentials if provided, fallback to env vars.
 */
function resolveCredentials(creds?: BlofinCredentials): Required<BlofinCredentials> {
  const apiKey = creds?.apiKey || process.env.BLOFIN_API_KEY;
  const apiSecret = creds?.apiSecret || process.env.BLOFIN_API_SECRET;
  const passphrase = creds?.passphrase || process.env.BLOFIN_PASSPHRASE;

  if (!apiKey || !apiSecret || !passphrase) {
    throw new Error("Blofin API credentials not configured. Provide them in the Sync page or set BLOFIN_API_KEY, BLOFIN_API_SECRET, and BLOFIN_PASSPHRASE in .env.local");
  }

  return { apiKey, apiSecret, passphrase };
}

function getAuthHeaders(
  method: string,
  requestPath: string,
  body: string = "",
  creds?: BlofinCredentials
): Record<string, string> {
  const { apiKey, apiSecret, passphrase } = resolveCredentials(creds);

  const timestamp = Date.now().toString();
  const nonce = crypto.randomBytes(16).toString("hex");
  const sign = generateSignature(timestamp, method, requestPath, body, apiSecret, nonce);

  return {
    "ACCESS-KEY": apiKey,
    "ACCESS-SIGN": sign,
    "ACCESS-TIMESTAMP": timestamp,
    "ACCESS-NONCE": nonce,
    "ACCESS-PASSPHRASE": passphrase,
    "Content-Type": "application/json",
  };
}

// --- API functions ---

async function blofinRequest<T>(method: string, path: string, body?: object, creds?: BlofinCredentials): Promise<T> {
  const bodyStr = body ? JSON.stringify(body) : "";
  const headers = getAuthHeaders(method, path, bodyStr, creds);

  const response = await fetch(`${BLOFIN_API_URL}${path}`, {
    method,
    headers,
    ...(bodyStr && method !== "GET" ? { body: bodyStr } : {}),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Blofin API error ${response.status}: ${text}`);
  }

  const data = await response.json();

  if (data.code && data.code !== "0") {
    throw new Error(`Blofin API error: ${data.msg || data.code}`);
  }

  return data.data;
}

export async function fetchBlofinBalance(creds?: BlofinCredentials): Promise<BlofinBalance[]> {
  const response = await blofinRequest<unknown>("GET", "/api/v1/account/balance", undefined, creds);
  // API may return: array with one object containing details, a single object with details, or details directly
  if (Array.isArray(response)) {
    if (response.length > 0 && (response[0] as BlofinBalanceResponse).details) {
      return (response[0] as BlofinBalanceResponse).details;
    }
    return response as BlofinBalance[];
  }
  // Single object with details
  if (response && typeof response === "object" && "details" in response) {
    return (response as BlofinBalanceResponse).details;
  }
  return [];
}

export async function fetchBlofinPositions(creds?: BlofinCredentials): Promise<BlofinPosition[]> {
  return blofinRequest<BlofinPosition[]>("GET", "/api/v1/account/positions", undefined, creds);
}

export async function fetchBlofinPositionsHistory(creds?: BlofinCredentials): Promise<BlofinPositionHistory[]> {
  let allPositions: BlofinPositionHistory[] = [];
  let after: string | undefined;
  let hasMore = true;

  while (hasMore) {
    const params = new URLSearchParams({ limit: "100" });
    if (after) params.set("after", after);

    const path = `/api/v1/account/positions-history?${params.toString()}`;
    const batch = await blofinRequest<BlofinPositionHistory[]>("GET", path, undefined, creds);

    if (!batch || batch.length === 0) {
      hasMore = false;
    } else {
      allPositions = allPositions.concat(batch);
      after = batch[batch.length - 1].historyId;
      if (batch.length < 100) hasMore = false;
    }
  }

  return allPositions;
}

export async function fetchBlofinFillsHistory(
  after?: string,
  creds?: BlofinCredentials
): Promise<BlofinFill[]> {
  const params = new URLSearchParams();
  if (after) params.set("after", after);

  const queryString = params.toString();
  const path = `/api/v1/trade/fills-history${queryString ? `?${queryString}` : ""}`;

  return blofinRequest<BlofinFill[]>("GET", path, undefined, creds);
}

export async function fetchBlofinOrderHistory(creds?: BlofinCredentials): Promise<BlofinOrderHistory[]> {
  return blofinRequest<BlofinOrderHistory[]>("GET", "/api/v1/trade/orders-history", undefined, creds);
}

export interface BlofinDeposit {
  currency: string;
  chain: string;
  amount: string;
  state: string; // "0"=waiting, "1"=crediting, "2"=successful, "8"=pending
  ts: string; // timestamp ms
  txId?: string;
}

export interface BlofinWithdrawal {
  currency: string;
  chain: string;
  amount: string;
  fee: string;
  state: string; // "0"=waiting, "1"=pending, "2"=success, "8"=rejected
  ts: string; // timestamp ms
  txId?: string;
}

async function paginateByTs<T extends { ts: string }>(
  basePath: string,
  creds?: BlofinCredentials
): Promise<T[]> {
  const all: T[] = [];
  let after: string | undefined;
  // Hard cap to avoid infinite loops on bad cursor behavior
  for (let page = 0; page < 50; page++) {
    const params = new URLSearchParams({ limit: "100" });
    if (after) params.set("after", after);
    const path = `${basePath}?${params.toString()}`;
    const batch = await blofinRequest<T[]>("GET", path, undefined, creds);
    if (!batch || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
    const oldestTs = batch[batch.length - 1].ts;
    if (!oldestTs || oldestTs === after) break;
    after = oldestTs;
  }
  return all;
}

export async function fetchBlofinDeposits(creds?: BlofinCredentials): Promise<BlofinDeposit[]> {
  try {
    return await paginateByTs<BlofinDeposit>("/api/v1/asset/deposit-history", creds);
  } catch {
    return [];
  }
}

export async function fetchBlofinWithdrawals(creds?: BlofinCredentials): Promise<BlofinWithdrawal[]> {
  try {
    return await paginateByTs<BlofinWithdrawal>("/api/v1/asset/withdrawal-history", creds);
  } catch {
    return [];
  }
}

// --- Market data (public, no auth needed) ---

export interface BlofinCandle {
  ts: string;       // timestamp ms
  open: string;
  high: string;
  low: string;
  close: string;
  vol: string;
}

/**
 * Fetch candlestick data from Blofin public API
 * Blofin pagination: "after" = return candles older than this ts, "before" = return candles newer than this ts
 * Data is returned newest-first.
 */
export async function fetchBlofinCandlesticks(
  instId: string,
  startTime: number,
  endTime: number,
  bar: string = "1m"
): Promise<{ t: number; o: number; h: number; l: number; c: number; v: number }[]> {
  const allCandles: { t: number; o: number; h: number; l: number; c: number; v: number }[] = [];
  // "after" = upper bound (return candles older than this), start from endTime and paginate backwards
  let afterTs = (endTime + 60000).toString(); // slightly past endTime to include it

  while (true) {
    const params = new URLSearchParams({
      instId,
      bar,
      after: afterTs,
      limit: "100",
    });

    const response = await fetch(`${BLOFIN_API_URL}/api/v1/market/candles?${params.toString()}`);
    if (!response.ok) break;

    const data = await response.json();
    const candles: string[][] = data.data || [];

    if (candles.length === 0) break;

    for (const c of candles) {
      const ts = parseInt(c[0]);
      // Only include candles within our time range
      if (ts >= startTime && ts <= endTime) {
        allCandles.push({
          t: ts,
          o: parseFloat(c[1]),
          h: parseFloat(c[2]),
          l: parseFloat(c[3]),
          c: parseFloat(c[4]),
          v: parseFloat(c[5]),
        });
      }
    }

    // Last element is the oldest; use it as next pagination cursor
    const oldestTs = parseInt(candles[candles.length - 1][0]);
    if (oldestTs <= startTime || candles.length < 100) break;
    afterTs = oldestTs.toString();
  }

  return allCandles;
}

/**
 * Convert coin symbol to Blofin instId format (e.g., "BTC" -> "BTC-USDT")
 */
export function toBlofinInstId(coin: string): string {
  const normalized = coin.toUpperCase().replace(/-USDT$|USDT?$|PERP$/i, "");
  return `${normalized}-USDT`;
}

// --- Fills grouping ---

// Extract coin name from instId (e.g., "BTC-USDT" -> "BTC")
function extractCoin(instId: string): string {
  return instId.split("-")[0];
}

export interface BlofinGroupedTrade {
  coin: string;
  instId: string;
  fills: BlofinFill[];
  entryPrice: number;
  exitPrice: number;
  direction: string;
  size: number;
  pnl: number;
  entryTime: number;
  exitTime: number;
  fees: number;
}

// Calculate VWAP for a set of fills
function calculateVWAP(fills: BlofinFill[]): { avgPrice: number; totalSize: number } {
  if (fills.length === 0) return { avgPrice: 0, totalSize: 0 };

  let totalValue = 0;
  let totalSize = 0;

  for (const fill of fills) {
    const price = parseFloat(fill.fillPx);
    const size = Math.abs(parseFloat(fill.fillSz));
    totalValue += price * size;
    totalSize += size;
  }

  return {
    avgPrice: totalSize > 0 ? totalValue / totalSize : 0,
    totalSize,
  };
}

/**
 * Group Blofin fills into trades.
 * Strategy: Group fills by instId + posSide. Fills with pnl != 0 are exit fills.
 * We collect exit fills per instrument and finalize when there's a time gap > 1 hour.
 */
export function groupBlofinFillsIntoTrades(fills: BlofinFill[]): BlofinGroupedTrade[] {
  const sortedFills = [...fills].sort((a, b) => parseInt(a.ts) - parseInt(b.ts));

  const trades: BlofinGroupedTrade[] = [];

  // Track closing sessions by instrument
  const closingSessionsByInst: Map<
    string,
    { fills: BlofinFill[]; totalPnl: number; totalFees: number }
  > = new Map();

  for (const fill of sortedFills) {
    const instId = fill.instId;
    const pnl = parseFloat(fill.pnl || "0");
    const fee = parseFloat(fill.fee || "0");

    // Only process fills that close positions (have realized PnL)
    if (pnl !== 0) {
      // Check for time gap
      const existingSession = closingSessionsByInst.get(instId);
      if (existingSession && existingSession.fills.length > 0) {
        const lastFillTime = parseInt(existingSession.fills[existingSession.fills.length - 1].ts);
        const timeGap = parseInt(fill.ts) - lastFillTime;
        const ONE_HOUR = 60 * 60 * 1000;

        if (timeGap > ONE_HOUR && existingSession.totalPnl !== 0) {
          // Finalize previous session
          const sessionFills = existingSession.fills;
          const exitVWAP = calculateVWAP(sessionFills);
          const firstFill = sessionFills[0];
          const direction = firstFill.side === "sell"
            ? (firstFill.posSide === "short" ? "Short" : "Long")
            : (firstFill.posSide === "long" ? "Long" : "Short");

          // Determine direction from posSide
          const tradeDirection = firstFill.posSide === "long" ? "Long" : "Short";
          const totalSize = exitVWAP.totalSize;
          const grossPnl = existingSession.totalPnl;

          const entryPrice = tradeDirection === "Long"
            ? exitVWAP.avgPrice - (grossPnl / totalSize)
            : exitVWAP.avgPrice + (grossPnl / totalSize);

          trades.push({
            coin: extractCoin(instId),
            instId,
            fills: [...sessionFills],
            entryPrice,
            exitPrice: exitVWAP.avgPrice,
            direction: tradeDirection,
            size: totalSize,
            pnl: grossPnl,
            entryTime: parseInt(sessionFills[0].ts),
            exitTime: parseInt(sessionFills[sessionFills.length - 1].ts),
            fees: existingSession.totalFees,
          });

          closingSessionsByInst.delete(instId);
        }
      }

      if (!closingSessionsByInst.has(instId)) {
        closingSessionsByInst.set(instId, { fills: [], totalPnl: 0, totalFees: 0 });
      }

      const session = closingSessionsByInst.get(instId)!;
      session.fills.push(fill);
      session.totalPnl += pnl;
      session.totalFees += Math.abs(fee);
    }
  }

  // Finalize remaining sessions
  for (const [instId, session] of closingSessionsByInst.entries()) {
    if (session.fills.length > 0 && session.totalPnl !== 0) {
      const sessionFills = session.fills;
      const exitVWAP = calculateVWAP(sessionFills);
      const firstFill = sessionFills[0];

      const tradeDirection = firstFill.posSide === "long" ? "Long" : "Short";
      const totalSize = exitVWAP.totalSize;
      const grossPnl = session.totalPnl;

      const entryPrice = tradeDirection === "Long"
        ? exitVWAP.avgPrice - (grossPnl / totalSize)
        : exitVWAP.avgPrice + (grossPnl / totalSize);

      trades.push({
        coin: extractCoin(instId),
        instId,
        fills: [...sessionFills],
        entryPrice,
        exitPrice: exitVWAP.avgPrice,
        direction: tradeDirection,
        size: totalSize,
        pnl: grossPnl,
        entryTime: parseInt(sessionFills[0].ts),
        exitTime: parseInt(sessionFills[sessionFills.length - 1].ts),
        fees: session.totalFees,
      });
    }
  }

  return trades;
}
