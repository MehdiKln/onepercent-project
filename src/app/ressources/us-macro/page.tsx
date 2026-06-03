"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "events", label: "High-Impact Events" },
  { id: "deepdive", label: "Event Deep Dives" },
  { id: "bonds", label: "Bonds & Rates" },
  { id: "fed", label: "Fed & Liquidity" },
  { id: "comm", label: "Fed Communication" },
  { id: "regimes", label: "Macro Regimes" },
  { id: "global", label: "Global Connections" },
  { id: "playbook", label: "Macro Playbook" },
];

const CATEGORY_COLORS: Record<string, string> = {
  Inflation: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  Labor: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  Growth: "bg-green-500/10 text-green-500 border-green-500/20",
  Activity: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  "Central Bank": "bg-red-500/10 text-red-500 border-red-500/20",
};

const IMPACT_STYLES: Record<string, string> = {
  extreme: "bg-red-500/10 text-red-400",
  high: "bg-orange-500/10 text-orange-400",
  medium: "bg-yellow-500/10 text-yellow-500",
};

const IMPACT_LABELS: Record<string, string> = {
  extreme: "Extreme",
  high: "High",
  medium: "Medium",
};

// ─── PART 1 DATA ──────────────────────────────────────────────────────────────
const EVENTS = [
  { name: "CPI", category: "Inflation", frequency: "Monthly", impact: "extreme", description: "Consumer Price Index — broadest measure of consumer-level inflation across all goods and services." },
  { name: "Core CPI", category: "Inflation", frequency: "Monthly", impact: "extreme", description: "CPI ex-food & energy. Fed's primary real-time inflation gauge between PCE releases." },
  { name: "PCE", category: "Inflation", frequency: "Monthly", impact: "high", description: "Personal Consumption Expenditures deflator — the Fed's official inflation measure." },
  { name: "Core PCE", category: "Inflation", frequency: "Monthly", impact: "extreme", description: "PCE ex-food & energy. The single number the Fed targets at 2%. Most important long-run gauge." },
  { name: "PPI", category: "Inflation", frequency: "Monthly", impact: "high", description: "Producer Price Index — wholesale/pipeline inflation. Leads CPI by 1–2 months. Feeds directly into PCE calculations." },
  { name: "Import Prices", category: "Inflation", frequency: "Monthly", impact: "medium", description: "Price of imported goods. Direct USD passthrough. Ex-petroleum is the cleanest signal." },
  { name: "Export Prices", category: "Inflation", frequency: "Monthly", impact: "medium", description: "Price of US exports — demand signal for US goods abroad." },
  { name: "NFP", category: "Labor", frequency: "Monthly (1st Fri)", impact: "extreme", description: "Nonfarm Payrolls — net jobs added ex-farm sector. The most-watched single macro number globally." },
  { name: "Unemployment Rate", category: "Labor", frequency: "Monthly (1st Fri)", impact: "extreme", description: "U-3 rate. Released with NFP. Any move of ±0.2% is significant. Fed's second mandate." },
  { name: "Average Hourly Earnings", category: "Labor", frequency: "Monthly (1st Fri)", impact: "high", description: "Wage growth m/m and y/y. Direct transmission to services inflation via labor cost pressure." },
  { name: "Initial Jobless Claims", category: "Labor", frequency: "Weekly (Thu 8:30am)", impact: "high", description: "New unemployment filings. Highest-frequency real-time labor data. The weekly Fed pulse check." },
  { name: "Continuing Claims", category: "Labor", frequency: "Weekly (Thu 8:30am)", impact: "medium", description: "People still claiming unemployment. Shows duration of unemployment — how long people stay out of work." },
  { name: "JOLTS", category: "Labor", frequency: "Monthly", impact: "high", description: "Job Openings & Labor Turnover. Quits rate is the key sub-index — best forward indicator of wage pressure." },
  { name: "GDP (Advance)", category: "Growth", frequency: "Quarterly", impact: "extreme", description: "First estimate of quarterly GDP. Released ~4 weeks after quarter ends. ~70% of data complete." },
  { name: "GDP (Preliminary)", category: "Growth", frequency: "Quarterly", impact: "high", description: "Second GDP estimate. More complete data. Revisions usually minor but can flip narrative." },
  { name: "GDP (Final)", category: "Growth", frequency: "Quarterly", impact: "medium", description: "Third and final GDP estimate. Most accurate. Market reaction typically muted — already priced." },
  { name: "Retail Sales", category: "Growth", frequency: "Monthly", impact: "extreme", description: "Consumer spending on goods. Consumer is 70% of GDP — retail sales is the monthly consumption pulse." },
  { name: "Durable Goods Orders", category: "Growth", frequency: "Monthly", impact: "high", description: "Orders for items lasting 3+ years. Capex proxy. Ex-defense, ex-aircraft is the clean signal." },
  { name: "Factory Orders", category: "Growth", frequency: "Monthly", impact: "medium", description: "Total manufacturing orders including non-durables. Broader than durable goods." },
  { name: "Personal Income", category: "Growth", frequency: "Monthly", impact: "high", description: "Total household income. Fuel for future consumer spending. Released same time as PCE." },
  { name: "Personal Spending", category: "Growth", frequency: "Monthly", impact: "high", description: "Total consumer expenditures. Same release as PCE and income. Real-time consumption data." },
  { name: "ISM Manufacturing PMI", category: "Activity", frequency: "Monthly (1st biz day)", impact: "extreme", description: "Survey of manufacturing purchasing managers. Above 50 = expansion. New Orders sub-index leads by 1–2 months." },
  { name: "ISM Services PMI", category: "Activity", frequency: "Monthly (3rd biz day)", impact: "extreme", description: "Survey of 80% of the US economy. Above 50 = expansion. Prices Paid sub-index is the key inflation signal." },
  { name: "S&P Global Mfg PMI", category: "Activity", frequency: "Monthly (flash then final)", impact: "medium", description: "Alternative manufacturing PMI. Released before ISM — useful preview of the ISM print." },
  { name: "S&P Global Services PMI", category: "Activity", frequency: "Monthly (flash then final)", impact: "medium", description: "Alternative services PMI. Earlier than ISM. Cross-check, not a replacement." },
  { name: "FOMC Rate Decision", category: "Central Bank", frequency: "8× per year (2pm ET)", impact: "extreme", description: "Federal funds rate target vote. The decision itself is almost always pre-priced — statement language is what moves markets." },
  { name: "FOMC Statement", category: "Central Bank", frequency: "8× per year", impact: "extreme", description: "Every word is deliberate. Language changes vs prior statement are the primary market-moving signal." },
  { name: "Dot Plot", category: "Central Bank", frequency: "4× per year (Mar/Jun/Sep/Dec)", impact: "extreme", description: "Each FOMC member's anonymous rate projection. Median dot defines the expected rate path. Long-run dot (r*) is critical." },
  { name: "Fed Press Conference", category: "Central Bank", frequency: "8× per year (2:30pm ET)", impact: "extreme", description: "Chair Q&A. Most volatile event of the calendar. Unexpected answers cause the largest market moves." },
  { name: "FOMC Minutes", category: "Central Bank", frequency: "8× per year (3-week lag)", impact: "high", description: "Detailed record of FOMC discussion. Reveals internal debate, dissent, and nuance not in the statement." },
];

