// ============================================================
// Simulation Engine — Core calculation logic
// ============================================================

import type {
  SimulationState,
  ResolvedContribution,
  CashPoolSnapshot,
  WealthSnapshot,
  PerformanceSummary,
  MonthKey,
  DateString,
  FixedReturnStrategy,
  CustomStrategy,
  StockPricePoint,
} from './types';
import {
  getMonthRange,
  dateToMonth,
  compareDates,
  monthToDate,
  monthsBetween,
} from './utils';

// --- Step 1: Resolve Monthly Contributions ---

export function resolveContributions(state: SimulationState): ResolvedContribution[] {
  const { settings, contributionRules, lumpSums, monthOverrides } = state;
  const startMonth = settings.startDate.substring(0, 7) as MonthKey;
  const endMonth = settings.endDate.substring(0, 7) as MonthKey;
  const allMonths = getMonthRange(startMonth, endMonth);

  return allMonths.map((month) => {
    // Find matching rules (last one wins for overlapping ranges)
    let ruleAmount = 0;
    for (const rule of contributionRules) {
      if (month >= rule.startMonth && month <= rule.endMonth) {
        ruleAmount = rule.monthlyAmount;
      }
    }

    // Check for override
    const override = monthOverrides.find((o) => o.month === month);
    const overrideAmount = override ? override.amount : null;

    // Sum lump sums for this month
    const monthLumpSums = lumpSums
      .filter((ls) => ls.month === month)
      .reduce((sum, ls) => sum + ls.amount, 0);

    const baseAmount = overrideAmount !== null ? overrideAmount : ruleAmount;
    const totalContribution = baseAmount + monthLumpSums;

    return {
      month,
      ruleAmount,
      overrideAmount,
      lumpSums: monthLumpSums,
      totalContribution,
    };
  });
}

// --- Step 1b: Resolve Active Contribution Split for a Month ---

function getActiveSplit(state: SimulationState, month: MonthKey): Record<string, number> {
  // Returns strategyId -> percentage (0-100). Last matching rule wins.
  let activeSplits: Record<string, number> = {};
  for (const rule of state.contributionSplitRules) {
    if (month >= rule.startMonth && month <= rule.endMonth) {
      activeSplits = {};
      for (const entry of rule.splits) {
        activeSplits[entry.strategyId] = entry.percent;
      }
    }
  }
  return activeSplits;
}

// --- Step 2: Build Cash Pool Timeline ---

export function buildCashPoolTimeline(
  state: SimulationState,
  contributions: ResolvedContribution[]
): CashPoolSnapshot[] {
  const snapshots: CashPoolSnapshot[] = [];
  let runningCash = 0;

  for (const contrib of contributions) {
    const month = contrib.month;

    // Calculate auto-split amounts from this month's contribution
    const splits = getActiveSplit(state, month);
    const autoSplitToStrategies: Record<string, number> = {};
    let totalAutoSplit = 0;
    for (const [strategyId, percent] of Object.entries(splits)) {
      const amount = Math.round(contrib.totalContribution * percent / 100);
      if (amount > 0) {
        autoSplitToStrategies[strategyId] = amount;
        totalAutoSplit += amount;
      }
    }

    // Only the non-split portion goes into the cash pool
    runningCash += contrib.totalContribution - totalAutoSplit;

    // Add back money withdrawn from strategies this month
    // (includes auto-withdrawals from strategy-funded stock buys)
    const monthWithdrawals = state.strategyWithdrawals
      .filter((w) => dateToMonth(w.date) === month)
      .reduce((sum, w) => sum + w.amount, 0);
    runningCash += monthWithdrawals;

    const cashBefore = runningCash;

    // Sum stock investments from cash pool only (strategy-funded buys don't touch cash pool)
    const monthInvestments = state.investmentEvents
      .filter((e) =>
        dateToMonth(e.date) === month &&
        e.strategyId === getStockStrategyId(state)
      )
      .reduce((sum, e) => sum + e.amountInvested, 0);

    // Sum manual strategy allocations in this month
    const monthAllocations = state.strategyAllocations
      .filter((a) => dateToMonth(a.date) === month)
      .reduce((sum, a) => sum + a.amount, 0);

    runningCash -= monthInvestments;
    runningCash -= monthAllocations;

    // Auto-park: if a parking strategy is set, move remaining idle cash into it
    let autoParkedAmount = 0;
    const parkingId = state.settings.cashParkingStrategyId;
    if (parkingId && runningCash > 0) {
      autoParkedAmount = runningCash;
      autoSplitToStrategies[parkingId] =
        (autoSplitToStrategies[parkingId] ?? 0) + autoParkedAmount;
      runningCash = 0;
    }

    // Clamp to 0 (shouldn't go negative with proper validation)
    runningCash = Math.max(0, runningCash);

    snapshots.push({
      month,
      contributionAdded: contrib.totalContribution,
      autoSplitToStrategies,
      cashBeforeDeployment: cashBefore,
      withdrawnFromStrategies: monthWithdrawals,
      deployedToStock: monthInvestments,
      deployedToStrategies: monthAllocations,
      cashAfterDeployment: runningCash,
    });
  }

  return snapshots;
}

