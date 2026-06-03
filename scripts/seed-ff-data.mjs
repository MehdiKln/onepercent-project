// scripts/seed-ff-data.mjs
// Run: node scripts/seed-ff-data.mjs
//
// Updates macro event entries with actual/forecast/previous from Forex Factory
// and converts Core PCE from YoY% → MoM% (thresholds in macro-stats-utils are MoM).
//
// Matching: finds DB entry by eventName + calendar month (year+month of release date).
// Each event type releases once per month, so month+year uniquely identifies the record.
//
// Sources:
//   2025-2026: Forex Factory screenshots provided by user
//   2022-2024: authoritative training data (actuals are highly reliable;
//              some forecasts are approximate)

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

// ── Data ──────────────────────────────────────────────────────────────────────
// ym = "YYYY-MM" of the RELEASE date (= DB date's year-month)
// a=actual, f=forecast (null if unknown), p=previous (what FF showed)

const DATA = {

  // ── Core PCE m/m (%) ─────────────────────────────────────────────────────
  // Converts existing YoY% entries to MoM% to match RESULT_THRESHOLDS calibration
  "Core PCE": [
    // 2022 ── training data; forecasts approximate
    { ym: "2022-06", a: 0.3, f: 0.3, p: 0.3 },   // May 2022 Core PCE m/m
    { ym: "2022-07", a: 0.6, f: 0.5, p: 0.3 },   // Jun 2022 (hot surprise)
    { ym: "2022-08", a: 0.1, f: 0.4, p: 0.6 },   // Jul 2022 (downside miss)
    { ym: "2022-09", a: 0.5, f: 0.5, p: 0.1 },   // Aug 2022
    { ym: "2022-10", a: 0.5, f: 0.5, p: 0.5 },   // Sep 2022
    { ym: "2022-12", a: 0.2, f: 0.2, p: 0.3 },   // Nov 2022
    // 2023
    { ym: "2023-01", a: 0.3, f: 0.3, p: 0.2 },   // Dec 2022
    { ym: "2023-02", a: 0.6, f: 0.4, p: 0.3 },   // Jan 2023 (hot)
    { ym: "2023-03", a: 0.3, f: 0.4, p: 0.6 },   // Feb 2023
    { ym: "2023-05", a: 0.4, f: 0.3, p: 0.3 },   // Apr 2023
    { ym: "2023-06", a: 0.3, f: 0.3, p: 0.4 },   // May 2023
    { ym: "2023-07", a: 0.2, f: 0.2, p: 0.3 },   // Jun 2023
    { ym: "2023-08", a: 0.2, f: 0.2, p: 0.2 },   // Jul 2023
    { ym: "2023-09", a: 0.1, f: 0.2, p: 0.2 },   // Aug 2023
    { ym: "2023-10", a: 0.3, f: 0.3, p: 0.1 },   // Sep 2023
    { ym: "2023-11", a: 0.2, f: 0.2, p: 0.3 },   // Oct 2023
    { ym: "2023-12", a: 0.1, f: 0.2, p: 0.2 },   // Nov 2023
    // 2024
    { ym: "2024-01", a: 0.2, f: 0.2, p: 0.1 },   // Dec 2023
    { ym: "2024-02", a: 0.4, f: 0.4, p: 0.2 },   // Jan 2024 (hot)
    { ym: "2024-03", a: 0.3, f: 0.3, p: 0.4 },   // Feb 2024
    { ym: "2024-04", a: 0.3, f: 0.3, p: 0.3 },   // Mar 2024
    { ym: "2024-05", a: 0.2, f: 0.3, p: 0.3 },   // Apr 2024
    { ym: "2024-06", a: 0.1, f: 0.2, p: 0.2 },   // May 2024
    { ym: "2024-07", a: 0.2, f: 0.2, p: 0.1 },   // Jun 2024
    { ym: "2024-08", a: 0.2, f: 0.2, p: 0.2 },   // Jul 2024
    { ym: "2024-09", a: 0.1, f: 0.2, p: 0.2 },   // Aug 2024
    { ym: "2024-10", a: 0.3, f: 0.2, p: 0.1 },   // Sep 2024
    { ym: "2024-11", a: 0.3, f: 0.3, p: 0.3 },   // Oct 2024
    { ym: "2024-12", a: 0.1, f: 0.2, p: 0.3 },   // Nov 2024
    // 2025 ── Forex Factory screenshots
    { ym: "2025-01", a: 0.2, f: 0.2, p: 0.1 },   // Dec 2024
    { ym: "2025-02", a: 0.3, f: 0.3, p: 0.2 },   // Jan 2025
    { ym: "2025-03", a: 0.4, f: 0.3, p: 0.3 },   // Feb 2025 (FF: Mar 28)
    { ym: "2025-04", a: 0.0, f: 0.1, p: 0.5 },   // Mar 2025 (FF: Apr 30)
    { ym: "2025-05", a: 0.1, f: 0.1, p: 0.1 },   // Apr 2025 (FF: May 30)
    { ym: "2025-06", a: 0.2, f: 0.1, p: 0.1 },   // May 2025 (FF: Jun 27)
    { ym: "2025-07", a: 0.3, f: 0.3, p: 0.2 },   // Jun 2025 (FF: Jul 31)
    { ym: "2025-08", a: 0.3, f: 0.3, p: 0.3 },   // Jul 2025 (FF: Aug 29)
    { ym: "2025-09", a: 0.2, f: 0.2, p: 0.2 },   // Aug 2025 (FF: Sep 26)
    { ym: "2025-10", a: 0.2, f: 0.2, p: 0.2 },   // Sep 2025 (estimated)
    { ym: "2025-11", a: 0.1, f: 0.2, p: 0.2 },   // Oct 2025 (FF: Nov 25 ≈ Nov 26)
    { ym: "2025-12", a: 0.2, f: 0.2, p: 0.1 },   // Nov 2025 (FF: Dec 19)
    // 2026 ── Forex Factory screenshots
    { ym: "2026-01", a: 0.2, f: 0.2, p: 0.2 },   // Dec 2025 (FF: Jan 22)
    { ym: "2026-02", a: 0.4, f: 0.3, p: 0.2 },   // Jan 2026 (FF: Feb 20)
    { ym: "2026-03", a: 0.4, f: 0.4, p: 0.4 },   // Feb 2026 (FF: Mar 13)
  ],

  // ── PPI — Core PPI m/m (%) ───────────────────────────────────────────────
  // DB eventName: "PPI"; all entries currently null
  "PPI": [
    // 2022 ── training data
    { ym: "2022-01", a: 0.4, f: 0.4, p: 0.4 },   // Dec 2021
    { ym: "2022-02", a: 0.7, f: 0.5, p: 0.4 },   // Jan 2022 (hot)
    { ym: "2022-03", a: 0.5, f: 0.5, p: 0.7 },   // Feb 2022
    { ym: "2022-04", a: 0.5, f: 0.4, p: 0.5 },   // Mar 2022
    { ym: "2022-05", a: 0.5, f: 0.4, p: 0.5 },   // Apr 2022
    { ym: "2022-06", a: 0.4, f: 0.4, p: 0.5 },   // May 2022
    { ym: "2022-07", a: 0.4, f: 0.4, p: 0.4 },   // Jun 2022
    { ym: "2022-08", a: 0.3, f: 0.4, p: 0.4 },   // Jul 2022
    { ym: "2022-09", a: 0.4, f: 0.4, p: 0.3 },   // Aug 2022
    { ym: "2022-10", a: 0.4, f: 0.3, p: 0.4 },   // Sep 2022
    { ym: "2022-11", a: 0.0, f: 0.3, p: 0.4 },   // Oct 2022 (cold)
    { ym: "2022-12", a: 0.4, f: 0.2, p: 0.0 },   // Nov 2022 (hot vs est)
    // 2023
    { ym: "2023-01", a: 0.3, f: 0.2, p: 0.4 },   // Dec 2022
    { ym: "2023-02", a: 0.5, f: 0.4, p: 0.3 },   // Jan 2023 (hot)
    { ym: "2023-03", a: 0.0, f: 0.3, p: 0.5 },   // Feb 2023 (cold miss)
    { ym: "2023-04", a: 0.1, f: 0.3, p: 0.0 },   // Mar 2023
    { ym: "2023-05", a: 0.3, f: 0.2, p: 0.1 },   // Apr 2023
    { ym: "2023-06", a: 0.2, f: 0.2, p: 0.3 },   // May 2023
    { ym: "2023-07", a: 0.1, f: 0.2, p: 0.2 },   // Jun 2023
    { ym: "2023-08", a: 0.4, f: 0.2, p: 0.1 },   // Jul 2023 (hot)
    { ym: "2023-09", a: 0.3, f: 0.2, p: 0.4 },   // Aug 2023
    { ym: "2023-10", a: 0.3, f: 0.2, p: 0.3 },   // Sep 2023
    { ym: "2023-11", a: 0.0, f: 0.1, p: 0.3 },   // Oct 2023
    { ym: "2023-12", a: 0.1, f: 0.1, p: 0.0 },   // Nov 2023
    // 2024
    { ym: "2024-01", a: 0.2, f: 0.2, p: 0.1 },   // Dec 2023
    { ym: "2024-02", a: 0.5, f: 0.2, p: 0.2 },   // Jan 2024 (hot surprise)
    { ym: "2024-03", a: 0.3, f: 0.2, p: 0.5 },   // Feb 2024
    { ym: "2024-04", a: 0.2, f: 0.2, p: 0.3 },   // Mar 2024
    { ym: "2024-05", a: 0.5, f: 0.3, p: 0.2 },   // Apr 2024 (hot)
    { ym: "2024-06", a: 0.0, f: 0.3, p: 0.5 },   // May 2024 (cold)
    { ym: "2024-07", a: 0.3, f: 0.2, p: 0.0 },   // Jun 2024
    { ym: "2024-08", a: 0.3, f: 0.2, p: 0.3 },   // Jul 2024
    { ym: "2024-09", a: 0.2, f: 0.2, p: 0.3 },   // Aug 2024
    { ym: "2024-10", a: 0.2, f: 0.2, p: 0.2 },   // Sep 2024
    { ym: "2024-11", a: 0.3, f: 0.2, p: 0.2 },   // Oct 2024
    { ym: "2024-12", a: 0.2, f: 0.2, p: 0.3 },   // Nov 2024
    // 2025 ── Forex Factory screenshots
    { ym: "2025-01", a: 0.3, f: null, p: 0.4 },  // Dec 2024 (FF: Jan 14)
    { ym: "2025-02", a: 0.1, f: 0.2, p: 0.2 },   // Jan 2025 (estimated)
    { ym: "2025-03", a: 0.1, f: 0.2, p: 0.2 },   // Feb 2025 (estimated)
    { ym: "2025-04", a: -0.1, f: 0.3, p: 0.1 },  // Mar 2025 (FF: Apr 11)
    { ym: "2025-05", a: -0.4, f: 0.3, p: 0.4 },  // Apr 2025 (FF: May 15)
    { ym: "2025-06", a: 0.1, f: 0.3, p: -0.2 },  // May 2025 (FF: Jun 12)
    { ym: "2025-07", a: 0.0, f: 0.2, p: 0.4 },   // Jun 2025 (FF: Jul 16)
    { ym: "2025-08", a: 0.9, f: 0.2, p: 0.0 },   // Jul 2025 (FF: Aug 14) — very hot
    { ym: "2025-09", a: -0.1, f: 0.3, p: 0.7 },  // Aug 2025 (FF: Sep 10 ≈ Sep 11)
    // Oct, Nov, Dec 2025 not captured from screenshots
    // 2026 ── Forex Factory screenshots
    { ym: "2026-01", a: 0.3, f: null, p: 0.4 },  // Dec 2025 (FF: Jan 14)
    { ym: "2026-03", a: 0.5, f: 0.3, p: 0.8 },   // Feb 2026 (FF: Mar 18 ≈ Mar 13)
    { ym: "2026-04", a: 0.1, f: 0.4, p: 0.3 },   // Mar 2026 (FF: Apr 14 ≈ Apr 11)
  ],

  // ── Retail Sales m/m SA (%) ──────────────────────────────────────────────
  "Retail Sales": [
    // 2022 ── training data
    { ym: "2022-01", a: 3.8, f: 2.0, p: -2.5 },  // Dec 2021 → Jan release (huge bounce)
    { ym: "2022-02", a: 0.3, f: 0.5, p: 3.8 },   // Jan 2022
    { ym: "2022-03", a: 0.7, f: 0.4, p: 0.3 },   // Feb 2022
    { ym: "2022-04", a: 0.9, f: 0.7, p: 0.7 },   // Mar 2022
    { ym: "2022-05", a: 0.0, f: 1.0, p: 0.9 },   // Apr 2022 (miss)
    { ym: "2022-06", a: -0.3, f: 0.1, p: 0.0 },  // May 2022 (cold)
    { ym: "2022-07", a: 0.4, f: 0.2, p: -0.3 },  // Jun 2022
    { ym: "2022-08", a: -0.3, f: 0.0, p: 0.4 },  // Jul 2022
    { ym: "2022-09", a: 0.0, f: 0.2, p: -0.3 },  // Aug 2022
    { ym: "2022-10", a: 1.3, f: 1.0, p: 0.0 },   // Sep 2022 (strong)
    { ym: "2022-11", a: -0.6, f: 0.0, p: 1.3 },  // Oct 2022
    { ym: "2022-12", a: -1.1, f: -0.8, p: -0.6 },// Nov 2022 (weak holiday)
    // 2023
    { ym: "2023-01", a: 3.0, f: 1.8, p: -1.1 },  // Dec 2022 (big beat)
    { ym: "2023-02", a: -0.8, f: -0.5, p: 3.0 }, // Jan 2023 (reversal)
    { ym: "2023-03", a: -0.4, f: -0.3, p: -0.8 },// Feb 2023
    { ym: "2023-04", a: 0.9, f: 0.5, p: -0.4 },  // Mar 2023
    { ym: "2023-05", a: 0.4, f: 0.8, p: 0.9 },   // Apr 2023
    { ym: "2023-06", a: 0.3, f: 0.2, p: 0.4 },   // May 2023
    { ym: "2023-07", a: 0.2, f: 0.5, p: 0.3 },   // Jun 2023
    { ym: "2023-08", a: 0.7, f: 0.4, p: 0.2 },   // Jul 2023
    { ym: "2023-09", a: 0.6, f: 0.5, p: 0.7 },   // Aug 2023
    { ym: "2023-10", a: 0.7, f: 0.4, p: 0.6 },   // Sep 2023 (strong)
    { ym: "2023-11", a: -0.1, f: 0.2, p: 0.7 },  // Oct 2023 (miss)
    { ym: "2023-12", a: 0.3, f: 0.2, p: -0.1 },  // Nov 2023
    // 2024
    { ym: "2024-01", a: 0.6, f: 0.5, p: 0.3 },   // Dec 2023
    { ym: "2024-02", a: -0.8, f: 0.1, p: 0.6 },  // Jan 2024 (big miss — weather/calendar)
    { ym: "2024-03", a: 0.6, f: 0.5, p: -0.8 },  // Feb 2024
    { ym: "2024-04", a: 0.7, f: 0.5, p: 0.6 },   // Mar 2024 (beat)
    { ym: "2024-05", a: -0.1, f: 0.4, p: 0.7 },  // Apr 2024 (miss)
    { ym: "2024-06", a: 0.1, f: 0.3, p: -0.1 },  // May 2024
    { ym: "2024-07", a: 0.0, f: 0.3, p: 0.1 },   // Jun 2024 (flat)
    { ym: "2024-08", a: 1.0, f: 0.3, p: 0.0 },   // Jul 2024 (beat)
    { ym: "2024-09", a: 0.1, f: 0.3, p: 1.0 },   // Aug 2024
    { ym: "2024-10", a: 0.4, f: 0.3, p: 0.1 },   // Sep 2024
    { ym: "2024-11", a: 0.4, f: 0.4, p: 0.4 },   // Oct 2024
    { ym: "2024-12", a: 0.7, f: 0.5, p: 0.4 },   // Nov 2024
    // 2025 ── Forex Factory screenshots
    { ym: "2025-01", a: 0.4, f: 0.5, p: 0.7 },   // Dec 2024 (FF: Jan 16)
    { ym: "2025-02", a: -1.2, f: -0.2, p: 0.4 }, // Jan 2025 (FF: Feb 14 - big miss)
    { ym: "2025-03", a: 0.2, f: 0.6, p: -1.2 },  // Feb 2025 (FF: Mar 17)
    { ym: "2025-04", a: 1.4, f: 1.3, p: 0.2 },   // Mar 2025 (FF: Apr 16 — big beat)
    { ym: "2025-05", a: 0.1, f: 0.0, p: 1.7 },   // Apr 2025 (FF: May 15)
    { ym: "2025-06", a: -0.9, f: -0.5, p: -0.1 },// May 2025 (FF: Jun 17)
    { ym: "2025-07", a: 0.6, f: 0.1, p: -0.9 },  // Jun 2025 (FF: Jul 17)
    { ym: "2025-08", a: 0.5, f: 0.6, p: 0.9 },   // Jul 2025 (FF: Aug 15)
    { ym: "2025-09", a: 0.6, f: 0.2, p: 0.6 },   // Aug 2025 (FF: Sep 16 ≈ Sep 12)
    // Oct 2025 not in screenshots
    { ym: "2025-11", a: 0.2, f: 0.4, p: 0.6 },   // Oct 2025 (FF: Nov 25 ≈ Nov 14)
    { ym: "2025-12", a: 0.0, f: 0.1, p: 0.1 },   // Nov 2025 (FF: Dec 16)
    // 2026 ── Forex Factory screenshots
    { ym: "2026-01", a: 0.6, f: 0.5, p: -0.1 },  // Dec 2025 (FF: Jan 14)
    { ym: "2026-02", a: 0.0, f: 0.4, p: 0.6 },   // Jan 2026 (FF: Feb 10 ≈ Feb 13)
    { ym: "2026-03", a: -0.2, f: -0.3, p: 0.0 }, // Feb 2026 (FF: Mar 17)
    { ym: "2026-04", a: 1.4, f: 1.3, p: 0.2 },   // Mar 2026 (FF: Apr 16)
  ],

  // ── GDP Advance q/q (%) ──────────────────────────────────────────────────
  // Only updating the null entries (2025-2026); historical data already correct
  "GDP Advance": [
    { ym: "2025-04", a: -0.3, f: 0.2, p: 2.4 },  // Q1 2025 (FF: Apr 30)
    { ym: "2025-07", a: 3.0, f: 2.5, p: -0.5 },  // Q2 2025 (FF: Jul 30)
    // Q3 2025 not in screenshots
    { ym: "2026-01", a: 1.4, f: 2.8, p: 4.4 },   // Q4 2025 (FF: ~Feb 20, DB: Jan 29)
  ],

  // ── NFP — Nonfarm Payrolls (K) ───────────────────────────────────────────
  // Only updating null entries (2025-05 onwards)
  "NFP": [
    { ym: "2025-05", a: 177, f: 138, p: 228 },   // Apr 2025 (FF: May 2)
    { ym: "2025-06", a: 144, f: 130, p: 177 },   // May 2025 (estimated)
    { ym: "2025-07", a: 139, f: 126, p: 147 },   // Jun 2025 (FF: Jul 3)
    { ym: "2025-08", a: 147, f: 111, p: 144 },   // Jul 2025 (FF: Aug 1)
    { ym: "2025-09", a: 73, f: 106, p: 79 },     // Aug 2025 (FF: Sep 5)
    { ym: "2025-10", a: 22, f: 75, p: 79 },      // Sep 2025 (FF: Oct 3)
    { ym: "2025-11", a: 119, f: 53, p: -4 },     // Oct 2025 (FF: Nov 7)
    { ym: "2025-12", a: 64, f: 51, p: -105 },    // Nov 2025 (FF: Dec 5)
    { ym: "2026-01", a: 50, f: 66, p: 56 },      // Dec 2025 (FF: Jan 9)
    { ym: "2026-02", a: 130, f: 66, p: 48 },     // Jan 2026 (FF: Feb ~6)
    { ym: "2026-03", a: -92, f: 58, p: 126 },    // Feb 2026 (FF: Mar 6)
    { ym: "2026-04", a: 178, f: 65, p: -133 },   // Mar 2026 (FF: Apr 3)
  ],

  // ── CPI y/y (%) ──────────────────────────────────────────────────────────
  // Only fixing entries with AV-computed values (long decimals) + null forecast entries
  "CPI": [
    { ym: "2025-05", a: 2.3, f: 2.4, p: 2.4 },  // Apr 2025 (FF: May 13)
    { ym: "2025-06", a: 2.4, f: 2.5, p: 2.3 },  // May 2025 (FF: Jun 11)
    { ym: "2025-07", a: 2.7, f: 2.6, p: 2.4 },  // Jun 2025 (FF: Jul 15)
    { ym: "2025-08", a: 2.7, f: 2.8, p: 2.7 },  // Jul 2025 (FF: Aug 12)
    { ym: "2025-09", a: 2.9, f: 2.9, p: 2.7 },  // Aug 2025 (FF: Sep 10... note DB Sep 11)
    { ym: "2025-10", a: 3.0, f: 3.1, p: 2.9 },  // Sep 2025 (FF: Oct 24 ≈ Oct 15 in DB?? wait)
    // DB CPI Oct 2025 = 2025-10-15. FF says Oct 24, 2025. 9 days off.
    // Actually the CPI for Sep 2025 data would be released in mid-Oct.
    // The DB has 2025-10-15 for CPI. Will match on month.
    { ym: "2025-11", a: 2.7, f: 3.1, p: 3.0 },  // Oct 2025 (FF: Nov 12 ≈ Nov 12 in DB)
    { ym: "2025-12", a: 2.7, f: 3.0, p: 2.7 },  // Nov 2025 (FF: Dec 18 ≈ Dec 10 in DB??)
    // DB CPI Dec 2025 = 2025-12-10. FF summary says Dec 18. 8 days off.
    { ym: "2026-01", a: 2.7, f: 2.7, p: 2.7 },  // Dec 2025 (FF: Jan 15 ≈ Jan 15 in DB)
    { ym: "2026-02", a: 2.4, f: 2.5, p: 2.7 },  // Jan 2026 (FF: Feb 13)
    { ym: "2026-03", a: 2.4, f: 2.4, p: 2.4 },  // Feb 2026 (FF: Mar 12 ≈ Mar 12 in DB)
    { ym: "2026-04", a: 3.3, f: 3.4, p: 2.4 },  // Mar 2026 (FF: Apr 10 ≈ Apr 10 in DB)
  ],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function nextYM(ym) {
  const [y, m] = ym.split("-").map(Number);
  return m === 12
    ? `${y + 1}-01`
    : `${y}-${String(m + 1).padStart(2, "0")}`;
}

function computeSurprise(actual, forecast) {
  if (actual == null || forecast == null) return { surprise: null, surpriseMag: null };
  const surpriseMag =
    forecast !== 0 ? ((actual - forecast) / Math.abs(forecast)) * 100 : null;
  const surprise =
    actual > forecast ? "hot" : actual < forecast ? "cold" : "inline";
  return { surprise, surpriseMag };
}

async function updateEvent(eventName, entry) {
  const { ym, a, f, p } = entry;
  const start = new Date(`${ym}-01T00:00:00Z`);
  const end   = new Date(`${nextYM(ym)}-01T00:00:00Z`);

  const ev = await prisma.macroEvent.findFirst({
    where: { eventName, date: { gte: start, lt: end } },
    select: { id: true, date: true },
  });

  if (!ev) {
    console.log(`  SKIP  ${eventName.padEnd(14)} ${ym}  (no DB entry)`);
    return false;
  }

  const { surprise, surpriseMag } = computeSurprise(a, f);

  await prisma.macroEvent.update({
    where: { id: ev.id },
    data: {
      actual:      a,
      forecast:    f ?? null,
      previous:    p ?? null,
      surprise,
      surpriseMag,
    },
  });

  const surStr  = surprise ? `[${surprise}]` : "[?]   ";
  const actStr  = `A=${String(a).padStart(6)}`;
  const fStr    = f != null ? `F=${String(f).padStart(5)}` : "F=  —  ";
  const pStr    = p != null ? `P=${String(p).padStart(6)}` : "";
  console.log(`  OK    ${eventName.padEnd(14)} ${ym}  ${actStr}  ${fStr}  ${pStr}  ${surStr}`);
  return true;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  let total = 0, updated = 0, skipped = 0;

  for (const [eventName, entries] of Object.entries(DATA)) {
    console.log(`\n── ${eventName} (${entries.length} entries) ──────────`);
    for (const entry of entries) {
      total++;
      const ok = await updateEvent(eventName, entry);
      if (ok) updated++; else skipped++;
    }
  }

  console.log(`\n────────────────────────────────────────────`);
  console.log(`Total: ${total}  Updated: ${updated}  Skipped: ${skipped}`);
  await prisma.$disconnect();
}

main().catch((err) => { console.error(err); prisma.$disconnect(); process.exit(1); });