// ─── PART 2 DATA ──────────────────────────────────────────────────────────────
const DEEP_DIVES = [
  {
    name: "CPI / Core CPI",
    category: "Inflation",
    what: "CPI measures monthly price changes paid by urban consumers across a fixed basket. Core CPI strips food and energy — volatile items outside the Fed's short-term control. Core CPI is what the Fed watches in real time between the slower PCE releases. Shelter (30%+ of CPI) is the dominant component and currently lags real rents by 12–18 months, creating structural distortion.",
    whyMarketsCare: "Inflation is the Fed's primary mandate. Every basis-point surprise on Core CPI reprices the entire rate path simultaneously — 2Y yields, USD, equities, gold, crypto all move within seconds. A 0.1% core miss/beat can move 2Y yields 10–15bps and SPX ±1.5%.",
    bullish: "Core CPI below expectations — disinflation confirmed, Fed can ease sooner. Bonds rally (yields fall), equities rally (lower discount rate), USD weakens, gold rallies, BTC rallies.",
    bearish: "Core CPI above expectations — inflation sticky, Fed higher for longer. 2Y yields spike, USD strengthens, equities sell off (growth/tech hardest), BTC dumps.",
    mechanics: "Drops 8:30am ET. Bond market reprices immediately (2Y most reactive). USD follows within seconds. Equities open at 9:30 with the new framework already set. Options are extremely expensive in the 30min window before release — avoid buying them.",
    components: ["Headline CPI m/m and y/y — initial shock reaction", "Core CPI m/m — the number that drives actual trading", "Shelter (30%+ of CPI) — lags real rents, currently distorting headline upward", "Services ex-shelter (Supercore) — Fed's most-watched, wages flowing through to prices", "Goods — often deflationary due to supply chain normalization", "Energy and food — excluded from core, but drive sentiment and headline confusion"],
    positioning: "Post-print, the first 5 minutes is algo noise. The 15–30 min reaction is the real direction. Watch whether the initial bond move holds. If yields spike on hot CPI but retrace within 20 min, equities will follow yields higher — that's the real trade.",
    interconnections: "Hot CPI → yields spike → USD up → JPY falls (carry builds) → EM stress → gold mixed (high rates bad, inflation hedge good) → equities fall hardest when yields move > 10bps. Cold CPI → full reversal of above → everything rallies simultaneously.",
    traps: ["Shelter distortion: Core CPI can print hot purely from lagged shelter even as real rents are collapsing — check core ex-shelter for true trend", "Base effects: easy year-ago comps can make y/y look great even when m/m is re-accelerating", "First print often reverses: the 5-min algo move frequently fades — the 30-min direction is the real one", "Consensus is not the market: the whisper number (buyside expectation) matters more than the official Bloomberg estimate"],
  },
  {
    name: "PCE / Core PCE",
    category: "Inflation",
    what: "The Fed's official inflation target. Core PCE y/y is the 2% target. PCE uses chain-weighting (consumers substitute cheaper alternatives), covers broader expenditure categories than CPI, and assigns less weight to shelter. Released monthly as part of Personal Income & Spending, approximately 4 weeks after the reference month. Because CPI and PPI drop first, traders can often calculate PCE before the release.",
    whyMarketsCare: "This is literally what the Fed targets. Powell cites it by name. But the lag (4 weeks) and predictability (using prior CPI/PPI) mean market reaction is usually smaller than CPI unless the estimate is significantly wrong. The trend — 3-month annualized Core PCE above or below 2.5% — is the key macro input.",
    bullish: "Core PCE declining toward 2% — Fed gets closer to cutting. Bonds rally, equities rally, gold rallies, USD weakens.",
    bearish: "Core PCE re-accelerating or stuck above 3% — delays any cuts. Yields rise, equities under pressure.",
    mechanics: "Released 8:30am ET alongside Personal Income and Spending. Because traders pre-calculate using CPI/PPI, the surprise factor is low. The real information is the 3-month annualized rate — is the trend credibly toward 2%?",
    components: ["Core PCE m/m — key number vs consensus", "Core PCE y/y — trend vs 2% target", "3-month annualized Core PCE — Fed's preferred trend gauge", "Services PCE — most stubborn, wage-driven", "Goods PCE — usually deflationary, providing offset", "Personal Income m/m — fuel for future consumption and inflation"],
    positioning: "Because PCE is largely predictable, don't size for a CPI-sized move. The real trade is the trend narrative: 6 consecutive Core PCE prints declining = credible Goldilocks → buy that dip, it's a gift.",
    interconnections: "PCE confirms what CPI suggested 2–3 weeks earlier. A persistent gap (CPI hot but PCE benign) usually comes from the shelter weighting difference — PCE will eventually converge but on a long lag.",
    traps: ["Don't trade PCE expecting CPI-style moves — the surprise factor is structurally smaller", "If CPI and PPI were both in line, PCE will almost certainly be in line — no trade setup", "The trend matters infinitely more than the single print"],
  },
  {
    name: "PPI",
    category: "Inflation",
    what: "Producer Price Index measures price changes at the wholesale/production level — before goods reach consumers. PPI leads CPI by 1–2 months. Specific PPI subcategories (portfolio management, hospital outpatient services, airfares) feed directly into PCE calculations, making PPI a tool for pre-calculating the PCE print weeks in advance.",
    whyMarketsCare: "PPI is a leading inflation signal and a PCE calculator input. Hot PPI = pipeline inflation building = future CPI/PCE pressure. Cold PPI = disinflation arriving in 1–2 months. PPI is released one day before CPI, giving traders a two-input picture to estimate PCE.",
    bullish: "PPI below expectations — disinflation in the pipeline, CPI and PCE will follow lower. Bonds rally, equities rally.",
    bearish: "PPI above expectations — inflation pipeline pressurized, CPI/PCE will stay elevated. Bonds sell, USD strengthens.",
    mechanics: "Released 8:30am ET. Market uses PPI + CPI to estimate PCE. The PCE-feed-through components (portfolio management, airfares, hospital services) are what traders focus on — not the headline.",
    components: ["Final Demand headline m/m", "Core PPI ex-food & energy — key trend indicator", "Core PPI ex-food, energy, and trade services — most stable, least noisy", "Trade services — highly volatile, distorts headline, strip it out", "PCE feed-through: portfolio management, hospital outpatient, airfares"],
    positioning: "PPI alone rarely moves markets significantly. Most useful as a confirmation signal and PCE calculator. A big PPI surprise can pre-move the market ahead of PCE — that's the trade.",
    interconnections: "Hot PPI chain: PPI → leads CPI in 1–2 months → PCE elevated → Fed delayed cuts → yields stay high → equities under pressure. Build the forward view from PPI.",
    traps: ["Trade services is pure noise — always strip it before forming a view", "PPI alone is a tier below CPI in market impact — don't oversize on PPI alone", "Goods PPI can be deflationary while services PPI stays hot — read both separately"],
  },
  {
    name: "NFP (Nonfarm Payrolls)",
    category: "Labor",
    what: "Net jobs added across all non-farm sectors. Released first Friday of each month at 8:30am ET alongside Unemployment Rate, Participation Rate, and Average Hourly Earnings. The most-anticipated monthly release globally. The establishment survey (payrolls) and household survey (unemployment rate) often diverge — both matter.",
    whyMarketsCare: "The Fed has a dual mandate: price stability AND maximum employment. Strong employment = Fed can maintain high rates without political pressure. Weak NFP = Fed forced to ease. NFP is also a direct consumption signal — jobs = income = spending = growth.",
    bullish: "NFP below expectations — labor cooling, less wage pressure, Fed has cover to cut. Bonds rally, equities rally (dovish pivot narrative), USD weakens, BTC often rallies.",
    bearish: "NFP well above expectations — labor tight, wage pressure intact, Fed stays hawkish. 2Y yields spike, USD rallies, equities fall especially if yields move > 10bps.",
    mechanics: "The whisper number (buyside informal estimate) matters as much as Bloomberg consensus. First reaction (0–5 min) is often wrong — wait. Read all three simultaneously: headline jobs, unemployment rate, and AHE. All three together = the real signal. Alone, any one of them can mislead.",
    components: ["Headline payrolls m/m — net jobs added", "Unemployment rate — any ±0.2% move is significant", "Average Hourly Earnings m/m and y/y — wage inflation, direct PCE feed", "Labor force participation rate — more workers = more supply = less wage pressure", "Prior month revisions — often large, can completely flip the interpretation", "Private vs government jobs — private is economically meaningful, government is fiscal noise", "Full-time vs part-time split — quality of job creation matters"],
    positioning: "NFP is the volatility event of the month. Size down by 50%+. The sweet spot for equities: Goldilocks NFP = in-line jobs + declining AHE. That combination means good growth with no inflation pressure — the ideal scenario.",
    interconnections: "Strong NFP → yields spike → USD up → JPY falls → EM stress → oil mixed → equities fall. Weak NFP → yield curve steepens (short rates fall fast) → USD weakens → risk rally → gold bid. BTC and crypto most sensitive to the USD/liquidity direction.",
    traps: ["Prior month revisions can flip the entire narrative — a 250k print with a -80k revision is actually 170k", "Seasonal adjustments massively distort January and summer months — huge surprises that often reverse", "High NFP + rising unemployment = more people entered the workforce (labor supply rose) — actually bearish for wages", "Household vs establishment divergence: one can show job losses while the other shows gains — creates confusion, use both"],
  },
  {
    name: "Initial Jobless Claims",
    category: "Labor",
    what: "Weekly count of new unemployment insurance filings. Released every Thursday 8:30am ET. The highest-frequency real-time labor data. The 4-week moving average smooths weekly noise from holidays and seasonal distortions.",
    whyMarketsCare: "Claims are the most timely leading indicator of labor market deterioration. Rising claims = layoffs accelerating = recession risk building. Low/falling claims = labor tight = no cuts needed. During cycle-turning periods, claims data can shift weekly rate expectations.",
    bullish: "Claims spiking to 300k+ — early recession signal. Bonds rally hard (aggressive cut pricing), equities fall initially, then rally when cuts arrive.",
    bearish: "Claims rising consistently but slowly — labor market cooling, Fed gets cover to stay on hold longer than expected.",
    mechanics: "Small weekly data — reaction is modest unless claims spike dramatically. 300k is the alert threshold. 350k+ is alarming. The 4-week average trend matters far more than any single week.",
    components: ["Initial claims headline vs consensus", "4-week moving average — the real trend signal", "Continuing claims — how long people stay unemployed", "Insured unemployment rate — a percentage measure"],
    positioning: "Claims alone rarely move markets > 0.3–0.5% on equities. Most useful as a weekly pulse check and trend signal. If claims trend up for 6+ consecutive weeks, it becomes a regime-changing narrative.",
    interconnections: "Rising claims trend → recession fear → bonds bid → Fed dovish pivot narrative → yield curve steepens → defensive assets outperform → USD mixed",
    traps: ["Single-week spikes are almost always noise — storms, holidays, state administrative backlogs", "Always look at the 4-week average, never a single week in isolation", "Low claims do not mean growth — labor can be tight in a slowdown that hasn't hit payrolls yet"],
  },
  {
    name: "JOLTS",
    category: "Labor",
    what: "Job Openings and Labor Turnover Survey. Monthly survey of job openings, hires, quits, and layoffs/discharges. The Quits Rate is the most important component — workers quit voluntarily only when they have better options available. Fed Chair Powell has explicitly cited JOLTS data as a key labor market gauge.",
    whyMarketsCare: "JOLTS reveals the supply/demand imbalance in labor. 1.7 job openings per unemployed worker (2022 peak) = employers bid against each other for workers = wage spiral. JOLTS openings falling = demand for labor cooling = less wage pressure = less inflation. The quits rate is the best real-time wage growth predictor.",
    bullish: "Job openings falling, quits rate declining — labor cooling without mass layoffs. The ideal soft-landing signal. Mild dovish repricing.",
    bearish: "Openings persistently high, quits rising — labor demand exceeds supply. Wage spiral risk. Fed stays hawkish.",
    mechanics: "Released ~5 weeks after the reference month — significant lag. By the time JOLTS publishes, NFP and claims have already given a more timely picture. But JOLTS provides structural detail that claims and NFP don't.",
    components: ["Job openings (millions) — total unfilled positions", "Quits rate — voluntary separations as % of employment (Fed's wage proxy)", "Hires rate — how many workers businesses added", "Layoffs and discharges — involuntary separations, leading recession signal if rising"],
    positioning: "JOLTS impact is smaller than NFP/CPI but can shift the narrative. A dramatic drop in openings with stable employment = ideal soft landing signal = buy equities on dip. Openings + quits both high = wage spiral risk = short bonds.",
    interconnections: "JOLTS openings → quits rate → wage growth → services PCE → Core PCE → Fed hawkishness → yields → equities. The full chain takes 3–6 months to play out.",
    traps: ["JOLTS lags by 5+ weeks — the market has already moved before the data confirms", "Openings can fall while quits stay high — workers still confident, wages still rising", "Never read single-month JOLTS alone — look at the 3-month trend in both openings and quits"],
  },
  {
    name: "GDP (Advance Estimate)",
    category: "Growth",
    what: "The first official measurement of quarterly economic growth. Released ~4 weeks after the quarter ends. Covers consumption (70%), investment, government spending, and net exports. Only ~70% of data is complete — subject to significant revision. But it's the first hard number, which makes it market-moving.",
    whyMarketsCare: "GDP is the broadest measure of economic health. Two negative consecutive quarters = technical recession. Markets react strongly to advance GDP because it reframes the entire macro narrative. GDP also contains the GDP Price Index (inflation within the GDP measure) — a Fed input.",
    bullish: "GDP above expectations with the GDP deflator in line — economy growing faster than feared. Equities rally if inflation isn't simultaneously spiking.",
    bearish: "GDP below expectations or negative — recession fears. Bonds rally hard, equities fall, USD weakens.",
    mechanics: "The Atlanta Fed GDPNow model is tracked in real time by traders — by the time official GDP releases, the estimate is already widely known. The surprise factor is lower than CPI. The GDP Price Index (deflator) matters almost as much as the real GDP headline.",
    components: ["Real GDP q/q annualized — headline number vs consensus", "Personal Consumption — 70% of GDP, the critical driver", "Private Fixed Investment — business investment and housing", "Government Spending — additive, often distorted by defense spending swings", "Net Exports — trade balance contribution, can swing significantly", "GDP Price Index (deflator) — inflation within the GDP measure, Fed-watched"],
    positioning: "The 2-year yield is the best single indicator to watch on GDP day. Strong GDP + 2Y rising = hawkish repricing = bearish for equities. Strong GDP + stable 2Y = already priced = equities can rally. The GDPNow model tells you if the print will be a surprise.",
    interconnections: "Strong GDP → confirms Fed hawkish → yields stay elevated → pressure on growth stocks. Weak GDP → recession pricing → yield curve steepens (cuts incoming) → bonds win, defensives win, then equities bottom.",
    traps: ["Inventory build can massively inflate headline GDP while underlying final demand is weak — traders strip out inventories", "Government spending spikes inflate GDP without real private sector growth — look at private domestic final demand", "Strong GDP + high inflation is NOT bullish for equities — it means the Fed stays hawkish longer"],
  },
  {
    name: "Retail Sales",
    category: "Growth",
    what: "Monthly measure of total receipts at retail establishments. Released mid-month for the prior month. The most timely and widely-watched consumption signal. Core Retail Sales (ex-autos) and Control Group (ex-autos, gas, food services, building materials) are the clean signals. Control Group feeds directly into the GDP consumption calculation.",
    whyMarketsCare: "Consumer spending is 70% of US GDP. Retail sales = the pulse of the consumer. Strong retail = economy fine, no recession = Fed can stay higher. Weak retail = consumer is buckling = recession risk = Fed must cut.",
    bullish: "Retail sales below expectations (especially control group) — consumer weakening. Bonds rally (cut pricing), equities initially fall, then recover when cuts arrive.",
    bearish: "Retail sales well above expectations — consumer is healthy, no recession, Fed stays hawkish. Yields rise, growth stocks fall.",
    mechanics: "Released mid-month. The Control Group is the number traders focus on — it feeds directly into GDP. A strong headline with a weak control group is a trap. Always strip autos (volatile, interest-rate sensitive) and gasoline (price-driven, not volume-driven) to get the real consumption trend.",
    components: ["Headline retail sales m/m vs consensus", "Ex-autos m/m — removes auto price/volume swings", "Ex-autos and gas — removes two volatile categories", "Control Group — the clean GDP input: ex-autos, gas, food services, building materials", "Online/non-store retailers — growing share, driven by Amazon seasonality"],
    positioning: "If control group misses by 0.3%+ = meaningful weakness. If it beats by 0.3%+ = hawkish signal. Combine with PCE spending data (released separately) for the full consumption picture.",
    interconnections: "Strong retail → consumer fine → GDP growth → no recession → Fed stays hawkish → yields up → USD up → gold down → growth stocks under pressure. Weak retail → recession fears → bonds bid → defensive assets outperform.",
    traps: ["Inflation distorts nominal retail: real retail (adjusted for CPI) can be negative even when the nominal number prints positive", "Weather distorts January, February (cold), and August (back-to-school timing shifts)", "Strong retail funded by credit card debt = unsustainable = watch credit card delinquency data as a leading indicator"],
  },
  {
    name: "ISM Manufacturing PMI",
    category: "Activity",
    what: "Survey of purchasing managers at manufacturing companies. 50 = neutral, above 50 = expansion, below 50 = contraction. Released first business day of each month at 10am ET for the prior month. Manufacturing has been in contraction (below 50) for much of 2023–2024, while services remained in expansion — the bifurcated economy.",
    whyMarketsCare: "ISM Manufacturing is one of the oldest leading indicators. New Orders leads the headline by 1–2 months. Employment sub-index influences NFP expectations. Prices Paid leads PPI. Used for cycle timing.",
    bullish: "ISM Manufacturing recovering above 50, especially New Orders rising — industrial recovery, capex spending, GDP acceleration. Risk assets bid.",
    bearish: "ISM Manufacturing deep below 48, especially New Orders collapsing — industrial recession, potential spillover to services and employment.",
    mechanics: "10am ET. Binary reaction: above/below 50. The New Orders index is the forward signal. Prices Paid is the inflation sub-index. Employment leads NFP by ~4 weeks.",
    components: ["Headline composite — above/below 50", "New Orders — leading indicator, 1–2 months ahead of headline", "Production — current output level", "Employment — manufacturing hiring, leads NFP", "Supplier Deliveries — longer delivery times = more demand (counterintuitively bullish during normal cycles)", "Prices Paid — manufacturing inflation, leads PPI"],
    positioning: "Manufacturing is only ~11% of US GDP. Don't oversize on ISM Manufacturing alone. Most important when combined with ISM Services. A manufacturing recovery while services PMI holds = early cycle setup — buy cyclicals.",
    interconnections: "ISM Manufacturing Prices Paid → PPI → CPI (1–2 month lead). ISM Manufacturing New Orders → industrial production → earnings for industrial, materials, energy sectors.",
    traps: ["Manufacturing is 11% of GDP — do not treat ISM Mfg as the economy. Services is 4× more important", "ISM and S&P Global PMI sometimes diverge significantly — trust ISM (larger sample, 70+ year history)", "Inventory rising + orders falling = demand destruction building → expect production to fall in 1–2 months"],
  },
  {
    name: "ISM Services PMI",
    category: "Activity",
    what: "Survey of purchasing managers in service-sector companies covering 80% of the US economy — finance, healthcare, hospitality, real estate, transportation, information. Released third business day of the month. The Prices Paid sub-index is one of the most watched inflation-leading indicators in macro.",
    whyMarketsCare: "Services is where jobs are, where wages flow, and where inflation has been most persistent. Strong ISM Services = tight economy = no cuts. ISM Services Prices Paid spiking = services inflation re-accelerating = Fed stuck. This is the 'last mile' of the Fed's inflation problem.",
    bullish: "ISM Services falling meaningfully, especially Prices Paid and Employment declining — services disinflation, labor market cooling. Dovish repricing. Bonds and equities both rally.",
    bearish: "ISM Services above 55 with Prices Paid spiking — services inflation re-accelerating. Fed cannot cut. Yields rise, equities under pressure.",
    mechanics: "10am ET. Prices Paid is the key number. If it falls while the composite stays above 50, that's Goldilocks — the economy is fine but inflation is coming down. That's the setup for sustained equity rally.",
    components: ["Headline composite — above/below 50 for the services sector", "Business Activity — current activity level, coincident indicator", "New Orders — forward demand, leads headline by 1 month", "Employment — services hiring, leads NFP expectations", "Prices Paid — THE key sub-index. Services inflation is the last mile problem", "Supplier Deliveries — supply chain conditions"],
    positioning: "ISM Services Prices Paid is arguably the most important monthly sub-index for the current disinflation narrative. A big drop = bond rally + equity surge. A re-acceleration = bond selloff + equities under pressure for weeks.",
    interconnections: "ISM Services hot → services PCE stuck → Core PCE above 2% → Fed hawkish → 2Y yields elevated → equity multiples compressed → growth stocks underperform. Full chain takes 2–3 months.",
    traps: ["A single-month drop in Prices Paid can trigger a massive rally — but mean reversion is fast. Don't hold a large position post-event", "Headline composite can stay above 50 while Prices Paid falls — that's Goldilocks, the most bullish combination", "ISM Services is more volatile than manufacturing — a ±3 point miss vs consensus is common, factor that into sizing"],
  },
  {
    name: "FOMC Rate Decision & Statement",
    category: "Central Bank",
    what: "Eight times per year, the FOMC votes on the Federal Funds Rate target. Decision released at 2pm ET. The statement is published simultaneously — a carefully worded document where every changed word vs the prior statement is deliberate. The rate itself is almost always pre-priced. The statement language is what moves markets.",
    whyMarketsCare: "Interest rates are the price of money. Every asset's valuation is discounted at the risk-free rate. The rate itself is a data point — the path is what matters. Statement language changes define the future path.",
    bullish: "Rate cut, or dovish statement (language shifting toward cuts, balanced risks) — lower discount rate, bonds rally, equities rally, USD weakens, gold rallies, BTC rallies.",
    bearish: "Rate hike, or hawkish statement (upside inflation risks, further tightening language) — yields spike, equities fall, USD strengthens.",
    mechanics: "2pm: Decision + Statement — immediate reaction on the rate level. 5–15 minutes of volatility as traders parse statement language changes. 2:30pm: Press Conference begins — Q&A often causes the larger sustained move. Watch 2Y yields in real time — they lead equities during FOMC.",
    components: ["Rate decision — the vote and new target range", "Statement language changes vs prior — every delta is intentional", "Risk balance language — 'risks are balanced' vs 'upside inflation risks'", "Forward guidance — any language about future meetings ('in coming meetings' = open-ended optionality)", "Growth and inflation assessment — has the Fed's view of the economy changed?", "Dot Plot (quarterly only) — median dot for current year and next year"],
    positioning: "Buy the rumor, sell the fact is extreme at FOMC. If the market has rallied 3 weeks into the meeting on cut expectations, the actual cut triggers profit-taking. Trade the second move (15–30 min after statement), not the first algo reaction.",
    interconnections: "Rate decision → 2Y reprices instantly → USD follows 2Y → equities reprice → gold → 10Y moves more slowly (growth component of inflation) → yield curve reshapes → equity sectors rotate based on new rate path",
    traps: ["Hawkish cut: Fed cuts 25bps but Powell is hawkish in Q&A → USD rallies, equities dump. One of the most brutal FOMC traps", "Dovish hold: Fed holds but statement shifts toward balanced risks → bigger rally than a priced-in cut", "Watch 2Y yield: if it FALLS after a hawkish surprise, the market is calling the Fed's bluff — that's the real signal"],
  },
  {
    name: "Dot Plot",
    category: "Central Bank",
    what: "Published 4× per year (March, June, September, December FOMC meetings). Each of 19 FOMC participants submits anonymous rate projections for year-end, 1-year, 2-year, and long-run. The median of all dots defines the market's baseline rate path expectation. The long-run dot (r* — the neutral rate) moved up in 2024, a huge structural market event.",
    whyMarketsCare: "The dot plot defines the PATH, not just the current level. If the median dot shows 3 cuts in 2025 but the market is pricing 2, that's a 25bp dovish surprise — massive repricing across all asset classes. The long-run dot tells you where rates ultimately settle — it changed the entire valuation framework when it shifted up.",
    bullish: "Dots shifting lower — more cuts projected, or lower long-run rate. Bonds rally hard, equities rally (lower discount rate), USD weakens.",
    bearish: "Dots shifting higher — fewer cuts, higher for longer, or higher neutral rate. Yields spike, equities fall, USD strengthens.",
    mechanics: "Released simultaneously with the statement. Traders react to the rate decision first, then pivot to the median 2025 dot, then to the long-run dot. Often the dot plot surprise is larger in market impact than the rate decision itself.",
    components: ["Median dot for current year — near-term rate path", "Median dot for next year — the most-watched, defines the cut/hike calendar", "Median 2-year dot — longer trajectory", "Long-run neutral rate (r*) — where rates settle in equilibrium. Structurally critical", "Dispersion of dots — wide distribution = internal disagreement = higher uncertainty premium", "Hawkish vs dovish dots count — how many members above/below median"],
    positioning: "Trade vs OIS (Overnight Index Swap) market pricing. If OIS prices 75bps of cuts and the median dot shows 50bps — hawkish surprise → yields spike 10bps+. If OIS prices 50bps and median shows 75bps — dovish surprise → bond rally.",
    interconnections: "Dots → rate path expectations → 2Y yield → USD → equity multiples → growth vs value rotation. A shift in the long-run r* dot re-prices the ENTIRE equity multiple framework — more important than any single rate decision.",
    traps: ["Dots are opinions, not commitments — they update every quarter and can be completely reversed by a single data print", "The dot plot is stale within 2 weeks — a single CPI print can make the dots look wrong immediately", "Median can mislead: if 10 dots are at 5.25% and 9 at 4.75%, median looks dovish but the majority is hawkish — count the distribution"],
  },
];