// --- Step 3: Calculate Fixed Return Strategy Values ---
// Uses sequential simulation: balance compounds between events,
// deposits add, withdrawals subtract, remaining continues compounding.

type StrategyEvent = {
  date: DateString;
  amount: number;
  type: 'deposit' | 'withdrawal';
  withdrawAll?: boolean;
};

function calculateFixedReturnValue(
  strategy: FixedReturnStrategy | CustomStrategy,
  deposits: { date: DateString; amount: number }[],
  withdrawals: { date: DateString; amount: number; withdrawAll?: boolean }[],
  asOfDate: DateString
): number {
  const annualRate = strategy.annualReturnPercent / 100;
  let periodsPerYear: number;
  switch (strategy.compoundingFrequency) {
    case 'monthly': periodsPerYear = 12; break;
    case 'quarterly': periodsPerYear = 4; break;
    case 'annually': periodsPerYear = 1; break;
  }
  const ratePerPeriod = annualRate / periodsPerYear;

  // Merge and sort all events chronologically
  const events: StrategyEvent[] = [
    ...deposits
      .filter((d) => compareDates(d.date, asOfDate) <= 0)
      .map((d) => ({ date: d.date, amount: d.amount, type: 'deposit' as const })),
    ...withdrawals
      .filter((w) => compareDates(w.date, asOfDate) <= 0)
      .map((w) => ({ date: w.date, amount: w.amount, type: 'withdrawal' as const, withdrawAll: w.withdrawAll })),
  ].sort((a, b) => {
    const cmp = compareDates(a.date, b.date);
    if (cmp !== 0) return cmp;
    // Process deposits before withdrawals on the same date
    return a.type === 'deposit' ? -1 : 1;
  });

  if (events.length === 0) return 0;

  let balance = 0;
  let lastDate = events[0].date;

  for (const event of events) {
    // Compound existing balance from lastDate to this event's date
    const months = monthsBetween(lastDate, event.date);
    if (months > 0 && balance > 0) {
      const periods = (months / 12) * periodsPerYear;
      balance *= Math.pow(1 + ratePerPeriod, periods);
    }

    if (event.type === 'deposit') {
      balance += event.amount;
    } else {
      // Withdrawal: take the lesser of requested amount or available balance
      if (event.withdrawAll) {
        balance = 0;
      } else {
        balance = Math.max(0, balance - event.amount);
      }
    }

    lastDate = event.date;
  }

  // Compound remaining balance from last event to valuation date
  const finalMonths = monthsBetween(lastDate, asOfDate);
  if (finalMonths > 0 && balance > 0) {
    const periods = (finalMonths / 12) * periodsPerYear;
    balance *= Math.pow(1 + ratePerPeriod, periods);
  }

  return balance;
}

/** Calculate the compounded value of a strategy at a given date (for UI display) */
export function getStrategyValueAt(
  state: SimulationState,
  strategyId: string,
  asOfDate: DateString
): number {
  return getStrategyValueBreakdown(state, strategyId, asOfDate).total;
}

/**
 * Break down a strategy's value into:
 *  - permanent: from contribution auto-splits (locked, not withdrawable for stock buys)
 *  - parked: from manual allocations + auto-parked idle cash (withdrawable)
 *
 * Each bucket is computed independently with its own compounding,
 * then withdrawals are subtracted from the parked bucket first.
 */
