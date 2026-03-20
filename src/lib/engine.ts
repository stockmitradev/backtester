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

// --- Step 2: Build Cash Pool Timeline ---

export function buildCashPoolTimeline(
  state: SimulationState,
  contributions: ResolvedContribution[]
): CashPoolSnapshot[] {
  const snapshots: CashPoolSnapshot[] = [];
  let runningCash = 0;

  for (const contrib of contributions) {
    const month = contrib.month;
    runningCash += contrib.totalContribution;
    const cashBefore = runningCash;

    // Sum stock investments in this month
    const monthInvestments = state.investmentEvents
      .filter((e) => dateToMonth(e.date) === month && e.strategyId === getStockStrategyId(state))
      .reduce((sum, e) => sum + e.amountInvested, 0);

    // Sum strategy allocations in this month
    const monthAllocations = state.strategyAllocations
      .filter((a) => dateToMonth(a.date) === month)
      .reduce((sum, a) => sum + a.amount, 0);

    runningCash -= monthInvestments;
    runningCash -= monthAllocations;

    // Clamp to 0 (shouldn't go negative with proper validation)
    runningCash = Math.max(0, runningCash);

    snapshots.push({
      month,
      contributionAdded: contrib.totalContribution,
      cashBeforeDeployment: cashBefore,
      deployedToStock: monthInvestments,
      deployedToStrategies: monthAllocations,
      cashAfterDeployment: runningCash,
    });
  }

  return snapshots;
}

// --- Step 3: Calculate Fixed Return Strategy Values ---

function calculateFixedReturnValue(
  strategy: FixedReturnStrategy | CustomStrategy,
  allocations: { date: DateString; amount: number }[],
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

  let totalValue = 0;

  for (const alloc of allocations) {
    if (compareDates(alloc.date, asOfDate) > 0) continue; // allocation after valuation date
    const months = monthsBetween(alloc.date, asOfDate);
    const periods = (months / 12) * periodsPerYear;
    const value = alloc.amount * Math.pow(1 + ratePerPeriod, periods);
    totalValue += value;
  }

  return totalValue;
}

// --- Step 4: Build Wealth Timeline ---

export function buildWealthTimeline(
  state: SimulationState,
  contributions: ResolvedContribution[],
  cashSnapshots: CashPoolSnapshot[]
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

    // Get cash pool at this month
    const cashSnapshot = cashSnapshots.find((cs) => cs.month === month);
    const cashPool = cashSnapshot ? cashSnapshot.cashAfterDeployment : 0;

    // Calculate fixed return strategy values
    const fixedReturnValues: Record<string, number> = {};
    for (const strategy of state.strategies) {
      if (strategy.type === 'fixed_return' || strategy.type === 'custom') {
        const allocations = state.strategyAllocations
          .filter((a) => a.strategyId === strategy.id)
          .map((a) => ({ date: a.date, amount: a.amount }));
        fixedReturnValues[strategy.id] = calculateFixedReturnValue(
          strategy,
          allocations,
          date
        );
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

  const totalDeployedToStrategies = state.strategyAllocations.reduce(
    (sum, a) => sum + a.amount,
    0
  );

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

  // Fixed return values at end date
  const fixedReturnValues: Record<string, number> = {};
  for (const strategy of state.strategies) {
    if (strategy.type === 'fixed_return' || strategy.type === 'custom') {
      const allocations = state.strategyAllocations
        .filter((a) => a.strategyId === strategy.id)
        .map((a) => ({ date: a.date, amount: a.amount }));
      fixedReturnValues[strategy.id] = calculateFixedReturnValue(
        strategy,
        allocations,
        state.settings.endDate
      );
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
  const wealthTimeline = buildWealthTimeline(state, contributions, cashPool);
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
  const contributions = resolveContributions(state);
  const totalContributed = contributions.reduce(
    (sum, c) => sum + c.totalContribution,
    0
  );
  const totalDeployed =
    state.investmentEvents.reduce((sum, e) => sum + e.amountInvested, 0) +
    state.strategyAllocations.reduce((sum, a) => sum + a.amount, 0);
  return Math.max(0, totalContributed - totalDeployed);
}