// ─── PART 3 DATA ──────────────────────────────────────────────────────────────
const BONDS_CONCEPTS = [
  {
    term: "Treasuries: Bills, Notes, Bonds",
    body: "US government debt instruments differentiated by maturity. T-Bills: 4-week to 52-week, zero-coupon, sold at a discount. The 3-month T-Bill yield tracks the Fed Funds Rate almost exactly and is the risk-free rate. Treasury Notes: 2-year to 10-year, semi-annual coupons. The 2Y and 10Y are the most globally watched. Treasury Bonds: 20-year and 30-year, longest maturities, most sensitive to inflation expectations and term premium. Each maturity reflects a different thing: short end = Fed policy expectations, long end = inflation + growth + term premium + fiscal risk.",
    points: [
      { label: "2Y Treasury", text: "Most sensitive to near-term Fed policy. Prices what the Fed will do over the next 2 years. The best real-time Fed indicator." },
      { label: "10Y Treasury", text: "The global benchmark. Mortgage rates, corporate spreads, equity discount rates — all anchored to the 10Y." },
      { label: "30Y Treasury", text: "Dominated by term premium and long-run inflation expectations. The least controlled by the Fed — most driven by the market." },
      { label: "3M T-Bill", text: "Tracks Fed Funds Rate. When 3M T-Bill yields more than 10Y, the yield curve is inverted — a classic recession signal." },
    ],
  },
  {
    term: "Price vs Yield — The Inverse Relationship",
    body: "Bond prices and yields move in OPPOSITE directions. Always. This is arithmetic. A bond pays a fixed coupon. If market interest rates rise, existing bonds with lower coupons become less valuable — their price falls. For those cheaper-priced bonds to attract buyers, their yield (return on the lower price) rises automatically. Conversely, when rates fall, existing higher-coupon bonds become more valuable — price rises, yield falls. Practical impact: when inflation fears spike → traders SELL bonds → prices FALL → yields RISE → stock discount rates rise → equity valuations compress.",
    points: [
      { label: "Rates rise", text: "Bond prices fall. Yields rise. Long-duration assets (growth stocks, real estate, VC) get crushed. Duration = your enemy." },
      { label: "Rates fall", text: "Bond prices rise. Yields fall. Long-duration assets re-rate sharply higher. Duration = your friend." },
      { label: "Duration sensitivity", text: "The longer the maturity, the more price moves for the same rate change. A 30Y bond moves 3–4× more than a 2Y note per basis point." },
      { label: "Practical proxy", text: "TLT (20Y+ bond ETF) rallying = yields falling. TLT dumping = yields spiking. Use it as a real-time bond direction indicator." },
    ],
  },
  {
    term: "The Yield Curve (2Y–10Y Spread)",
    body: "The yield curve plots Treasury yields across all maturities. The 2Y–10Y spread is the standard metric. Normal curve: 10Y yields more than 2Y. Rational — you demand more yield for lending money 10 years into the future (more uncertainty, more inflation risk). Inverted curve: 2Y yields more than 10Y. This happens when the Fed has hiked so aggressively that short rates exceed long rates — the market is pricing 'the Fed will eventually have to cut and growth will slow.' The inverted yield curve has preceded every US recession since the 1970s — but with 6–24 month timing lag.",
    points: [
      { label: "Normal (positive slope)", text: "10Y > 2Y. Economy healthy, banks profitable (borrow short, lend long), risk-on environment." },
      { label: "Inverted (negative slope)", text: "2Y > 10Y. Recession warning. Banks lose net interest margin. Credit conditions tighten. Historically reliable signal." },
      { label: "Steepening", text: "The spread is widening — either the short end is falling (bull steepen, cuts incoming) or long end is rising (bear steepen, term premium/inflation)." },
      { label: "Flattening", text: "Spread narrowing — often happens as a hike cycle progresses and the long end anchors on recession expectation." },
    ],
  },
  {
    term: "Bull vs Bear Steepening/Flattening",
    body: "These four regimes define how the yield curve is reshaping and what it means for markets. Bull steepening: short rates fall (Fed cutting) while long rates stay or rise slightly — the classic soft landing exit. The most risk-on curve configuration. Bear steepening: short rates hold while long rates rise (term premium expansion, fiscal concerns) — dangerous for equities because rising long rates increase the discount rate with no Fed easing as offset. Bull flattening: long rates fall (growth fears) while short hold. Bear flattening: short rates rise (hikes) while long hold. The most critical transition: inversion to re-steepening — historically correlates with recession onset or early cut cycle.",
    points: [
      { label: "Bull steepen", text: "Fed cutting in soft landing. Best scenario for risk assets. Buy equities, buy long bonds, sell USD, sell defensive assets." },
      { label: "Bear steepen", text: "Term premium rising, fiscal concerns, no cuts incoming. Dangerous for equities. Reduce duration, hold cash/short bonds." },
      { label: "Un-inversion signal", text: "Curve going from inverted to flat/positive — historically marks recession onset OR start of the cut cycle. High-alert regime change." },
      { label: "Trading application", text: "The yield curve is a macro regime identifier, not a trade entry tool. Use it to build your directional bias across asset classes." },
    ],
  },
  {
    term: "Real Yields vs Nominal Yields",
    body: "Nominal yield = what the bond says it pays (e.g., 4.5%). Real yield = nominal yield minus expected inflation. Real yield = purchasing power return. TIPS (Treasury Inflation-Protected Securities) give you the real yield directly. The 10Y real yield is one of the most critical macro variables — it determines the opportunity cost of holding ALL risky assets. When real yields are negative (2020–2021): cash and safe bonds lose purchasing power → investors flood into equities, crypto, real estate, gold. When real yields rise sharply (2022): the opposite — every asset class deflated because you could earn 2%+ real return from safe bonds.",
    points: [
      { label: "Real yield formula", text: "Real yield ≈ Nominal yield − Breakeven inflation (10Y nominal minus 10Y TIPS yield)" },
      { label: "Negative real yields", text: "Fuel for risk assets. You're penalized for holding cash in real terms. Forces capital into equities, real estate, gold, crypto." },
      { label: "Rising real yields", text: "The death of speculative assets. 2022: real yields went from −1% to +2% = 300bps shift = everything repriced 30–70% lower." },
      { label: "TIPS breakeven", text: "10Y Breakeven = 10Y nominal − 10Y TIPS yield = market's forward inflation expectation. A real-time inflation sentiment gauge." },
    ],
  },
  {
    term: "Why Yields Drive ALL Asset Prices",
    body: "Every asset price is derived from a discount rate — the rate at which future cash flows are worth something today. That discount rate is anchored to the risk-free rate (US Treasuries). Higher yields = higher discount rate = lower present value of future earnings = lower asset prices. This is why when the 10Y yield went from 1% to 5% (2022–2023), high-growth tech stocks (earnings far in the future) lost 60–80%. Value stocks (near-term cash flows) held up better. Gold has no cash flows — it competes with real yields directly. USD strengthens when US yields rise relative to other countries (capital flows toward higher returns).",
    points: [
      { label: "Growth equities", text: "Most sensitive. Higher yields = dramatically higher discount rate on distant earnings = massive P/E compression. The exact mechanism of the 2022 bear market." },
      { label: "Real estate", text: "Directly through mortgage rates (anchored to 10Y). Higher 10Y = higher 30Y mortgage = housing affordability collapses = demand falls." },
      { label: "Gold", text: "Inversely correlated with real yields. Gold pays no dividend — when real yields rise, gold's opportunity cost rises. Buy gold when real yields fall." },
      { label: "USD", text: "Higher US yields → global capital flows to US bonds for better return → demand for USD → USD strengthens. The US–Germany 2Y spread is the best EUR/USD predictor." },
    ],
  },
  {
    term: "Term Premium",
    body: "The extra yield investors demand for holding a long-term bond vs rolling short-term bills. Compensation for: inflation uncertainty over a 10–30 year period, liquidity risk, and fiscal risk (will the government remain solvent). When term premium is negative (2010–2021 era of QE), the yield curve is flat or inverted purely because central banks bought bonds aggressively — suppressing this compensation. When term premium rises (late 2023), long yields spike even WITHOUT Fed hikes. This is driven by: rising fiscal deficits, greater Treasury supply, loss of confidence in long-run inflation stability. Term premium rising = independent financial tightening that the Fed doesn't control.",
    points: [
      { label: "Why it matters", text: "Rising term premium tightens financial conditions even on pause — it's the market charging more for fiscal risk, independent of Fed decisions." },
      { label: "ACM model", text: "The NY Fed publishes an ACM term premium estimate. When it rises sharply, equities struggle even if the Fed isn't hiking." },
      { label: "Fiscal link", text: "Large deficits = more Treasury issuance = more supply → prices fall → yields rise → term premium rises. The 2023 episode was largely this." },
      { label: "2023 episode", text: "10Y went from 3.3% to 5% largely on rising term premium, NOT Fed hike expectations — a subtle but critical distinction for bond traders." },
    ],
  },
];