export function getStrategyValueBreakdown(
  state: SimulationState,
  strategyId: string,
  asOfDate: DateString
): { total: number; permanent: number; parked: number } {
  const strategy = state.strategies.find((s) => s.id === strategyId);
  if (!strategy || (strategy.type !== 'fixed_return' && strategy.type !== 'custom')) {
    return { total: 0, permanent: 0, parked: 0 };
  }

  const contributions = resolveContributions(state);
  const cashSnapshots = buildCashPoolTimeline(state, contributions);

  // Classify deposits by source
  const permanentDeposits: { date: DateString; amount: number }[] = [];
  const parkedDeposits: { date: DateString; amount: number }[] = [];

  // Auto-split deposits: need to separate contribution-split vs auto-park
  for (const cs of cashSnapshots) {
    const totalAuto = cs.autoSplitToStrategies[strategyId] ?? 0;
    if (totalAuto <= 0) continue;

    // Contribution split amount for this month
    const activeSplit = getContributionSplitPercentForMonth(state, strategyId, cs.month);
    const splitAmount = Math.round(cs.contributionAdded * activeSplit / 100);

    // The rest is auto-parked
    const parkedAmount = totalAuto - splitAmount;

    if (splitAmount > 0) {
      permanentDeposits.push({ date: monthToDate(cs.month), amount: splitAmount });
    }
    if (parkedAmount > 0) {
      parkedDeposits.push({ date: monthToDate(cs.month), amount: parkedAmount });
    }
  }

  // Manual allocations are always "parked"
  const manualDeposits = state.strategyAllocations
    .filter((a) => a.strategyId === strategyId)
    .map((a) => ({ date: a.date, amount: a.amount }));

  const allParkedDeposits = [...parkedDeposits, ...manualDeposits];

  // Withdrawals come from parked bucket only
  const withdrawals = state.strategyWithdrawals
    .filter((w) => w.strategyId === strategyId)
    .map((w) => ({ date: w.date, amount: w.amount, withdrawAll: w.withdrawAll }));

  const permanentValue = calculateFixedReturnValue(
    strategy,
    permanentDeposits,
    [], // no withdrawals from permanent
    asOfDate
  );

  const parkedValue = calculateFixedReturnValue(
    strategy,
    allParkedDeposits,
    withdrawals,
    asOfDate
  );

  return {
    total: permanentValue + parkedValue,
    permanent: permanentValue,
    parked: parkedValue,
  };
}

/** Get the contribution split percent for a strategy in a specific month */
function getContributionSplitPercentForMonth(
  state: SimulationState,
  strategyId: string,
  month: MonthKey
): number {
  let percent = 0;
  for (const rule of state.contributionSplitRules) {
    if (month >= rule.startMonth && month <= rule.endMonth) {
      const entry = rule.splits.find((s) => s.strategyId === strategyId);
      percent = entry ? entry.percent : 0;
    }
  }
  return percent;
}


// --- Step 4: Build Wealth Timeline ---

export function buildWealthTimeline(
  state: SimulationState,
  contributions: ResolvedContribution[]
): WealthSnapshot[] {
  const timeline: WealthSnapshot[] = [];
  const stockStrategyId = getStockStrategyId(state);

  // Collect all relevant dates: month ends + stock price points + investment dates
  const dateSet = new Set<DateString>();

  // Add end of each month
  for (const c of contributions) {
    dateSet.add(monthToDate(c.month));
  }

  // Add all stock price points
  for (const sp of state.stockPriceTimeline) {
    dateSet.add(sp.date);
  }

  // Add all investment event dates
  for (const ie of state.investmentEvents) {
    dateSet.add(ie.date);
  }

  // Add all strategy allocation dates
  for (const sa of state.strategyAllocations) {
    dateSet.add(sa.date);
  }

  // Add all strategy withdrawal dates
  for (const sw of state.strategyWithdrawals) {
    dateSet.add(sw.date);
  }

  // Add current date (end date)
  dateSet.add(state.settings.endDate);

  const sortedDates = Array.from(dateSet).sort(compareDates);

  // Filter to within simulation range
  const filteredDates = sortedDates.filter(
    (d) =>
      compareDates(d, state.settings.startDate) >= 0 &&
      compareDates(d, state.settings.endDate) <= 0
  );

  // Build sorted stock price map for interpolation
  const sortedPrices = [...state.stockPriceTimeline].sort((a, b) =>
    compareDates(a.date, b.date)
  );

  for (const date of filteredDates) {
    const month = dateToMonth(date);

    // Calculate shares held up to this date
    const sharesHeld = state.investmentEvents
      .filter(
        (e) => e.strategyId === stockStrategyId && compareDates(e.date, date) <= 0
      )
      .reduce((sum, e) => sum + e.sharesPurchased, 0);

    // Get stock price at this date (exact or most recent before)
    const stockPrice = getStockPriceAt(sortedPrices, date, state.settings.currentStockPrice);

    const stockValue = stockPrice !== null ? sharesHeld * stockPrice : null;

    // Get cash pool as-of this exact date (not just month aggregate).
    // This avoids under/over-counting on intra-month dates like stock buy days.
    const cashPool = getCashPoolAtDate(state, contributions, date);

    // Calculate fixed return strategy values. Withdrawals should affect parked
    // (withdrawable) balance only; locked contribution-split balance remains.
    const fixedReturnValues: Record<string, number> = {};
    for (const strategy of state.strategies) {
      if (strategy.type === 'fixed_return' || strategy.type === 'custom') {
        fixedReturnValues[strategy.id] = getStrategyValueBreakdown(
          state,
          strategy.id,
          date
        ).total;
      }
    }

    const otherStrategiesValue = Object.values(fixedReturnValues).reduce(
      (sum, v) => sum + v,
      0
    );

    // Total contributed up to this month
    const totalContributed = contributions
      .filter((c) => c.month <= month)
      .reduce((sum, c) => sum + c.totalContribution, 0);

    const totalDeployed = state.investmentEvents
      .filter((e) => compareDates(e.date, date) <= 0)
      .reduce((sum, e) => sum + e.amountInvested, 0) +
      state.strategyAllocations
        .filter((a) => compareDates(a.date, date) <= 0)
        .reduce((sum, a) => sum + a.amount, 0);

    const totalWealth =
      stockValue !== null
        ? stockValue + cashPool + otherStrategiesValue
        : null;

    const unrealizedGain =
      totalWealth !== null ? totalWealth - totalContributed : null;

    const returnPercent =
      unrealizedGain !== null && totalContributed > 0
        ? (unrealizedGain / totalContributed) * 100
        : null;

    timeline.push({
      date,
      month,
      stockShares: sharesHeld,
      stockPrice,
      stockValue,
      cashPool,
      fixedReturnValues,
      totalWealth,
      totalContributed,
      totalDeployed,
      unrealizedGain,
      returnPercent,
    });
  }

  return timeline;
}

