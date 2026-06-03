export interface SetupData {
  id: string;
  name: string;
  logic: string;
  idealLocations: string[];
  structures: string[];
  executionLevels: string[];
  orderflow: string[];
  openInterest: string[];
  heatmap: string[];
  targets: string[];
  commonMistakes: string[];
  triggers: string[];
  checklist: string[];
}

export const SETUPS_DATA: SetupData[] = [
  {
    id: "extreme-fade",
    name: "Extreme Fade",
    logic: "Fade an extreme of value when the market attempts an extension but fails to find acceptance. The market pushes beyond a key level, attracts trapped traders, then reverses.",
    idealLocations: ["VAH / VAL", "Weekly VWAP", "Range highs / lows", "Previous day high / low", "HTF liquidity levels"],
    structures: ["SFP", "Failed Auction", "3 Drives", "Kimba Crown"],
    executionLevels: ["Reclaim of the extreme level", "Micro structure break after sweep", "Retest of rejected high/low"],
    orderflow: ["Delta expansion but price stalls", "Absorption at extremes", "CVD divergence"],
    openInterest: ["OI often increases during the extension", "Traders chase the move and become trapped"],
    heatmap: ["Liquidity stacked above/below extremes", "Liquidity gets swept then removed", "Reversal follows"],
    targets: ["VWAP", "POC", "Middle of value", "Opposite value edge"],
    commonMistakes: ["Fading before sweep", "Trading away from value edges", "Ignoring momentum"],
    triggers: ["Absorption", "CVD Divergence", "Delta Divergence", "Exhaustion"],
    checklist: [
      "Price at value edge (VAH / VAL / VWAP / HTF level)",
      "Liquidity sweep occurred",
      "Exhaustion pattern visible (SFP / 3 Drives / Failed Auction)",
      "Absorption visible",
      "Delta or CVD divergence",
      "Level reclaim",
      "Rotation target defined",
    ],
  },
  {
    id: "stop-run-reversal",
    name: "Stop Run Reversal",
    logic: "A raid of obvious stops followed by a reversal. The market hunts clustered stop-losses, creates a liquidity vacuum, then snaps back toward value.",
    idealLocations: ["Swing highs / lows", "Equal highs / lows", "Previous day high / low", "Range extremes"],
    structures: ["SFP", "3 Drives"],
    executionLevels: ["Reclaim of swept level", "Micro structure break", "Retest entry"],
    orderflow: ["Delta spike during sweep", "Absorption afterwards"],
    openInterest: ["OI increases as traders chase", "Or OI drops due to liquidations"],
    heatmap: ["Stop clusters visible", "Liquidity walls identified", "Spoofing activity"],
    targets: ["VWAP", "Previous structure", "Return to value"],
    commonMistakes: ["Entering during the sweep instead of after reclaim", "Missing the delta spike confirmation", "No target defined"],
    triggers: ["Absorption", "Delta Divergence", "Liquidity Sweep", "Stop Run"],
    checklist: [
      "Clear liquidity pool identified",
      "Stop run occurs",
      "Level reclaim happens",
      "Absorption after sweep",
      "Delta spike during raid",
      "Micro structure shift",
      "Target mapped (VWAP or value)",
    ],
  },
  {
    id: "failed-auction-level-reclaim",
    name: "Failed Auction & Level Reclaim",
    logic: "Market attempts continuation but fails and reclaims a key level. A liquidity run occurs first, then a key inflection level is identified and reclaimed with acceptance. The liquidity hunt typically runs in the opposite direction of the prevailing trend.",
    idealLocations: ["VWAP", "VAH / VAL", "Previous value area", "HTF structure levels"],
    structures: ["Failed Auction", "Level Reclaim", "Micro Structure Break"],
    executionLevels: ["Reclaim of key level", "Acceptance above/below", "Expansion continuation"],
    orderflow: ["Delta shift on reclaim", "CVD reversal", "Absorption at level"],
    openInterest: ["Positions build in wrong direction", "Reversal squeezes trapped traders"],
    heatmap: ["Liquidity builds at reclaimed level", "Spoof removal visible"],
    targets: ["Next liquidity pool", "Inefficiencies / FVGs", "Value migration target"],
    commonMistakes: ["Entering before reclaim is confirmed", "Skipping the liquidity run step", "No acceptance confirmation"],
    triggers: ["CVD Divergence", "Absorption", "Spoof Removal", "Failed Auction"],
    checklist: [
      "Liquidity run occurred first — opposite direction of the trend",
      "Key level identified (VWAP / VAH / VAL / HTF)",
      "Failed continuation visible",
      "Level reclaimed",
      "Acceptance confirmed",
      "Orderflow shift visible",
      "Next liquidity target defined",
    ],
  },
  {
    id: "trend-pullback",
    name: "Trend Pullback",
    logic: "Continuation trade inside a directional market. The trend is established, price pulls back to a key level — ideally as a fast spike rather than a slow grind — then resumes in trend direction.",
    idealLocations: ["VWAP", "Imbalances / FVGs", "Structure HL/LH", "Previous VAH / VAL"],
    structures: ["HH/HL in uptrend", "LH/LL in downtrend", "Micro pullback structure"],
    executionLevels: ["Entry at pullback level", "Break of pullback structure", "Retest of broken level"],
    orderflow: ["Pullback shows weaker momentum", "Continuation shows strong delta alignment"],
    openInterest: ["OI increases in trend direction"],
    heatmap: ["Liquidity building in trend direction"],
    targets: ["Previous liquidity pools", "Previous highs/lows", "Measured move extension"],
    commonMistakes: ["Buying pullback in range (not trend)", "Ignoring delta weakening on entry", "No trend structure confirmed"],
    triggers: ["Delta Divergence", "CVD Divergence", "Absorption"],
    checklist: [
      "Clear trend structure confirmed",
      "Pullback into key level",
      "Ideally pullback is a fast spike, not a slow grind",
      "Orderflow aligns with trend direction",
      "OI supports continuation",
      "Next liquidity target defined",
    ],
  },
  {
    id: "breakout-from-value",
    name: "Breakout from Value",
    logic: "Market exits a balance and enters price discovery. A clear consolidation zone breaks with strong delta expansion, acceptance outside value, and thin liquidity ahead.",
    idealLocations: ["VAH / VAL", "Range edges", "Consolidation zones"],
    structures: ["Balance → Break → Acceptance → Expansion"],
    executionLevels: ["Break and hold above/below value", "Retest of value edge", "Reclaim after failed break"],
    orderflow: ["Strong delta expansion on break", "No absorption at level"],
    openInterest: ["OI increases confirming new directional positions"],
    heatmap: ["Liquidity removed at break level", "Thin liquidity zones ahead"],
    targets: ["Next liquidity pools", "Expansion projection zones"],
    commonMistakes: ["Entering on first touch of edge (no break)", "Trading false breakouts without acceptance", "Ignoring OI confirmation"],
    triggers: ["Delta Divergence", "Volume Spike", "Open Interest Expansion"],
    checklist: [
      "Clear balance or consolidation identified",
      "Break of value edge occurs",
      "Acceptance outside value confirmed",
      "Strong delta expansion",
      "OI increasing",
      "Thin liquidity ahead",
      "Expansion target defined",
    ],
  },
];

export function getSetupById(id: string): SetupData | undefined {
  return SETUPS_DATA.find((s) => s.id === id);
}

export function getSetupByName(name: string): SetupData | undefined {
  return SETUPS_DATA.find((s) => s.name === name);
}