// ─── PART 4 DATA ──────────────────────────────────────────────────────────────
const FED_LIQUIDITY = [
  {
    term: "Rate Hikes and Cuts",
    body: "The Federal Funds Rate is the overnight lending rate between banks. Every hike raises the cost of borrowing throughout the economy — mortgages, auto loans, business credit, margin accounts all reprice higher. Rate cuts lower this cost and stimulate borrowing and spending. The transmission mechanism works through banks: higher Fed Funds → banks raise prime rate → consumers and businesses pay more to borrow → spending slows → inflation cools. The lag is 12–18 months. The Fed hikes today for conditions in 2025. This lag is why the Fed can over-hike — they're setting policy based on incomplete information about future conditions.",
    points: [
      { label: "Hike effect", text: "Slows borrowing, reduces spending, lowers asset prices (higher discount rate), cools inflation — but with a 12–18 month lag." },
      { label: "Cut effect", text: "Stimulates borrowing, increases spending, raises asset prices (lower discount rate), risks re-igniting inflation if premature." },
      { label: "Market timing", text: "The best time to buy risk assets is NOT when the Fed cuts — it's when the market believes the Fed WILL cut (3–6 months before the actual cut)." },
      { label: "Over-hike risk", text: "The Fed can hike too far while lag effects are still working. SVB March 2023 was the first casualty — stress in the banking system from rates rising faster than deposit rates." },
    ],
  },
  {
    term: "Forward Guidance",
    body: "The Fed's most powerful tool to shape expectations before any actual policy change. By signaling what they intend to do, the Fed changes financial conditions without moving rates. A single statement — 'we anticipate it will be appropriate to maintain the target range until…' — moves bond markets by billions of dollars. The forward guidance becomes the policy. Example: if the Fed signals 3 cuts in 2025, mortgage rates fall in 2024, housing market recovers, consumer confidence rises — all before a single rate is cut.",
    points: [
      { label: "Explicit guidance", text: "Specific thresholds: 'No hike until unemployment falls below X%.' Market can price the path precisely, reducing uncertainty premium." },
      { label: "Open-ended guidance", text: "'Meeting by meeting' = no commitment = higher uncertainty = higher term premium = wider distribution of rate outcomes." },
      { label: "Statement wording", text: "Removing 'some additional policy firming may be appropriate' is a dovish landmark. The market catches these changes word-for-word in real time." },
      { label: "CME FedWatch", text: "Futures market pricing the rate path in real time. If OIS prices 3 cuts and the Fed guides toward 2 — hawkish surprise → immediate yield spike." },
    ],
  },
  {
    term: "QE — Quantitative Easing",
    body: "When rates hit the zero lower bound, the Fed eases by purchasing Treasuries and Mortgage-Backed Securities (MBS), expanding its balance sheet. Three transmission channels: 1) Portfolio balance effect — the Fed buys bonds, sellers of those bonds move into riskier assets (equities, corporate bonds, real estate). 2) Direct yield suppression — absorbing supply forces yields lower than market equilibrium. 3) Signaling — QE signals rates will stay low, compresses term premium. Fed balance sheet grew from $900B (pre-2008) to $9T (2022 peak).",
    points: [
      { label: "Direct mechanism", text: "Fed buys Treasuries/MBS → reduces supply in market → prices rise → yields fall → financial conditions ease throughout economy." },
      { label: "Wealth effect", text: "Lower yields push investors into equities → equity prices rise → households feel wealthier → spending increases → GDP grows." },
      { label: "Inflation risk", text: "QE creates bank reserves. Those reserves don't directly cause inflation (banks hold them) but they provide the fuel if lending accelerates." },
      { label: "Taper", text: "When QE slows (taper), the tailwind for risk assets fades. 'Taper tantrum' (2013) — markets sold off violently just on the announcement." },
    ],
  },
  {
    term: "QT — Quantitative Tightening",
    body: "The reverse of QE. The Fed allows maturing bonds to roll off the balance sheet without reinvestment, or actively sells bonds. This contracts the balance sheet, drains bank reserves, and re-tightens financial conditions. Ongoing since mid-2022. QT works through an opaque channel — bank reserves, Treasury supply, repo market liquidity — unlike rate hikes which have a known transmission. The risk: drain reserves too far and repo markets seize (as in September 2019, forcing an emergency reserve injection and premature end to QT).",
    points: [
      { label: "Mechanism", text: "Fed stops reinvesting → Treasury issues new bonds to replace → more supply in market → yields rise on supply pressure → financial conditions tighten." },
      { label: "Balance sheet target", text: "Fed aims for ~$6–6.5T. At $60–95B/month runoff. QT pace can slow (as it did in 2024) before stopping — the pace change itself is market-moving." },
      { label: "Reserve drain", text: "QT drains bank reserves. When reserves hit the 'ample' floor, money market stress emerges — overnight rates spike above target. Forces QT stop." },
      { label: "Market impact", text: "QT is a slow, grinding headwind that reduces global liquidity over months. Not a single event. Risk assets underperform during high-pace QT regimes." },
    ],
  },
  {
    term: "Reverse Repo (RRP) & the Liquidity Cycle",
    body: "The Fed's Reverse Repo Facility (RRP) lets money market funds and banks park excess cash at the Fed overnight at the Fed Funds rate. During 2021–2023, RRP balances swelled to $2.5T — money parked at the Fed, NOT in the financial system, NOT supporting asset prices. As RRP drained (money left the facility and flowed into T-Bills and markets), that liquidity re-entered the system — a bullish tailwind for risk assets. The RRP drain was a major driver of the 2023–2024 equity bull market even while QT was ongoing.",
    points: [
      { label: "RRP rising", text: "Excess liquidity being parked at the Fed. Not in the market. Neutral to slightly bearish for risk assets — money is sitting idle." },
      { label: "RRP draining", text: "Money leaving the facility and entering financial system. Bullish liquidity tailwind for risk assets — new buying power entering." },
      { label: "Monitoring", text: "Track NY Fed RRP daily balance. When it approaches zero, the liquidity tailwind is exhausted. The next phase = bank reserve drain (far more dangerous for markets)." },
      { label: "TGA effect", text: "Treasury General Account (government's checking account). TGA refill = liquidity drain (money leaves banks to fund government). TGA drawdown = liquidity injection into the system." },
    ],
  },
  {
    term: "Global Liquidity Framework",
    body: "Markets respond to GLOBAL liquidity, not just the Fed. Key inputs: Fed balance sheet change + RRP change + TGA change + Bank of Japan balance sheet + ECB balance sheet + PBoC (China) stimulus. Global liquidity = the sum of all major central bank balance sheets minus sterilizing factors. When global liquidity expands, ALL risk assets (equities, crypto, gold, EM) tend to rally. When it contracts (2022), everything falls simultaneously. Bitcoin tracks global M2 money supply more closely than any other factor — it has no earnings anchor, just pure liquidity sensitivity. Global M2 leads BTC by approximately 3–6 months.",
    points: [
      { label: "Liquidity = fuel", text: "Excess liquidity needs somewhere to go. When banks are flooded with reserves, they reach for yield — equities, bonds, real estate, crypto all inflate." },
      { label: "Cross-central-bank offset", text: "Even if the Fed is tightening, aggressive BoJ easing partially offsets it globally. In 2023, BoJ QE helped buffer Fed QT impact on global markets." },
      { label: "BTC correlation", text: "BTC has the highest correlation to global M2 money supply of any liquid asset class. Rising global M2 → BTC rallies. Contracting M2 → BTC falls. 3–6 month lead time." },
      { label: "Leading signal", text: "Global liquidity changes lead asset prices by 3–6 months. Build the bias now from liquidity data, execute the trade 3 months later." },
    ],
  },
];