export function getCashPoolAtDate(
  state: SimulationState,
  contributions: ResolvedContribution[],
  asOfDate: DateString
): number {
  let runningCash = 0;
  const asOfMonth = dateToMonth(asOfDate);
  const stockStrategyId = getStockStrategyId(state);

  for (const contrib of contributions) {
    const month = contrib.month;
    const monthStart = monthToDate(month);
    if (compareDates(monthStart, asOfDate) > 0) break;

    const includeFullMonth = month < asOfMonth;

    const inRange = (date: DateString) =>
      includeFullMonth ? dateToMonth(date) === month : dateToMonth(date) === month && compareDates(date, asOfDate) <= 0;

    // Auto-split monthly contribution at month start.
    const splits = getActiveSplit(state, month);
    let totalAutoSplit = 0;
    for (const percent of Object.values(splits)) {
      const amount = Math.round((contrib.totalContribution * percent) / 100);
      if (amount > 0) totalAutoSplit += amount;
    }
    runningCash += contrib.totalContribution - totalAutoSplit;

    // Strategy withdrawals return money to cash pool.
    const monthWithdrawals = state.strategyWithdrawals
      .filter((w) => inRange(w.date))
      .reduce((sum, w) => sum + w.amount, 0);
    runningCash += monthWithdrawals;

    // Stock buys funded from cash pool reduce cash.
    const monthInvestments = state.investmentEvents
      .filter(
        (e) =>
          e.strategyId === stockStrategyId &&
          e.fundingSource.type === 'cash_pool' &&
          inRange(e.date)
      )
      .reduce((sum, e) => sum + e.amountInvested, 0);

    // Manual allocations into other strategies reduce cash.
    const monthAllocations = state.strategyAllocations
      .filter((a) => inRange(a.date))
      .reduce((sum, a) => sum + a.amount, 0);

    runningCash -= monthInvestments;
    runningCash -= monthAllocations;

    // Auto-park behavior: any idle cash as of this date is parked.
    const parkingId = state.settings.cashParkingStrategyId;
    if (parkingId && runningCash > 0) {
      runningCash = 0;
    }

    runningCash = Math.max(0, runningCash);
  }

  return runningCash;
}

// --- Step 5: Performance Summary ---

