// scripts/populate-economic-data.mjs
// Run: node scripts/populate-economic-data.mjs
//
// Fetches actual economic values from Alpha Vantage and updates DB rows
// where actual/previous are null.
//
// Covered: CPI (MoM%), Core CPI (uses same CPI series), NFP (K),
//          Retail Sales (MoM%), Nonfarm payrolls
//
// NOT covered: PPI, Core PCE, GDP Advance — Alpha Vantage free tier
//              doesn't have these; enter manually via the Edit button.
//
// How it works:
//   1. Fetch full series from AV (returns monthly values, not MoM%)
//   2. Compute MoM% = (current - prev) / prev * 100 for each month
//   3. For each DB event with actual=null, match by year+month and update
//      actual + previous values.
//   4. forecast stays null — the badge will show "↑/↓ vs Prior" (actual vs
//      previous release). To show real "beats/misses", enter forecast manually.

import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";

try {
  const env = readFileSync(".env", "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^([^#=][^=]*)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {}

const AV_KEY = process.env.AV_KEY ?? process.env.ALPHA_VANTAGE_KEY ?? "";
if (!AV_KEY) {
  console.error("Add AV_KEY=<your_key> to .env  (Alpha Vantage free key at alphavantage.co)");
  process.exit(1);
}

const prisma = new PrismaClient();
const sleep  = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Alpha Vantage fetchers ─────────────────────────────────────────────────────

async function fetchAV(fn, interval = "monthly") {
  const url = `https://www.alphavantage.co/query?function=${fn}&interval=${interval}&apikey=${AV_KEY}`;
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  const j = await r.json();
  if (j.Information) throw new Error(`AV rate-limit or invalid key: ${j.Information}`);
  return j;
}

// Returns Map<"YYYY-MM", { actual: YoY%, previous: prior-month YoY% }>
// Uses year-over-year change (same format as seeded CPI data: e.g. 3.2 = 3.2% YoY)
function indexToYoY(data, key = "data") {
  const entries = data[key];
  if (!entries?.length) return new Map();
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const byYM = new Map(sorted.map(e => [e.date.slice(0, 7), parseFloat(e.value)]));

  function yoy(ym) {
    const [y, m] = ym.split("-").map(Number);
    const prevY = y - 1;
    const prevYM = `${prevY}-${String(m).padStart(2, "0")}`;
    const cur  = byYM.get(ym);
    const prev = byYM.get(prevYM);
    if (cur == null || prev == null || prev === 0) return null;
    return ((cur - prev) / prev) * 100;
  }

  function prevMonth(ym) {
    const [y, m] = ym.split("-").map(Number);
    const pm = m === 1 ? 12 : m - 1;
    const py = m === 1 ? y - 1 : y;
    return `${py}-${String(pm).padStart(2, "0")}`;
  }

  const map = new Map();
  for (const ym of byYM.keys()) {
    const actual   = yoy(ym);
    const previous = yoy(prevMonth(ym));
    if (actual == null) continue;
    map.set(ym, { actual, previous: previous ?? null });
  }
  return map;
}

// ── DB updater ─────────────────────────────────────────────────────────────────

async function updateEvents(eventNames, seriesMap) {
  let updated = 0, skipped = 0;
  const events = await prisma.macroEvent.findMany({
    where: { eventName: { in: eventNames }, actual: null },
    select: { id: true, date: true, eventName: true },
  });
  for (const ev of events) {
    const ym = ev.date.toISOString().slice(0, 7);
    const vals = seriesMap.get(ym);
    if (!vals) { skipped++; continue; }
    const actualVal   = parseFloat(vals.actual?.toFixed(4));
    const previousVal = vals.previous != null ? parseFloat(vals.previous.toFixed(4)) : null;
    if (isNaN(actualVal)) { skipped++; continue; }
    await prisma.macroEvent.update({
      where: { id: ev.id },
      data: {
        actual:   actualVal,
        previous: previousVal != null && !isNaN(previousVal) ? previousVal : null,
        // forecast intentionally left null → badge shows "↑/↓ vs Prior"
      },
    });
    console.log(`  Updated ${ev.eventName.padEnd(16)} ${ym}  actual=${vals.actual.toFixed(2)}%  prev=${vals.previous.toFixed(2)}%`);
    updated++;
  }
  console.log(`  → ${updated} updated, ${skipped} no AV data`);
  return updated;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  // AV free tier: 25 req/day. We make 3 requests below.
  // Each request returns the full historical series (~years of data).

  // ── CPI YoY% (all-items, seasonally adjusted) ─────────────────────────────
  // Same format as seeded data: actual = 3.2 means "CPI +3.2% YoY"
  console.log("\n── CPI (YoY%) ──────────────────────────────────");
  const cpiData  = await fetchAV("CPI");
  await sleep(15_000); // AV free tier: 5 req/min
  const cpiMap   = indexToYoY(cpiData);
  await updateEvents(["CPI"], cpiMap);
  // Note: Core CPI is NOT the same series as all-items CPI.
  // AV does not have a free Core CPI endpoint — use FRED CPILFESL for that.

  console.log(`
── Not covered by Alpha Vantage free tier: ──────────────────
  Core CPI, PPI, Core PCE, GDP Advance, Retail Sales (SA), NFP
  → Enter manually via the Edit button, or use FRED API
    (free registration at fred.stlouisfed.org):
      Core CPI YoY:      CPILFESL   (index → compute YoY%)
      PPI Final Demand:  WPSFD49116 (MoM%)
      Core PCE YoY:      PCEPILFE
      NFP monthly:       PAYEMS     (level → compute MoM diff)
      Retail Sales SA:   RSAFS      (level → compute MoM%)
`);

  await prisma.$disconnect();
}

main().catch((err) => { console.error(err); prisma.$disconnect(); process.exit(1); });