// ─── PART 5 DATA ──────────────────────────────────────────────────────────────
const FED_COMM = [
  {
    term: "Hawkish vs Dovish — The Full Spectrum",
    body: "These two words define the entire spectrum of Fed communication. Hawkish = tightening bias. Priority: price stability over growth. Willing to cause unemployment to kill inflation. Dovish = easing bias. Priority: employment and growth. Tolerates higher inflation to protect the economy. Most Fed members sit somewhere in between and shift over time as data changes. The market's job: place EVERY speech, statement, and interview on this spectrum and reprice rate expectations accordingly. A single word change in a prepared speech can move the entire yield curve.",
    points: [
      { label: "Hawkish signals", text: "'Inflation is not yet at target', 'we remain committed to 2%', 'the job is not done', 'additional firming may be appropriate', focus on upside inflation risks." },
      { label: "Dovish signals", text: "'Risks are now balanced', 'disinflation is ongoing', 'labor market is cooling appropriately', 'we can afford to be patient', mention of downside risks to growth." },
      { label: "Hawkish market reaction", text: "2Y yields spike, USD rallies, equities fall (growth/tech hardest), gold falls initially, BTC dumps, JPY weakens (carry builds)." },
      { label: "Dovish market reaction", text: "2Y yields fall, USD weakens, equities rally (growth leads), gold rallies, BTC rallies, JPY strengthens if carry unwinds." },
    ],
  },
  {
    term: "Reading Fed Speeches — The Methodology",
    body: "Fed communication is a precise science. Every word in a prepared speech is reviewed by multiple people. The most important technique: compare this speech to the LAST speech from the same official. What changed? New language that wasn't there before = deliberate signal. Added emphasis on inflation concerns = hawkish shift. New mention of labor market risks = dovish shift. The priority order for speeches: Fed Chair (always top priority) > Vice Chair > NY Fed President (voting, closely aligned with Chair) > other FOMC voters > non-voters (signal internal debate but don't vote).",
    points: [
      { label: "Data-dependency language", text: "'We will be guided by incoming data' = no preset path = uncertainty = market must reprice after every single data release." },
      { label: "Gradualism signal", text: "'Proceed carefully' = slower pace than expected. 'Methodical' = same. Both are dovish-leaning signals for the near-term pace." },
      { label: "Risk balance language", text: "'Upside risks to inflation' = hawkish. 'Downside risks to growth' = dovish. 'Risks are balanced' = neutral pivot point — often the first dovish signal." },
      { label: "Meeting-by-meeting", text: "No forward commitment = pure optionality = the market must make its own assumptions = more volatility at every data release." },
    ],
  },
  {
    term: "Language Shifts — The Subtle Signals",
    body: "The most profitable edge in FOMC trading is catching language shifts before the market fully prices them. Track the exact phrases from statement to statement. The Fed publishes side-by-side statement comparisons (NY Fed). Every removed phrase or added phrase is a committee vote. Historical examples: September 2023 — statement added 'financial conditions have tightened significantly' = Fed acknowledging markets are doing tightening for them = implicit dovish pivot. March 2023 — added 'some additional policy firming may be appropriate' → removing that phrase later signaled the hike cycle was ending.",
    points: [
      { label: "Removal of hawkish language", text: "Removing 'ongoing increases may be appropriate' or 'additional policy firming' = the hiking cycle is over or turning. Buy bonds." },
      { label: "Addition of growth concern", text: "'Downside risks to growth have increased' = the Fed sees what markets saw months ago. Dovish pivot incoming." },
      { label: "Unanimous vs dissent", text: "A dissenting vote (even one member) signals internal tension and amplifies uncertainty. Watch for member dissents in the statement footnote." },
      { label: "Tool to use", text: "Use the Fed statement comparison tool (NY Fed website publishes side-by-side). Every delta from prior statement is a signal — build the discipline to read it in real time." },
    ],
  },
  {
    term: "Common FOMC Trading Traps",
    body: "The most experienced traders get burned repeatedly by FOMC. The primary trap: you correctly anticipate the dovish/hawkish outcome, position ahead, the decision confirms your view — and the market moves against you. Why? The decision was already priced. You were buying the anticipation for months, and now at the event, everyone who front-ran is selling (profit-taking). This is 'buy the rumor, sell the fact' — the most reliable pattern around FOMC events.",
    points: [
      { label: "Hawkish cut trap", text: "Fed cuts 25bps but press conference is hawkish ('data-dependent, don't expect consecutive cuts'). USD rallies. Equities dump. Bonds sell. The worst trap for dovish bettors." },
      { label: "Dovish hold", text: "Fed holds rates but statement signals balanced risks → often a bigger rally than a priced-in cut. The surprise is in the language, not the action." },
      { label: "Buy rumor, sell fact", text: "If bonds rallied 3 weeks into FOMC on cut expectations, the actual cut triggers profit-taking → yields bounce → equities dip 30 min after a 'dovish' event." },
      { label: "Trade the second move", text: "Don't trade the first 5 minutes. The real direction emerges 15–30 min after the statement, after algos are done. Trade the second reaction, not the first." },
    ],
  },
];

