export interface ChecklistItem {
  label: string;
  checked: boolean;
  comment: string;
}

export interface ChecklistCategoryData {
  items: { label: string; checked: boolean }[];
  comment: string;
}

export interface SetupRow {
  id: string;
  market: string;
  setupType: string;
  triggerCondition: string;
  htfSupport: string;
  htfResistance: string;
}

export interface WatchlistUpdate {
  addedNew: boolean;
  addedNewComment: string;
  removedOld: boolean;
  removedOldComment: string;
  noChanges: boolean;
  noChangesComment: string;
}

export const CHECK_MAPPINGS_LABELS = [
  "Top-Down Levels Mapped",
  "Trends / Channels Mapped",
  "Marked Yearly, Monthly, Weekly Opens",
  "VWAP Levels Mapped",
  "EMA's Levels Mapped",
  "Market Profile / TPO's / Composites Setup",
  "Trading Templates Setup",
  "Heatmaps / Liquidity Zones Mapped",
  "Open Interest Level Mapped",
];

export const CHECK_OSCILLATORS_LABELS = [
  "1W Stoch RSI",
  "1D Stoch RSI",
  "H4 Stoch RSI",
  "1W RSI",
  "1D RSI",
  "H4 RSI",
  "AO Observation Various",
  "MACD Observation Various",
];

export const TRADE_CONTEXT_LABELS = [
  "Is Market Ranging",
  "Is Market Rotational",
  "Is Market Trending",
  "Tick Size - Rotation Factors",
  "ATR Defined / Vol Regime",
  "Book Depth",
  "Daily / Weekly Traded Volume",
  "Market Structure Observations",
];

export function createDefaultChecklist(labels: string[]): ChecklistItem[] {
  return labels.map((label) => ({ label, checked: false, comment: "" }));
}

export function createDefaultCategoryData(labels: string[]): ChecklistCategoryData {
  return {
    items: labels.map((label) => ({ label, checked: false })),
    comment: "",
  };
}

/** Parse stored JSON — handles both old format (ChecklistItem[]) and new format (ChecklistCategoryData) */
export function parseCategoryData(json: string, fallbackLabels: string[]): ChecklistCategoryData {
  try {
    const parsed = JSON.parse(json);
    // New format: { items: [...], comment: "..." }
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.items)) {
      return parsed as ChecklistCategoryData;
    }
    // Old format: ChecklistItem[] — migrate
    if (Array.isArray(parsed)) {
      const oldItems = parsed as ChecklistItem[];
      return {
        items: oldItems.map((i) => ({ label: i.label, checked: i.checked })),
        comment: oldItems.map((i) => i.comment).filter(Boolean).join("; "),
      };
    }
  } catch {}
  return createDefaultCategoryData(fallbackLabels);
}

// Multi-asset level mapping
export interface LevelMappingEntry {
  id: string;
  asset: string;
  checkMappings: ChecklistCategoryData;
  checkOscillators: ChecklistCategoryData;
  tradeContext: ChecklistCategoryData;
}

export function createDefaultLevelMapping(asset: string = ""): LevelMappingEntry {
  return {
    id: crypto.randomUUID(),
    asset,
    checkMappings: createDefaultCategoryData(CHECK_MAPPINGS_LABELS),
    checkOscillators: createDefaultCategoryData(CHECK_OSCILLATORS_LABELS),
    tradeContext: createDefaultCategoryData(TRADE_CONTEXT_LABELS),
  };
}

/** Parse levelMappings JSON, migrating from legacy single-asset fields if needed */
export function parseLevelMappings(
  levelMappingsJson: string,
  legacyAsset?: string | null,
  legacyCheckMappings?: string,
  legacyCheckOscillators?: string,
  legacyTradeContext?: string,
): LevelMappingEntry[] {
  try {
    const parsed = JSON.parse(levelMappingsJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {}

  // Migrate from legacy fields (only if there's actual data, not just defaults)
  const hasLegacyData = legacyAsset ||
    (legacyCheckMappings && legacyCheckMappings !== "[]") ||
    (legacyCheckOscillators && legacyCheckOscillators !== "[]") ||
    (legacyTradeContext && legacyTradeContext !== "[]");

  if (hasLegacyData) {
    return [{
      id: crypto.randomUUID(),
      asset: legacyAsset || "BTC",
      checkMappings: parseCategoryData(legacyCheckMappings || "[]", CHECK_MAPPINGS_LABELS),
      checkOscillators: parseCategoryData(legacyCheckOscillators || "[]", CHECK_OSCILLATORS_LABELS),
      tradeContext: parseCategoryData(legacyTradeContext || "[]", TRADE_CONTEXT_LABELS),
    }];
  }

  return [];
}

export function createDefaultWatchlistUpdate(): WatchlistUpdate {
  return {
    addedNew: false,
    addedNewComment: "",
    removedOld: false,
    removedOldComment: "",
    noChanges: false,
    noChangesComment: "",
  };
}

export function createDefaultSetupRow(): SetupRow {
  return {
    id: crypto.randomUUID(),
    market: "",
    setupType: "",
    triggerCondition: "",
    htfSupport: "",
    htfResistance: "",
  };
}

export const REGIME_OPTIONS = ["Trending", "Range-Bound", "Volatile", "Transitioning"];
export const RISK_TONE_OPTIONS = ["Risk-On", "Risk-Off", "Neutral", "Mixed"];
export const VOLATILITY_OPTIONS = ["Low", "Medium", "High", "Extreme"];
export const VOL_DIRECTION_OPTIONS = ["Expanding", "Contracting", "Stable"];
export const BIAS_OPTIONS = ["Bullish", "Bearish", "Neutral"];

export const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
