// ============================================================
// Core Data Types for Investment Strategy Backtesting Engine
// ============================================================

/** YYYY-MM format for monthly references */
export type MonthKey = string;

/** YYYY-MM-DD format for specific dates */
export type DateString = string;

// --- Simulation Settings ---

export interface SimulationSettings {
  startDate: DateString;
  endDate: DateString;
  currentStockPrice: number | null;
  /** If set, idle cash pool is auto-parked into this strategy each month */
  cashParkingStrategyId: string | null;
  /** Used as default PDF filename/title for saved reports */
  reportName: string;
}

// --- Monthly Contribution System ---

/** A rule that defines contributions for a date range */
export interface ContributionRule {
  id: string;
  startMonth: MonthKey; // YYYY-MM
  endMonth: MonthKey;   // YYYY-MM
  monthlyAmount: number;
  label?: string;       // e.g. "Post salary hike", "Bonus period"
}

/** A one-time lump sum addition */
export interface LumpSumAddition {
  id: string;
  month: MonthKey;
  amount: number;
  label?: string; // e.g. "Annual bonus", "Property sale"
}

/** A month-specific override (replaces rule-based amount for that month) */
export interface MonthOverride {
  month: MonthKey;
  amount: number;
  reason?: string;
}

/** Resolved contribution for a single month */
export interface ResolvedContribution {
  month: MonthKey;
  ruleAmount: number;       // from contribution rules
  overrideAmount: number | null; // if overridden
  lumpSums: number;         // sum of lump sums for this month
  totalContribution: number; // final resolved amount
}

// --- Contribution Split Rules ---

/** A percentage split entry for one strategy */
export interface SplitEntry {
  strategyId: string;
  percent: number; // 0-100
}

/**
 * Defines how monthly contributions are automatically split across strategies.
 * The remainder (100% minus sum of entries) stays in the cash pool.
 * Multiple rules can exist — last matching rule for a month wins (like contribution rules).
 */
export interface ContributionSplitRule {
  id: string;
  startMonth: MonthKey;
  endMonth: MonthKey;
  splits: SplitEntry[];
  label?: string;
}

// --- Investment Events (Stock Buys) ---

/** Where the money for a stock buy comes from */
export type FundingSource =
  | { type: 'cash_pool' }
  | { type: 'strategy'; strategyId: string }; // auto-withdraws from this strategy

export interface InvestmentEvent {
  id: string;
  date: DateString;
  stockPrice: number;
  amountInvested: number;    // actual amount deployed
  investAll: boolean;        // if true, invest entire available source
  sharesPurchased: number;   // computed: amountInvested / stockPrice
  strategyId: string;        // which strategy this belongs to (stock_manual)
  fundingSource: FundingSource; // where the money comes from
}

// --- Stock Price Timeline ---

export interface StockPricePoint {
  id: string;
  date: DateString;
  price: number;
  isInvestmentDate: boolean; // auto-set: true if an investment event exists on this date
}

// --- Strategy Definitions ---

export type StrategyType = 'stock_manual' | 'fixed_return' | 'custom';

export interface BaseStrategy {
  id: string;
  name: string;
  type: StrategyType;
  color: string; // for charts
}

export interface StockManualStrategy extends BaseStrategy {
  type: 'stock_manual';
}

export interface FixedReturnStrategy extends BaseStrategy {
  type: 'fixed_return';
  annualReturnPercent: number;
  compoundingFrequency: 'monthly' | 'quarterly' | 'annually';
}

export interface CustomStrategy extends BaseStrategy {
  type: 'custom';
  annualReturnPercent: number;
  compoundingFrequency: 'monthly' | 'quarterly' | 'annually';
}

export type Strategy = StockManualStrategy | FixedReturnStrategy | CustomStrategy;

// --- Strategy Allocations ---

export interface StrategyAllocation {
  id: string;
  strategyId: string;
  date: DateString;
  amount: number; // amount moved from cash pool to this strategy
}

// --- Strategy Withdrawals ---

export interface StrategyWithdrawal {
  id: string;
  strategyId: string;
  date: DateString;
  amount: number;       // amount withdrawn (from compounded value)
  withdrawAll: boolean;  // if true, withdraw entire current value
  purpose?: string;      // e.g. "Stock opportunity", "Rebalancing"
}

// --- Cash Pool State ---

export interface CashPoolSnapshot {
  month: MonthKey;
  contributionAdded: number;
  autoSplitToStrategies: Record<string, number>; // strategyId -> auto-split amount
  cashBeforeDeployment: number;
  withdrawnFromStrategies: number; // money returned from strategy withdrawals
  deployedToStock: number;
  deployedToStrategies: number; // manual allocations only
  cashAfterDeployment: number;
}

// --- Wealth Timeline ---

export interface WealthSnapshot {
  date: DateString;
  month: MonthKey;
  stockShares: number;
  stockPrice: number | null;
  stockValue: number | null;
  cashPool: number;
  fixedReturnValues: Record<string, number>; // strategyId -> value
  totalWealth: number | null;
  totalContributed: number;
  totalDeployed: number;
  unrealizedGain: number | null;
  returnPercent: number | null;
}

// --- Final Summary ---

export interface PerformanceSummary {
  totalContributed: number;
  totalDeployedToStock: number;
  totalDeployedToStrategies: number;
  cashRemaining: number;
  totalSharesAccumulated: number;
  averageBuyPrice: number;
  currentStockValue: number | null;
  fixedReturnValues: Record<string, number>;
  totalWealth: number | null;
  absoluteGain: number | null;
  percentageReturn: number | null;
  cagr: number | null;
  investmentCount: number;
  timeSpanMonths: number;
}

// --- Full Simulation State ---

export interface SimulationState {
  settings: SimulationSettings;
  contributionRules: ContributionRule[];
  lumpSums: LumpSumAddition[];
  monthOverrides: MonthOverride[];
  contributionSplitRules: ContributionSplitRule[];
  strategies: Strategy[];
  investmentEvents: InvestmentEvent[];
  strategyAllocations: StrategyAllocation[];
  strategyWithdrawals: StrategyWithdrawal[];
  stockPriceTimeline: StockPricePoint[];
}