// ─── PART 6 DATA ──────────────────────────────────────────────────────────────
const MACRO_REGIMES = [
  {
    term: "Regime 1 — Inflationary Growth (Reflation)",
    body: "Growth ↑ + Inflation ↑. The classic early-to-mid cycle regime. After a recession, fiscal and monetary stimulus kicks in hard. Demand recovers before supply can catch up. Both growth and inflation are rising simultaneously. The Fed is behind the curve — they let inflation run initially, calling it 'transitory.' This is the 'everything rally' phase: commodities, equities, crypto, real estate all inflate at once. Example: 2020–2021 post-COVID fiscal bazooka + zero rates + $9T balance sheet.",
    points: [
      { label: "USD", text: "Tends to weaken — capital chases higher-beta assets globally, away from safe USD." },
      { label: "Yields", text: "Rise (especially long end). Nominal yields up as inflation expectations build. Curve steepens." },
      { label: "Equities", text: "Strong across the board. Cyclicals, materials, energy, financials lead. Value outperforms growth (rising rates hurt long-duration assets)." },
      { label: "Best assets", text: "Commodities, energy stocks, financials, EM equities, BTC (risk-on + inflation hedge narrative). Avoid long-duration bonds." },
      { label: "Worst assets", text: "Long-duration Treasuries, growth/tech stocks (rates rising compresses their multiples). USD." },
      { label: "Fed reaction", text: "Initially accommodative, eventually forced to hike. The hike cycle ends this regime and transitions to either Goldilocks or Stagflation." },
    ],
  },
  {
    term: "Regime 2 — Disinflation Growth (Goldilocks)",
    body: "Growth ↑ + Inflation ↓. The holy grail of macro regimes. Economy is growing but inflation is declining — the Fed can ease without stoking inflation. Risk assets perform extremely well across the board. This is the soft-landing scenario. The path of least resistance is higher for equities, especially growth/tech. Examples: 1995–1998 (Greenspan soft landing), tentative 2023–2024 (inflation falling while economy held up). Rarest regime — it requires the economy to decelerate gently enough to cool inflation without tipping into recession.",
    points: [
      { label: "USD", text: "Weakens as rate cut expectations grow. But strong US economy provides support — net: mild weakening or range-bound." },
      { label: "Yields", text: "Fall, especially the front end (2Y). Curve steepens (bull steepening) as short rates fall faster than long rates." },
      { label: "Equities", text: "Best environment. Growth stocks rally hard (lower rates = higher multiples). Breadth expands. Small caps often participate." },
      { label: "Best assets", text: "Long-duration equities (tech, growth), long-duration bonds (huge rally), gold (falling real yields + falling USD), BTC." },
      { label: "Worst assets", text: "Short USD, short commodities (if demand also softens), defensive sectors underperform growth." },
      { label: "Fed reaction", text: "Begin cutting cycle. 'Disinflation is ongoing, labor market has cooled appropriately.' The dovish pivot narrative accelerates." },
    ],
  },
  {
    term: "Regime 3 — Recession / Deflation",
    body: "Growth ↓ + Inflation ↓. The economy is contracting and prices are falling or growing very slowly. Central banks ease aggressively. Corporate earnings collapse. Unemployment rises. 'Cash is king' or 'bonds are king.' Safe haven assets outperform. Critically: equity markets bottom BEFORE the recession ends — the forward-looking nature of markets means they turn 6–9 months before the economic data confirms recovery. The opportunity is to buy at the darkest point, when the macro news is still terrible. Examples: 2008–2009, Q1 2020.",
    points: [
      { label: "USD", text: "Initially strengthens sharply (flight to safety + global deleveraging causes USD demand). Can weaken later when QE floods the system." },
      { label: "Yields", text: "Crash as the Fed cuts aggressively. The entire front end collapses. Long end can lag if QE crowds out private demand initially." },
      { label: "Equities", text: "Bear market. The opportunity is finding the bottom — when credit spreads peak, when VIX peaks, when the Fed pivots. Front-run the recovery." },
      { label: "Best assets", text: "Short-dated Treasuries (safe yield), long Treasuries (rate bet on aggressive cuts), USD (short-term), then equities at the cycle bottom." },
      { label: "Worst assets", text: "Equities (earnings falling), high-yield bonds (default risk), commodities (demand collapsing), crypto (risk-off)." },
      { label: "Fed reaction", text: "Emergency cuts to zero. QE launched. Forward guidance maximally dovish. Every tool deployed — the question is whether it works." },
    ],
  },
  {
    term: "Regime 4 — Stagflation (The Worst Regime)",
    body: "Growth ↓ + Inflation ↑. The most dangerous regime for markets and the most difficult for the Fed. The economy is weakening but inflation is elevated — so the Fed CANNOT cut (would worsen inflation) but also CANNOT hike further (would worsen the recession). There is no good policy option. Stagflation destroys the traditional 60/40 portfolio because stocks AND bonds fall simultaneously. Examples: 1970s oil crises, partial 2022 (growth slowing while inflation peaked), 2025 risk scenario if tariffs drive inflation higher while growth slows.",
    points: [
      { label: "USD", text: "Mixed — inflation is bad for USD but the Fed hiking despite recession can be USD-supportive short-term. High volatility, no clean directional bias." },
      { label: "Yields", text: "Stay elevated or keep rising despite economic weakness — that's what makes this so painful. No bond relief because inflation is still high." },
      { label: "Equities", text: "Terrible. Earnings fall (slowing economy) AND multiples compress (high rates). The double-hit regime." },
      { label: "Best assets", text: "Gold (historically best stagflation asset), energy commodities (often the cause of stagflation), short-duration T-Bills, TIPS (inflation-linked bonds)." },
      { label: "Worst assets", text: "Growth equities, long-duration bonds, EM assets. Everything except real assets and cash." },
      { label: "Fed reaction", text: "The impossible choice: Volcker 1979 (accept deep recession to kill inflation) or 1970s (accept inflation to avoid recession). Both outcomes are painful." },
    ],
  },
  {
    term: "Regime Transitions — Reading the Signals",
    body: "The biggest alpha in macro trading comes from identifying regime transitions 3–6 months before they're consensus. Markets price regimes in advance — by the time the media announces a 'soft landing' or 'recession,' the regime is already priced. Key signals to watch: the inflection in leading indicators (ISM New Orders, initial claims, yield curve), the change in Fed language (the first dovish pivot word = Goldilocks incoming), credit spreads (high-yield widening = recession coming 6–12 months ahead), and commodity prices (rising = reflation, falling = deflation, rising despite weak economy = stagflation).",
    points: [
      { label: "Reflation → Goldilocks", text: "Signal: inflation data rolls over m/m while growth stays firm. Fed begins softening language. Sell commodities, buy growth equities, buy bonds." },
      { label: "Goldilocks → Overheating", text: "Signal: ISM Services Prices Paid re-accelerates, NFP refuses to slow, claims stay very low. Fed must pivot hawkish again. Sell growth, buy value, buy energy." },
      { label: "Goldilocks → Recession", text: "Signal: leading indicators (PMI New Orders, claims, retail sales) inflect downward together. Yield curve steepens as short rates fall. Rotate to long bonds, gold, defensives." },
      { label: "Recession → Reflation", text: "Signal: Fed pivot confirmed, fiscal stimulus incoming, leading indicators bottoming. Buy cyclicals, commodities, high-beta. This is the decade trade — front-run the recovery." },
    ],
  },
];