export function calculateSummary(
  state: SimulationState,
  contributions: ResolvedContribution[],
  cashSnapshots: CashPoolSnapshot[]
): PerformanceSummary {
  const stockStrategyId = getStockStrategyId(state);

  const totalContributed = contributions.reduce(
    (sum, c) => sum + c.totalContribution,
    0
  );

  const totalDeployedToStock = state.investmentEvents
    .filter((e) => e.strategyId === stockStrategyId)
    .reduce((sum, e) => sum + e.amountInvested, 0);

  const manualStrategyDeployed = state.strategyAllocations.reduce(
    (sum, a) => sum + a.amount,
    0
  );
  const autoSplitDeployed = cashSnapshots.reduce(
    (sum, cs) =>
      sum + Object.values(cs.autoSplitToStrategies).reduce((s, v) => s + v, 0),
    0
  );
  const totalDeployedToStrategies = manualStrategyDeployed + autoSplitDeployed;

  const lastCash = cashSnapshots.length > 0
    ? cashSnapshots[cashSnapshots.length - 1].cashAfterDeployment
    : 0;

  const totalShares = state.investmentEvents
    .filter((e) => e.strategyId === stockStrategyId)
    .reduce((sum, e) => sum + e.sharesPurchased, 0);

  const avgBuyPrice =
    totalShares > 0 ? totalDeployedToStock / totalShares : 0;

  const currentStockValue =
    state.settings.currentStockPrice !== null
      ? totalShares * state.settings.currentStockPrice
      : null;

  // Fixed return values at end date. Keep locked vs parked semantics consistent
  // with Strategy panel and timeline rows.
  const fixedReturnValues: Record<string, number> = {};
  for (const strategy of state.strategies) {
    if (strategy.type === 'fixed_return' || strategy.type === 'custom') {
      fixedReturnValues[strategy.id] = getStrategyValueBreakdown(
        state,
        strategy.id,
        state.settings.endDate
      ).total;
    }
  }

  const otherStrategiesValue = Object.values(fixedReturnValues).reduce(
    (sum, v) => sum + v,
    0
  );

  const totalWealth =
    currentStockValue !== null
      ? currentStockValue + lastCash + otherStrategiesValue
      : null;

  const absoluteGain =
    totalWealth !== null ? totalWealth - totalContributed : null;

  const percentageReturn =
    absoluteGain !== null && totalContributed > 0
      ? (absoluteGain / totalContributed) * 100
      : null;

  // CAGR calculation
  const timeSpanMonths = monthsBetween(state.settings.startDate, state.settings.endDate);
  const years = timeSpanMonths / 12;
  const cagr =
    totalWealth !== null && totalContributed > 0 && years > 0
      ? (Math.pow(totalWealth / totalContributed, 1 / years) - 1) * 100
      : null;

  return {
    totalContributed,
    totalDeployedToStock,
    totalDeployedToStrategies,
    cashRemaining: lastCash,
    totalSharesAccumulated: totalShares,
    averageBuyPrice: avgBuyPrice,
    currentStockValue,
    fixedReturnValues,
    totalWealth,
    absoluteGain,
    percentageReturn,
    cagr,
    investmentCount: state.investmentEvents.filter(
      (e) => e.strategyId === stockStrategyId
    ).length,
    timeSpanMonths,
  };
}

// --- Full Simulation ---

export interface SimulationResult {
  contributions: ResolvedContribution[];
  cashPool: CashPoolSnapshot[];
  wealthTimeline: WealthSnapshot[];
  summary: PerformanceSummary;
}

export function runSimulation(state: SimulationState): SimulationResult {
  const contributions = resolveContributions(state);
  const cashPool = buildCashPoolTimeline(state, contributions);
  const wealthTimeline = buildWealthTimeline(state, contributions);
  const summary = calculateSummary(state, contributions, cashPool);

  return { contributions, cashPool, wealthTimeline, summary };
}

// --- Helpers ---

function getStockStrategyId(state: SimulationState): string {
  const stockStrategy = state.strategies.find((s) => s.type === 'stock_manual');
  return stockStrategy?.id ?? 'stock_manual';
}

function getStockPriceAt(
  sortedPrices: StockPricePoint[],
  date: DateString,
  currentPrice: number | null
): number | null {
  // Find exact match or most recent price before this date
  let bestPrice: number | null = null;
  for (const sp of sortedPrices) {
    if (compareDates(sp.date, date) <= 0) {
      bestPrice = sp.price;
    } else {
      break;
    }
  }
  // If we have a price, use it; otherwise fall back to current price
  if (bestPrice !== null) return bestPrice;
  return currentPrice;
}

// --- Available Cash Calculation ---

export function getAvailableCash(state: SimulationState): number {
  return getAvailableCashAtDate(state, state.settings.endDate);
}

export function getAvailableCashAtDate(
  state: SimulationState,
  asOfDate: DateString
): number {
  const contributions = resolveContributions(state);
  return getCashPoolAtDate(state, contributions, asOfDate);
}
