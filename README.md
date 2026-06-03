# onepercent — Personal Trading Dashboard

A full-stack trading journal and performance analytics platform built for active traders. Designed to replace fragmented spreadsheets with a structured system for logging trades, reviewing performance, and identifying edge in the market.

---

## Why I Built This

I trade crypto actively and needed a tool that matched how I actually work — with orderflow context, session-aware journaling, and detailed per-setup statistics. No existing tool gave me that level of granularity, so I built my own.

The goal: turn every trade into structured data, and surface patterns that improve decision-making over time.

---

## A Note on This Repo

This project is shared as a **foundation, not a finished product**.

It is not intended to be cloned and used as-is. Some sections — like **Resources** — are intentionally left sparse: the content I use personally draws on proprietary material that I can't redistribute.

The real value here is the structure itself. The idea is to use this codebase as a starting point, feed it to an LLM (Claude Code, Codex, etc.), and **customise it to fit your own trading system** — your setups, your frameworks, your workflow. Everything is designed to be adapted rather than adopted wholesale.

My personal version has significantly more data and content, but stays private.

A few examples of what you can ask Claude Code or Codex to do with this base:
- Add support for a different exchange (Binance, Bybit, Coinbase...) by describing the API
- Replace the Resources section with your own framework and notes
- Adjust the setup taxonomy, session labels, or emotion tags to match your process
- Add new statistics modules for the markets you actually trade

---

## Screenshots

**Dashboard — Calendar view with performance overview**
![Dashboard](public/screenshots/preview-dashboard.png)

**Analytics — Cumulative P&L, win rate, profit factor, long/short breakdown**
![Analytics](public/screenshots/preview-analytics.png)

**Statistics — Volume heatmap and market structure analysis**
![Statistics](public/screenshots/preview-statistics.png)

---

## Features

### Trading Journal
- Log trades with full context: entry/exit prices, stop loss, take profit, position size
- Track MAE/MFE (Maximum Adverse/Favorable Excursion) per trade
- Classify by session (RTH, London, Asia), regime (Range Bound / Trending), and setup type
- Tag orderflow triggers: SFP, Failed Auction, Absorption, CVD Divergence, Delta Divergence, and more
- Multi-location tagging: Value Area, VWAP, TPO levels, HTF support/resistance, CME levels
- Before/during/after trade notes + emotion and issue tracking
- Image attachments per trade (chart screenshots)

### Analytics
- Cumulative and monthly P&L charts
- Win rate, profit factor, expectancy, average R:R
- Long vs Short breakdown
- MAE/MFE capture rate analysis
- Filter by setup, session, direction, date range

### Statistics
- Historical market statistics for BTC and major assets
- Volume heatmap by hour and day of week
- Seasonality and weekday analysis
- Volume profile and market structure tracking

### Market Plans & Reviews
- Weekly outlook with macro thesis, key events, and bias
- Daily plan per trading day with pre-market notes
- End-of-day review with grade (A/B/C game)
- Link trades directly to daily plans

### Data Collector
- Structured observation logging per category: orderflow, TPO, market flows, divergences
- Track setups that played out vs. didn't — builds a feedback loop over time
- Economic events impact tracking

### Exchange Integrations
- Hyperliquid: auto-sync trade history via wallet address
- Blofin: sync via API credentials (stored client-side only, never on server)

### Daily Brief & Events
- Daily macro brief with rich text editor
- Economic calendar with key event tracking
- Macro events database with BTC/SPX reaction data

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Database | SQLite via Prisma ORM |
| Charts | Recharts |
| State | React Context + React Hook Form |
| Package Manager | npm |

---

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your API keys (Polygon.io, Alpha Vantage)

# Run database migrations
npx prisma migrate dev

# Seed default setups and categories
npm run db:seed

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
src/
├── app/                    # Next.js App Router pages and API routes
│   ├── api/                # REST API endpoints
│   ├── analytics/          # Performance analytics
│   ├── journal/            # Trade journal calendar
│   ├── marketplans/        # Weekly/daily market plans
│   ├── statistics/         # Market statistics
│   ├── data-collector/     # Observation logging
│   └── ...
├── components/             # Reusable UI components
├── lib/                    # Core logic (calculations, exchange libs)
├── contexts/               # React context providers
└── types/                  # TypeScript types
prisma/
├── schema.prisma           # Database schema
└── migrations/             # Migration history
```

---

## Environment Variables

```env
DATABASE_URL="file:./dev.db"
POLYGON_KEY=your_polygon_io_key        # Market data (volume, prices)
AV_KEY=your_alpha_vantage_key          # Additional market data
```

Exchange credentials (Blofin API key, Hyperliquid wallet) are entered directly in the app and stored in localStorage — they are never sent to or stored on the server.