// ─── PART 7 DATA ──────────────────────────────────────────────────────────────
const GLOBAL_INTER = [
  {
    term: "USD as the Reserve Currency",
    body: "The US dollar is held in ~60% of global foreign exchange reserves. International trade — especially commodities — is predominantly priced and settled in USD. When the USD strengthens: EM countries that borrowed in USD face higher debt burdens; commodities become more expensive in local currency; global capital flows to the US for higher yields; global liquidity contracts. The DXY (weighted basket: EUR, JPY, GBP, CAD, SEK, CHF) is the primary USD strength gauge. A rising DXY = global liquidity tightening. A falling DXY = global liquidity easing. This is why USD direction is the single most important macro variable for global asset allocation.",
    points: [
      { label: "USD up", text: "Global tightening. EM markets under pressure. Commodities (dollar-priced) struggle. Global liquidity contracts. BTC typically falls." },
      { label: "USD down", text: "Global easing. EM assets rally. Commodities bid. Global liquidity expands. BTC typically rallies. Best environment for non-US equities." },
      { label: "DXY and BTC", text: "DXY and BTC have a strong multi-month negative correlation. When DXY peaks and rolls over, BTC typically begins its next major rally cycle." },
      { label: "Petrodollar", text: "Oil is priced in USD. Strong USD = oil effectively more expensive for non-US buyers = demand suppression = oil price headwind." },
    ],
  },
  {
    term: "Oil → Inflation → Fed Loop",
    body: "Oil prices feed directly into headline CPI (energy component ~7%) and indirectly into Core CPI through transportation costs, manufacturing inputs, and food production. When oil spikes: CPI rises immediately → the Fed must respond or at minimum signal willingness → yields rise → financial conditions tighten. When oil falls: CPI drops fast → gives the Fed room to cut → bonds rally → risk assets reprice higher. Geopolitical events (OPEC supply cuts, Middle East conflict, Russia-Ukraine) therefore become direct macro trading events — they change the Fed's inflation calculus.",
    points: [
      { label: "Oil spike", text: "CPI goes up. Core CPI partially follows (freight, chemicals, food packaging). Fed stays hawkish longer. Real income hit = growth risk = stagflation scenario." },
      { label: "Oil crash", text: "Headline CPI base effects become very favorable in 12 months. Fed has more room to ease. Consumer spending power increases (a tax cut equivalent)." },
      { label: "OPEC supply cuts", text: "Price support for oil → inflation stickier → Fed cannot ease as quickly → tighter financial conditions persist." },
      { label: "Trading rule", text: "If WTI is up 20% into a CPI print, expect upside headline surprise. If oil has fallen 30% over 3 months, expect favorable CPI base effects in the next 2–3 prints." },
    ],
  },
  {
    term: "JPY & the Carry Trade",
    body: "Japan has maintained near-zero or negative interest rates for decades (BoJ). This makes the JPY the world's primary funding currency for carry trades. The trade: borrow cheaply in JPY at 0% → convert to USD → invest in higher-yielding assets (US Treasuries at 5%, EM bonds, equities, crypto). The carry = the yield differential. Hundreds of billions in JPY carry trades are estimated outstanding at any given time. When carry builds: JPY weakens steadily, high-yield assets inflate. When carry unwinds: JPY surges violently (short-covering of JPY positions) and ALL funded assets sell off simultaneously — one of the most violent cross-asset correlations in global macro.",
    points: [
      { label: "Carry build dynamics", text: "BoJ holds at 0%. US rates at 5%. Borrow JPY at 0%, buy US Treasuries at 5% = 5% risk-free carry. Demand for USD/JPY longs → JPY weakens continuously." },
      { label: "Carry unwind triggers", text: "BoJ hikes (or signals hikes) OR US rates fall rapidly → the rate differential narrows → carry trade less profitable → unwind → buy JPY back → sell everything funded with it." },
      { label: "August 2024 unwind", text: "BoJ unexpectedly hiked. USD/JPY fell 10 yen in days. SPX dropped 3–4%. BTC dropped 15%+. Crypto markets lost $200B+ in 72 hours. All from one currency move." },
      { label: "USD/JPY as risk gauge", text: "USD/JPY rising = carry trade building = risk-on. USD/JPY falling sharply (rapidly) = carry unwind = everything else about to sell off hard. Watch it in real time." },
    ],
  },
  {
    term: "US Yields → Global Capital Flows",
    body: "When US yields are the highest among developed economies, global capital flows to the US: buy USD → buy US Treasuries → invest in US equities. This supports USD, increases demand for US bonds (partially suppressing yields), and drains capital from other regions. When US yields fall relative to other economies (ECB stops cutting, BoJ hikes), capital rotates OUT of the US: sell USD, buy EUR/JPY assets. This weakens USD, reduces demand for Treasuries, and benefits non-US equities — which also get a double tailwind from both local performance and FX gains against USD.",
    points: [
      { label: "US yields highest globally", text: "Capital flows to US. USD strengthens. EM currencies weaken. Non-US equities underperform on a USD-adjusted basis even if local performance is fine." },
      { label: "US yields falling vs peers", text: "Capital rotates out of US. USD weakens. Non-US equities outperform — both in local currency AND USD-adjusted terms." },
      { label: "EUR/USD key driver", text: "EUR/USD tracks the US–Germany 2Y rate spread with high fidelity. When US yields fall relative to German yields, EUR/USD rallies." },
      { label: "2025 rotation risk", text: "If ECB pauses and Fed keeps cutting, the US-Europe differential narrows → EUR strengthens → USD weakens → European equities outperform on a USD-adjusted basis." },
    ],
  },
];

