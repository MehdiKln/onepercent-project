// Trade types
export type Portfolio = "manual" | "hyperliquid";
export type Direction = "Long" | "Short";
export type TradeResult = "Win" | "Loss" | "Breakeven";
export type Session = "RTH" | "ETH Asia" | "ETH London" | "Week-ends";

export type Emotion = string;

export const EMOTIONS: Emotion[] = [
  // Positive
  "Confident",
  "Disciplined",
  "Patient",
  "Calm",
  // Negative
  "Fear",
  "Greed",
  "Hope",
  "Impatience",
  "Overconfidence",
  "Desperation",
  "Tilt",
  "FOMO",
  "Impulsive",
  "Anxious",
  "Frustrated",
];

export const SESSIONS: Session[] = ["RTH", "ETH Asia", "ETH London", "Week-ends"];

// Issue Tracker types
export type IssueCategory = "execution" | "risk" | "management";

export type ExecutionIssue =
  | "entered_too_early"
  | "entered_too_late"
  | "missed_planned_trade"
  | "took_unplanned_trade"
  | "failed_to_act";

export type RiskIssue =
  | "poor_rr_setup"
  | "undersized"
  | "oversized"
  | "ignored_volatility_adjusted_size"
  | "breached_daily_limit_loss"
  | "breached_weekly_limit_loss";

export type ManagementIssue =
  | "exited_too_early"
  | "exited_too_late"
  | "failed_to_take_profit_at_level"
  | "adjusted_stop_unnecessarily"
  | "round_tripped_for_loss"
  | "round_tripped_for_be";

export type TradeIssue = ExecutionIssue | RiskIssue | ManagementIssue;

export type IssueEmotion =
  | "Fear"
  | "Greed"
  | "Hope"
  | "Impatience"
  | "Overconfidence"
  | "Desperation"
  | "Tilt";

export const ISSUE_EMOTIONS: IssueEmotion[] = [
  "Fear",
  "Greed",
  "Hope",
  "Impatience",
  "Overconfidence",
  "Desperation",
  "Tilt",
];

export interface IssueDefinition {
  key: TradeIssue;
  label: string;
  category: IssueCategory;
}

export const EXECUTION_ISSUES: IssueDefinition[] = [
  { key: "entered_too_early", label: "Entered Too Early", category: "execution" },
  { key: "entered_too_late", label: "Entered Too Late", category: "execution" },
  { key: "missed_planned_trade", label: "Missed Planned Trade", category: "execution" },
  { key: "took_unplanned_trade", label: "Took Unplanned Trade", category: "execution" },
  { key: "failed_to_act", label: "Failed To Act", category: "execution" },
];

export const RISK_ISSUES: IssueDefinition[] = [
  { key: "poor_rr_setup", label: "Poor R:R Setup", category: "risk" },
  { key: "undersized", label: "Undersized", category: "risk" },
  { key: "oversized", label: "Oversized", category: "risk" },
  { key: "ignored_volatility_adjusted_size", label: "Ignored Volatility Adjusted Size", category: "risk" },
  { key: "breached_daily_limit_loss", label: "Breached Daily Limit Loss", category: "risk" },
  { key: "breached_weekly_limit_loss", label: "Breached Weekly Limit Loss", category: "risk" },
];

export const MANAGEMENT_ISSUES: IssueDefinition[] = [
  { key: "exited_too_early", label: "Exited Too Early", category: "management" },
  { key: "exited_too_late", label: "Exited Too Late", category: "management" },
  { key: "failed_to_take_profit_at_level", label: "Failed to Take Profit at Level", category: "management" },
  { key: "adjusted_stop_unnecessarily", label: "Adjusted Stop Unnecessarily", category: "management" },
  { key: "round_tripped_for_loss", label: "Round-tripped for a Loss", category: "management" },
  { key: "round_tripped_for_be", label: "Round-tripped for B/E", category: "management" },
];

export const ALL_ISSUES: IssueDefinition[] = [
  ...EXECUTION_ISSUES,
  ...RISK_ISSUES,
  ...MANAGEMENT_ISSUES,
];