// ─── PART 8 DATA ──────────────────────────────────────────────────────────────
const PLAYBOOK = [
  {
    term: "The Macro Bias Framework — 4-Step Process",
    body: "The macro playbook requires combining three inputs simultaneously to identify the regime: the inflation trend, the labor/growth trend, and the Fed's reaction function. These three together determine which of the four regimes you're in AND the direction of travel within that regime. The bias then drives your directional tilt across all asset classes. Build the bias BEFORE events — then let each release confirm or challenge it. You should never walk into a major data release without a pre-existing macro bias.",
    points: [
      { label: "Step 1: Inflation trend", text: "Is Core CPI/PCE falling, flat, or rising on a 3-month annualized basis? Falling toward 2% = dovish pressure building. Rising above 3% = hawkish. Flat = wait for confirmation." },
      { label: "Step 2: Labor/growth trend", text: "Is the economy healthy or weakening? Monitor NFP trend (3-month average), initial claims trend, ISM New Orders, retail sales control group. Rising = no recession fear. Falling = recession risk building." },
      { label: "Step 3: Fed position", text: "Is the Fed ahead of, in line with, or behind the data? Hawkish Fed + cooling data = peak hawkishness incoming = best time to build risk positions. Dovish Fed + sticky inflation = policy mistake risk." },
      { label: "Step 4: Regime identification", text: "Combine 1–3 to place yourself in one of the four regimes. Then assign asset class tilts accordingly. Revisit after every major data release." },
    ],
  },
  {
    term: "IF / THEN Decision Matrix",
    body: "For each combination of inflation and labor/growth trends, there is a most-probable asset class reaction and Fed response. This matrix is the core actionable tool — use it to define your bias before each week's data calendar, then let the data confirm or deny.",
    points: [
      { label: "Inflation ↓ + Labor strong", text: "GOLDILOCKS. Buy equities (growth leads), buy long bonds, sell USD, buy gold, buy BTC. The Fed can cut without stoking inflation — ride the wave aggressively." },
      { label: "Inflation ↓ + Labor weak", text: "RECESSION FEAR. Buy long Treasuries (biggest winner), buy gold, rotate to defensive equities. Wait for equity bottom before adding beta — it comes when Fed pivots." },
      { label: "Inflation ↑ + Labor strong", text: "OVERHEATING. Sell long bonds, sell growth equities, buy USD, buy energy/commodities. The Fed must stay hawkish or hike again. Duration is your enemy." },
      { label: "Inflation ↑ + Labor weak", text: "STAGFLATION. Buy gold, buy energy commodities, hold short-duration T-Bills. Avoid equities AND long bonds. Survival mode — preserve capital until regime clarity emerges." },
      { label: "Fed dovish surprise", text: "Buy everything — but check WHY. If dovish because inflation is beaten = buy equities hard and fast. If dovish because recession fear = buy bonds first, then equities after capitulation." },
      { label: "Fed hawkish surprise", text: "Sell growth equities, buy USD, sell bonds — especially the long end. Duration is your maximum risk factor. The longer the duration, the larger the drawdown." },
    ],
  },
  {
    term: "Risk-On vs Risk-Off — Reading the Environment",
    body: "Every macro environment produces a risk-on or risk-off bias. Risk-on: investors are taking risk, equities rallying, credit spreads tightening, VIX falling, USD soft, JPY weakening (carry building), commodities rising. Risk-off: the opposite — flight to safety, bonds bid, USD and JPY both strengthening, VIX spiking, gold spiking, BTC and equities falling. The key insight: risk-off transitions don't start with a single event — they start in credit markets, then spread to equities. Credit leads equities by 1–3 sessions during transitions.",
    points: [
      { label: "Risk-on signals", text: "VIX < 15, SPX making highs, HYG (high-yield ETF) at highs, DXY soft, USD/JPY trending up, commodities rising, BTC trending up." },
      { label: "Risk-off signals", text: "VIX > 25 and rising, SPX breaking key support, HYG diverging lower from SPX, USD and JPY both strengthening simultaneously, gold spiking." },
      { label: "The transition signal", text: "HYG (high-yield bond ETF) diverging from SPX is the earliest warning. If SPX makes a new high but HYG doesn't follow — something is wrong. Credit markets know first." },
      { label: "Simultaneous USD + JPY strength", text: "When BOTH the USD and JPY strengthen at the same time (flight to safety + carry unwind) = extreme risk-off. Size down immediately. This is the tell for a systemic event." },
    ],
  },
  {
    term: "Liquidity Expansion vs Contraction",
    body: "The single most powerful macro factor for crypto, growth equities, and all high-beta assets: is global liquidity expanding or contracting? Liquidity expansion checklist: Fed balance sheet growing or QT slowing, RRP draining (money entering system), TGA being drawn down, BoJ still easing, ECB still easing. Liquidity contraction: Fed balance sheet shrinking, RRP rising, TGA being refilled, multiple central banks tightening simultaneously. Track global M2 (available from macro services with a 2-month lag) — it leads BTC by 3–6 months with historically high reliability.",
    points: [
      { label: "Liquidity expanding", text: "Buy risk assets. The tide is rising. BTC, growth equities, EM. The exact entry timing matters less — just be positioned. Don't fight rising liquidity." },
      { label: "Liquidity contracting", text: "De-risk. Move to short-duration Treasuries (still yielding 4-5%), gold, and cash. Don't fight the liquidity drain — it wins every time." },
      { label: "Leading indicators", text: "NY Fed balance sheet (weekly release), RRP balance (daily, NY Fed website), global M2 (monthly with 2-month lag), high-yield credit spreads (real-time sentiment)." },
      { label: "The first buy signal", text: "When the Fed signals QT slowdown or stop, the liquidity backdrop improves BEFORE any rate cut. QT pace reduction is the first buy signal for risk assets — don't wait for the actual cut." },
    ],
  },
  {
    term: "Building Pre-Event and Post-Event Bias",
    body: "Pre-event: build your macro bias based on the last 3–6 months of data releases. Where is inflation trending? Where is labor trending? What is the Fed's current rhetorical stance? Then, before each release, know your base case AND your surprise scenario. What does your portfolio do if the data is 2 standard deviations from consensus? Post-event: let the data confirm or challenge your bias, but don't flip on a single print. One hot CPI after 6 consecutive cold prints does NOT reverse the disinflation trend. It's a weight-of-evidence game.",
    points: [
      { label: "Pre-event process", text: "1) Know the consensus. 2) Know the 3-month trend. 3) Define your surprise scenario for your positions. 4) Size down for uncertainty — FOMC and NFP are not the time to be maximum sized." },
      { label: "Post-event process", text: "1) Observe the initial reaction. 2) Wait 15–30 min for the real direction. 3) Ask: does this single print shift the macro regime, or is it noise within the existing trend?" },
      { label: "Trend vs noise rule", text: "One NFP miss with a strong prior trend = noise. Six consecutive misses + rising claims + falling retail = regime change. Scale your response proportionally." },
      { label: "The 3-month annualized rule", text: "Judge the inflation trend by the 3-month annualized Core PCE rate — not any single m/m print. Above 2.5% annualized = hawkish bias. Below 2.0% = dovish bias. That simple." },
    ],
  },
  {
    term: "Cross-Asset Reaction Cheat Sheet",
    body: "Every macro event produces a predictable first-order and second-order cross-asset reaction. The key is knowing which comes first, which is the real directional move, and which is a temporary dislocation to fade. The sequence almost always follows: bond market reprices → USD adjusts → equity futures reprice → correlated assets follow. The first mover (bonds/2Y yield) is the real signal — if equities diverge from the bond market's initial reaction within 30 minutes, one of them is wrong and the reversion is the trade.",
    points: [
      { label: "Hot CPI sequence", text: "2Y yield spikes immediately → USD rallies → SPX futures fall → Gold falls (higher real yields) → BTC falls → JPY weakens → EM bonds sell off. Full chain within 30 minutes." },
      { label: "Weak NFP sequence", text: "2Y yield falls → USD weakens → SPX rallies (dovish pivot narrative) → Gold rallies → BTC rallies → JPY strengthens (carry unwind risk) → EM assets rally." },
      { label: "Dovish Fed pivot", text: "2Y collapses → entire yield curve falls → USD weakens sharply → Gold surges → BTC surges → Growth equities spike → Value/Financials lag → EM equities rally in local + USD terms." },
      { label: "Divergence trade", text: "If bonds rally on weak data but equities don't follow within 30–45 min → equities are wrong → buy equities (catch up to bond market). This is one of the most reliable intraday macro trades." },
    ],
  },
];

// ─── COMPONENTS ───────────────────────────────────────────────────────────────

function Accordion({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-5 py-4 border-b border-border/60 bg-muted/20 hover:bg-muted/40 transition-colors text-left"
      >
        <div>
          <h2 className="text-sm font-bold tracking-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground flex-shrink-0 ml-4 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && <div className="px-5 py-4">{children}</div>}
    </div>
  );
}

function SectionBlock({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {title}
      </h3>
      <p className="text-sm text-foreground/80 leading-relaxed">{body}</p>
    </div>
  );
}

function ScenarioBox({
  type,
  text,
}: {
  type: "bullish" | "bearish";
  text: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md p-3 border text-xs leading-relaxed",
        type === "bullish"
          ? "bg-green-500/5 border-green-500/20 text-green-300/80"
          : "bg-red-500/5 border-red-500/20 text-red-300/80"
      )}
    >
      <span
        className={cn(
          "font-semibold block mb-1",
          type === "bullish" ? "text-green-400" : "text-red-400"
        )}
      >
        {type === "bullish" ? "▲ Bullish Scenario" : "▼ Bearish Scenario"}
      </span>
      {text}
    </div>
  );
}

function ConceptCards({
  data,
}: {
  data: { term: string; body: string; points: { label: string; text: string }[] }[];
}) {
  return (
    <div className="space-y-3">
      {data.map((item) => (
        <Accordion key={item.term} title={item.term}>
          <div className="space-y-4">
            <p className="text-sm text-foreground/80 leading-relaxed">{item.body}</p>
            <ul className="space-y-2">
              {item.points.map((p) => (
                <li key={p.label} className="flex gap-2 text-sm">
                  <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-primary/60 flex-shrink-0 mt-1.5" />
                  <span>
                    <span className="font-medium text-foreground/90">{p.label}: </span>
                    <span className="text-muted-foreground">{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Accordion>
      ))}
    </div>
  );
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function USMacroPage() {
  const [activeTab, setActiveTab] = useState("events");

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">US Macro</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Complete macro trading framework — events, mechanics, regimes, and playbook
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
              activeTab === tab.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── PART 1: HIGH-IMPACT EVENTS ── */}
      {activeTab === "events" && (
        <div className="space-y-8">
          {(["Inflation", "Labor", "Growth", "Activity", "Central Bank"] as const).map(
            (category) => (
              <div key={category}>
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className={cn(
                      "px-2 py-0.5 text-xs font-semibold rounded border",
                      CATEGORY_COLORS[category]
                    )}
                  >
                    {category}
                  </span>
                </div>
                <div className="space-y-2">
                  {EVENTS.filter((e) => e.category === category).map((event) => (
                    <div
                      key={event.name}
                      className="rounded-lg border border-border bg-card px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{event.name}</span>
                            <span
                              className={cn(
                                "px-1.5 py-0.5 text-[10px] font-medium rounded",
                                IMPACT_STYLES[event.impact]
                              )}
                            >
                              {IMPACT_LABELS[event.impact]}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {event.description}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className="text-[10px] text-muted-foreground">
                            {event.frequency}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* ── PART 2: DEEP DIVES ── */}
      {activeTab === "deepdive" && (
        <div className="space-y-3">
          {DEEP_DIVES.map((event) => (
            <Accordion
              key={event.name}
              title={event.name}
              subtitle={event.category}
            >
              <div className="space-y-5">
                <SectionBlock title="What It Measures" body={event.what} />
                <SectionBlock title="Why Markets Care" body={event.whyMarketsCare} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <ScenarioBox type="bullish" text={event.bullish} />
                  <ScenarioBox type="bearish" text={event.bearish} />
                </div>
                <SectionBlock title="Market Mechanics & Timing" body={event.mechanics} />
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Key Components to Watch
                  </h3>
                  <ul className="space-y-1.5">
                    {event.components.map((c) => (
                      <li key={c} className="flex gap-2 text-sm text-muted-foreground">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary/60 flex-shrink-0" />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
                <SectionBlock title="Positioning Dynamics" body={event.positioning} />
                <SectionBlock
                  title="Cross-Asset Interconnections"
                  body={event.interconnections}
                />
                <div>
                  <h3 className="text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
                    Common Traps
                  </h3>
                  <ul className="space-y-1.5">
                    {event.traps.map((t) => (
                      <li
                        key={t}
                        className="flex gap-2 text-sm text-amber-200/70"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500/60 flex-shrink-0" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Accordion>
          ))}
        </div>
      )}

      {/* ── PART 3: BONDS & RATES ── */}
      {activeTab === "bonds" && <ConceptCards data={BONDS_CONCEPTS} />}

      {/* ── PART 4: FED & LIQUIDITY ── */}
      {activeTab === "fed" && <ConceptCards data={FED_LIQUIDITY} />}

      {/* ── PART 5: FED COMMUNICATION ── */}
      {activeTab === "comm" && <ConceptCards data={FED_COMM} />}

      {/* ── PART 6: MACRO REGIMES ── */}
      {activeTab === "regimes" && (
        <div className="space-y-3">
          {MACRO_REGIMES.map((regime) => (
            <Accordion key={regime.term} title={regime.term}>
              <div className="space-y-4">
                <p className="text-sm text-foreground/80 leading-relaxed">{regime.body}</p>
                <ul className="space-y-2">
                  {regime.points.map((p) => (
                    <li key={p.label} className="flex gap-2 text-sm">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary/60 flex-shrink-0" />
                      <span>
                        <span className="font-medium text-foreground/90">{p.label}: </span>
                        <span className="text-muted-foreground">{p.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Accordion>
          ))}
        </div>
      )}

      {/* ── PART 7: GLOBAL CONNECTIONS ── */}
      {activeTab === "global" && <ConceptCards data={GLOBAL_INTER} />}

      {/* ── PART 8: MACRO PLAYBOOK ── */}
      {activeTab === "playbook" && <ConceptCards data={PLAYBOOK} />}
    </div>
  );
}