export interface Trade {
  id: string;
  portfolio: Portfolio;
  ticker: string;
  date: Date;
  dayOfWeek: string;
  setupId?: string;
  setup?: Setup;
  session: Session;
  direction: Direction;
  entryPrice: number;
  exitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  positionSize: number;
  pnlDollar?: number;
  pnlPercent?: number;
  plannedRR?: number;
  realizedRR?: number;
  maePrice?: number;
  mfePrice?: number;
  entryTime?: Date;
  exitTime?: Date;
  duration?: number;
  result?: TradeResult;
  setupType: string | null;
  location: string | null;
  triggers: string; // JSON array
  emotions: Emotion[];
  comments?: string;
  liquidationPrice?: number;
  marginUsed?: number;
  funding?: number;
  externalId?: string;
  images: TradeImage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TradeImage {
  id: string;
  tradeId: string;
  path: string;
  type: "before" | "during" | "after";
  timeframe?: string;
  createdAt: Date;
}

export interface Setup {
  id: string;
  name: string;
  description?: string;
}

// Observation types
export type ExpectedOutcome = "bullish" | "bearish" | "neutral";
export type ObservationResult = "played_out" | "did_not_play" | "unclear";
export type OutcomeDetail = "immediate" | "delayed" | "partial" | "faded" | "unclear";
export type TradingSession = "asia" | "london" | "ny" | "overnight" | "all_day";
export type TrendContext = "with_trend" | "counter_trend" | "range";

export interface Observation {
  id: string;
  categoryId: string;
  category?: Category;
  date: Date;
  ticker?: string;
  description: string;
  expectedOutcome: ExpectedOutcome;
  result?: ObservationResult;
  notes?: string;
  notesBefore?: string;
  notesAfter?: string;
  // Market Flows specific
  signalType?: string;
  signalDetail?: string; // JSON string
  session?: TradingSession;
  trendContext?: TrendContext;
  tags?: string; // JSON array string
  movePercent?: number;
  outcomeDetail?: OutcomeDetail;
  images: ObservationImage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ObservationImage {
  id: string;
  observationId: string;
  path: string;
  createdAt: Date;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
}

// Market Flows signal types
export interface SignalDetailField {
  key: string;
  label: string;
  type: "select" | "text";
  options?: string[];
}

export const PREDEFINED_SIGNAL_TYPES: Record<string, SignalDetailField[]> = {
  "Orderbook Shift": [
    { key: "from", label: "From", type: "select", options: ["Neutral", "Bid Leaning", "Bid Heavy", "Ask Leaning", "Ask Heavy", "Balanced"] },
    { key: "to", label: "To", type: "select", options: ["Neutral", "Bid Leaning", "Bid Heavy", "Ask Leaning", "Ask Heavy", "Balanced"] },
  ],
  "Resting Orders": [
    { key: "side", label: "Side", type: "select", options: ["Bid (Buy Wall)", "Ask (Sell Wall)"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
  "Spot/Perps Divergence": [
    { key: "type", label: "Type", type: "select", options: ["Spot Premium", "Spot Discount"] },
    { key: "magnitude", label: "Magnitude (%)", type: "text" },
  ],
  "Absorption": [
    { key: "side", label: "Side", type: "select", options: ["Bid Absorption", "Ask Absorption"] },
  ],
  "Heatmap Cluster": [
    { key: "type", label: "Type", type: "select", options: ["Support Cluster", "Resistance Cluster"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
  "CVD Divergence": [
    { key: "direction", label: "Direction", type: "select", options: ["Bullish Div", "Bearish Div"] },
    { key: "timeframe", label: "Timeframe", type: "text" },
  ],
  "Liquidation Cascade": [
    { key: "direction", label: "Direction", type: "select", options: ["Long Liquidation", "Short Liquidation"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
};

export const PREDEFINED_TAGS = [
  "Orderbook", "Bid Heavy", "Ask Heavy", "Bid Leaning", "Ask Leaning", "Neutral OB",
  "Bid Wall", "Ask Wall", "Stacked Bids", "Stacked Asks",
  "CVD", "Spot Premium", "Spot Discount", "Spot/Perps",
  "Absorption", "Heatmap", "Squeeze", "Flush",
  "Liquidity", "VWAP", "HTF Level", "Key Level",
  "Bullish Flow", "Bearish Flow",
];

// Orderflow signal types
export const PREDEFINED_ORDERFLOW_SIGNAL_TYPES: Record<string, SignalDetailField[]> = {
  "Absorption": [
    { key: "side", label: "Side", type: "select", options: ["Buy Absorption", "Sell Absorption"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
  "Exhaustion": [
    { key: "type", label: "Type", type: "select", options: ["Buying Exhaustion", "Selling Exhaustion"] },
    { key: "timeframe", label: "Timeframe", type: "text" },
  ],
  "Delta Divergence": [
    { key: "type", label: "Type", type: "select", options: ["Bearish (neg delta / price up)", "Bullish (pos delta / price down)"] },
    { key: "timeframe", label: "Timeframe", type: "text" },
  ],
  "OI Change": [
    { key: "oi_dir", label: "OI Direction", type: "select", options: ["OI Up", "OI Down"] },
    { key: "price_dir", label: "Price Direction", type: "select", options: ["Price Up", "Price Down"] },
  ],
  "Stacked Imbalances": [
    { key: "side", label: "Side", type: "select", options: ["Bid Stack (bullish)", "Ask Stack (bearish)"] },
    { key: "levels", label: "Levels / Zone", type: "text" },
  ],
  "Large Print": [
    { key: "side", label: "Side", type: "select", options: ["Aggressive Buyers", "Aggressive Sellers"] },
    { key: "context", label: "Context", type: "text" },
  ],
  "Footprint Cluster": [
    { key: "type", label: "Type", type: "select", options: ["High Volume Node", "Low Volume Cluster", "Virgin Node"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
  "CVD Divergence": [
    { key: "direction", label: "Direction", type: "select", options: ["Bullish Div", "Bearish Div"] },
    { key: "timeframe", label: "Timeframe", type: "text" },
  ],
};

export const PREDEFINED_ORDERFLOW_TAGS = [
  "Absorption", "Exhaustion", "Buy Absorption", "Sell Absorption",
  "Positive Delta", "Negative Delta", "Delta Div",
  "OI Up", "OI Down", "Long Build", "Short Build", "Long Unwind", "Short Unwind",
  "Stacked Bids", "Stacked Asks", "Bid Imbalance", "Ask Imbalance",
  "Large Print", "Footprint", "CVD", "Divergence",
  "VWAP", "HTF Level", "Key Level",
  "Trapped Buyers", "Trapped Sellers",
  "Reversal", "Continuation",
];

// TPO / Market Profile signal types
export const PREDEFINED_TPO_SIGNAL_TYPES: Record<string, SignalDetailField[]> = {
  "Poor High / Poor Low": [
    { key: "type", label: "Type", type: "select", options: ["Poor High", "Poor Low"] },
    { key: "level", label: "Price Level", type: "text" },
    { key: "timeframe", label: "Timeframe / Session", type: "text" },
  ],
  "Single Print": [
    { key: "type", label: "Type", type: "select", options: ["RTH Single Print", "ETH Single Print", "Overnight SP"] },
    { key: "zone", label: "Price Zone", type: "text" },
  ],
  "Value Area Test": [
    { key: "level_type", label: "Level", type: "select", options: ["VAH", "VAL", "POC"] },
    { key: "action", label: "Action", type: "select", options: ["Test & Hold", "Test & Reject", "Break & Accept", "Break & Fail"] },
  ],
  "Initial Balance": [
    { key: "extreme", label: "Extreme", type: "select", options: ["IB High", "IB Low", "Both"] },
    { key: "action", label: "Action", type: "select", options: ["Test & Hold", "Break Above", "Break Below", "IB Extension"] },
  ],
  "TPO Pattern": [
    { key: "pattern", label: "Pattern", type: "select", options: ["P-Shape", "b-Shape", "Double Distribution", "Trending Day", "Neutral Day", "Normal Variation", "Spike & Channel"] },
    { key: "direction", label: "Bias", type: "select", options: ["Bullish", "Bearish", "Neutral"] },
  ],
  "Excess": [
    { key: "side", label: "Side", type: "select", options: ["Upper Excess", "Lower Excess"] },
    { key: "level", label: "Price Level", type: "text" },
  ],
  "Gap": [
    { key: "type", label: "Type", type: "select", options: ["Gap Up", "Gap Down"] },
    { key: "action", label: "Action", type: "select", options: ["Filled", "Partial Fill", "Held Open", "Extended"] },
  ],
  "Balance Break": [
    { key: "direction", label: "Direction", type: "select", options: ["Break Up", "Break Down"] },
    { key: "zone", label: "Balance Zone", type: "text" },
  ],
};

export const PREDEFINED_TPO_TAGS = [
  "Poor High", "Poor Low",
  "Single Print", "RTH Single Print", "ETH Single Print",
  "VAH", "VAL", "POC", "Value Area", "VA Rotation",
  "IB High", "IB Low", "IB Extension", "IB Failure",
  "P-Shape", "b-Shape", "Double Distribution",
  "Trending Day", "Neutral Day", "Normal Variation",
  "Gap Fill", "Gap Open", "Unfair High", "Unfair Low",
  "Excess", "Balance Break", "Range Extension",
  "Developing POC", "VPOC", "VWAP",
  "Acceptance", "Rejection", "Rotation",
];

// Divs CVD/RSI signal types
export const PREDEFINED_DIVS_SIGNAL_TYPES: Record<string, SignalDetailField[]> = {
  "CVD Divergence": [
    { key: "type", label: "Type", type: "select", options: ["Regular Bullish", "Regular Bearish", "Hidden Bullish", "Hidden Bearish"] },
    { key: "timeframe", label: "Timeframe", type: "select", options: ["1m", "3m", "5m", "15m", "30m", "1h", "4h"] },
    { key: "strength", label: "Strength", type: "select", options: ["Weak", "Moderate", "Strong"] },
  ],
  "RSI Divergence": [
    { key: "type", label: "Type", type: "select", options: ["Regular Bullish", "Regular Bearish", "Hidden Bullish", "Hidden Bearish"] },
    { key: "timeframe", label: "Timeframe", type: "select", options: ["1m", "3m", "5m", "15m", "30m", "1h", "4h"] },
    { key: "zone", label: "RSI Zone", type: "select", options: ["Oversold (<30)", "Midzone", "Overbought (>70)"] },
  ],
  "Multi-TF Confluence": [
    { key: "lower_tf", label: "Lower TF", type: "select", options: ["1m", "3m", "5m", "15m", "30m"] },
    { key: "higher_tf", label: "Higher TF", type: "select", options: ["15m", "30m", "1h", "4h", "Daily"] },
    { key: "indicator", label: "Indicator", type: "select", options: ["CVD", "RSI", "CVD + RSI", "CVD + MACD", "All"] },
  ],
  "Funding Rate Signal": [
    { key: "type", label: "Type", type: "select", options: ["Extreme Positive (Bearish)", "Extreme Negative (Bullish)", "Neutral Reset"] },
    { key: "rate", label: "Rate (%)", type: "text" },
  ],
  "Spot/Perps Lead": [
    { key: "leader", label: "Who leads", type: "select", options: ["Spot Leading", "Perps Leading"] },
    { key: "direction", label: "Implied Direction", type: "select", options: ["Bullish", "Bearish"] },
  ],
  "OI Divergence": [
    { key: "type", label: "Pattern", type: "select", options: ["OI Up / Price Down (buildup)", "OI Down / Price Up (squeeze)", "OI Up / Price Up (strong trend)", "OI Down / Price Down (capitulation)"] },
  ],
  "MACD Divergence": [
    { key: "type", label: "Type", type: "select", options: ["Regular Bullish", "Regular Bearish", "Hidden Bullish", "Hidden Bearish"] },
    { key: "timeframe", label: "Timeframe", type: "select", options: ["5m", "15m", "30m", "1h", "4h"] },
  ],
};

export const PREDEFINED_DIVS_TAGS = [
  "CVD", "RSI", "MACD", "OBV", "Funding Rate",
  "Regular Div", "Hidden Div",
  "Bullish Div", "Bearish Div",
  "1m TF", "5m TF", "15m TF", "1h TF", "4h TF",
  "Multi-TF", "TF Confluence",
  "At Key Level", "At VWAP", "At POC", "At VAH", "At VAL",
  "Overbought", "Oversold",
  "Strong Div", "Weak Div",
  "Reversal Signal", "Continuation",
];

export interface CustomSignalType {
  id: string;
  categorySlug: string;
  name: string;
  createdAt: Date;
}

// Statistics types
export interface TradeStats {
  totalTrades: number;
  totalPnl: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  currentStreak: number;
  streakType: "win" | "loss" | "none";
  bestTrade: number;
  worstTrade: number;
  avgTradeSize: number;
  avgDuration: number;
}

export interface DailyStats {
  date: string;
  trades: number;
  pnl: number;
  winRate: number;
}

// Playbook types
export interface WeeklyOutlook {
  id: string;
  year: number;
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  title: string | null;
  coverImage: string | null;
  regime: string | null;
  riskTone: string | null;
  volatility: string | null;
  volDirection: string | null;
  mainDrivers: string | null;
  mainDriversDetailed: string | null;
  changedVsLast: string | null;
  keyEvents: string;
  keyEventsInsights: string | null;
  keyEventsScenarios: string | null;
  primaryBias: string | null;
  biasReasoning: string | null;
  watchlistUpdate: string;
  setupsWatching: string;
  setupsWatchingNotes: string | null;
  performanceReview: string | null;
  levelMappings: string;
  // Legacy fields (kept for migration)
  levelMappingAsset?: string | null;
  checkMappings?: string;
  checkOscillators?: string;
  tradeContext?: string;
  dailyPlans: DailyPlanType[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyPlanType {
  id: string;
  weeklyOutlookId: string;
  date: string;
  dayOfWeek: string;
  plan: string | null;
  title: string | null;
  executedTrade: boolean;
  linkedTradeId: string | null;
  endOfDayNotes: string | null;
  gameGrade: string | null;
  createdAt: string;
  updatedAt: string;
}

// Form input types
export interface TradeFormInput {
  ticker: string;
  date: Date;
  setupId?: string;
  session: Session;
  direction: Direction;
  entryPrice: number;
  exitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  positionSize: number;
  maePrice?: number;
  mfePrice?: number;
  entryTime?: Date;
  exitTime?: Date;
  emotions: Emotion[];
  comments?: string;
}
