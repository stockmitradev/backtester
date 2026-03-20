// ============================================================
// Global State Management with React Context + useReducer
// ============================================================

import { createContext, useContext } from 'react';
import type { SimulationState, ContributionRule, LumpSumAddition, MonthOverride, ContributionSplitRule, InvestmentEvent, StockPricePoint, Strategy, StrategyAllocation, StrategyWithdrawal } from './types';
import { uid } from './utils';
import { sampleState } from './sample-data';

// --- Actions ---

export type Action =
  | { type: 'SET_START_DATE'; payload: string }
  | { type: 'SET_END_DATE'; payload: string }
  | { type: 'SET_CURRENT_PRICE'; payload: number | null }
  | { type: 'SET_CASH_PARKING_STRATEGY'; payload: string | null }
  | { type: 'SET_REPORT_NAME'; payload: string }
  | { type: 'ADD_CONTRIBUTION_RULE'; payload: Omit<ContributionRule, 'id'> }
  | { type: 'UPDATE_CONTRIBUTION_RULE'; payload: ContributionRule }
  | { type: 'DELETE_CONTRIBUTION_RULE'; payload: string }
  | { type: 'ADD_LUMP_SUM'; payload: Omit<LumpSumAddition, 'id'> }
  | { type: 'UPDATE_LUMP_SUM'; payload: LumpSumAddition }
  | { type: 'DELETE_LUMP_SUM'; payload: string }
  | { type: 'SET_MONTH_OVERRIDE'; payload: MonthOverride }
  | { type: 'DELETE_MONTH_OVERRIDE'; payload: string }
  | { type: 'ADD_CONTRIBUTION_SPLIT_RULE'; payload: Omit<ContributionSplitRule, 'id'> }
  | { type: 'UPDATE_CONTRIBUTION_SPLIT_RULE'; payload: ContributionSplitRule }
  | { type: 'DELETE_CONTRIBUTION_SPLIT_RULE'; payload: string }
  | { type: 'ADD_INVESTMENT_EVENT'; payload: Omit<InvestmentEvent, 'id' | 'sharesPurchased'> }
  | { type: 'UPDATE_INVESTMENT_EVENT'; payload: InvestmentEvent }
  | { type: 'DELETE_INVESTMENT_EVENT'; payload: string }
  | { type: 'ADD_STOCK_PRICE'; payload: Omit<StockPricePoint, 'id'> }
  | { type: 'UPDATE_STOCK_PRICE'; payload: StockPricePoint }
  | { type: 'DELETE_STOCK_PRICE'; payload: string }
  | { type: 'ADD_STRATEGY'; payload: Omit<Strategy, 'id'> }
  | { type: 'UPDATE_STRATEGY'; payload: Strategy }
  | { type: 'DELETE_STRATEGY'; payload: string }
  | { type: 'ADD_STRATEGY_ALLOCATION'; payload: Omit<StrategyAllocation, 'id'> }
  | { type: 'DELETE_STRATEGY_ALLOCATION'; payload: string }
  | { type: 'ADD_STRATEGY_WITHDRAWAL'; payload: Omit<StrategyWithdrawal, 'id'> }
  | { type: 'DELETE_STRATEGY_WITHDRAWAL'; payload: string }
  | { type: 'LOAD_SAMPLE_DATA' }
  | { type: 'RESET' };

export const initialState: SimulationState = {
  settings: {
    startDate: '2020-01-01',
    endDate: '2025-03-01',
    currentStockPrice: null,
    cashParkingStrategyId: null,
    reportName: 'wealthlab-report',
  },
  contributionRules: [],
  lumpSums: [],
  monthOverrides: [],
  contributionSplitRules: [],
  strategies: [
    { id: 'stock_manual', name: 'Direct Stock Investment', type: 'stock_manual', color: '#6366f1' },
  ],
  investmentEvents: [],
  strategyAllocations: [],
  strategyWithdrawals: [],
  stockPriceTimeline: [],
};

export function reducer(state: SimulationState, action: Action): SimulationState {
  switch (action.type) {
    case 'SET_START_DATE':
      return { ...state, settings: { ...state.settings, startDate: action.payload } };

    case 'SET_END_DATE':
      return { ...state, settings: { ...state.settings, endDate: action.payload } };

    case 'SET_CURRENT_PRICE':
      return { ...state, settings: { ...state.settings, currentStockPrice: action.payload } };

    case 'SET_CASH_PARKING_STRATEGY':
      return { ...state, settings: { ...state.settings, cashParkingStrategyId: action.payload } };

    case 'SET_REPORT_NAME':
      return { ...state, settings: { ...state.settings, reportName: action.payload } };

    case 'ADD_CONTRIBUTION_RULE':
      return {
        ...state,
        contributionRules: [...state.contributionRules, { ...action.payload, id: uid() }],
      };

    case 'UPDATE_CONTRIBUTION_RULE':
      return {
        ...state,
        contributionRules: state.contributionRules.map((r) =>
          r.id === action.payload.id ? action.payload : r
        ),
      };

    case 'DELETE_CONTRIBUTION_RULE':
      return {
        ...state,
        contributionRules: state.contributionRules.filter((r) => r.id !== action.payload),
      };

    case 'ADD_LUMP_SUM':
      return {
        ...state,
        lumpSums: [...state.lumpSums, { ...action.payload, id: uid() }],
      };

    case 'UPDATE_LUMP_SUM':
      return {
        ...state,
        lumpSums: state.lumpSums.map((ls) =>
          ls.id === action.payload.id ? action.payload : ls
        ),
      };

    case 'DELETE_LUMP_SUM':
      return {
        ...state,
        lumpSums: state.lumpSums.filter((ls) => ls.id !== action.payload),
      };

    case 'SET_MONTH_OVERRIDE':
      return {
        ...state,
        monthOverrides: [
          ...state.monthOverrides.filter((o) => o.month !== action.payload.month),
          action.payload,
        ],
      };

    case 'DELETE_MONTH_OVERRIDE':
      return {
        ...state,
        monthOverrides: state.monthOverrides.filter((o) => o.month !== action.payload),
      };

    case 'ADD_CONTRIBUTION_SPLIT_RULE':
      return {
        ...state,
        contributionSplitRules: [
          ...state.contributionSplitRules,
          { ...action.payload, id: uid() },
        ],
      };

    case 'UPDATE_CONTRIBUTION_SPLIT_RULE':
      return {
        ...state,
        contributionSplitRules: state.contributionSplitRules.map((r) =>
          r.id === action.payload.id ? action.payload : r
        ),
      };

    case 'DELETE_CONTRIBUTION_SPLIT_RULE':
      return {
        ...state,
        contributionSplitRules: state.contributionSplitRules.filter(
          (r) => r.id !== action.payload
        ),
      };

    case 'ADD_INVESTMENT_EVENT': {
      const shares = action.payload.amountInvested / action.payload.stockPrice;
      const event: InvestmentEvent = {
        ...action.payload,
        id: uid(),
        sharesPurchased: shares,
        fundingSource: action.payload.fundingSource ?? { type: 'cash_pool' },
      };
      // Also add to stock price timeline if not already present
      const existingPrice = state.stockPriceTimeline.find(
        (sp) => sp.date === action.payload.date
      );
      const newTimeline = existingPrice
        ? state.stockPriceTimeline.map((sp) =>
            sp.date === action.payload.date
              ? { ...sp, price: action.payload.stockPrice, isInvestmentDate: true }
              : sp
          )
        : [
            ...state.stockPriceTimeline,
            {
              id: uid(),
              date: action.payload.date,
              price: action.payload.stockPrice,
              isInvestmentDate: true,
            },
          ];
      // If funded from a strategy, auto-create a withdrawal
      const newWithdrawals =
        action.payload.fundingSource?.type === 'strategy'
          ? [
              ...state.strategyWithdrawals,
              {
                id: uid(),
                strategyId: action.payload.fundingSource.strategyId,
                date: action.payload.date,
                amount: action.payload.amountInvested,
                withdrawAll: action.payload.investAll,
                purpose: `Stock buy @ ₹${action.payload.stockPrice}`,
              },
            ]
          : state.strategyWithdrawals;
      return {
        ...state,
        investmentEvents: [...state.investmentEvents, event],
        stockPriceTimeline: newTimeline,
        strategyWithdrawals: newWithdrawals,
      };
    }

    case 'UPDATE_INVESTMENT_EVENT':
      return {
        ...state,
        investmentEvents: state.investmentEvents.map((e) =>
          e.id === action.payload.id ? action.payload : e
        ),
      };

    case 'DELETE_INVESTMENT_EVENT':
      return {
        ...state,
        investmentEvents: state.investmentEvents.filter((e) => e.id !== action.payload),
      };

    case 'ADD_STOCK_PRICE':
      return {
        ...state,
        stockPriceTimeline: [...state.stockPriceTimeline, { ...action.payload, id: uid() }],
      };

    case 'UPDATE_STOCK_PRICE':
      return {
        ...state,
        stockPriceTimeline: state.stockPriceTimeline.map((sp) =>
          sp.id === action.payload.id ? action.payload : sp
        ),
      };

    case 'DELETE_STOCK_PRICE':
      return {
        ...state,
        stockPriceTimeline: state.stockPriceTimeline.filter((sp) => sp.id !== action.payload),
      };

    case 'ADD_STRATEGY':
      return {
        ...state,
        strategies: [...state.strategies, { ...action.payload, id: uid() } as Strategy],
      };

    case 'UPDATE_STRATEGY':
      return {
        ...state,
        strategies: state.strategies.map((s) =>
          s.id === action.payload.id ? action.payload : s
        ),
      };

    case 'DELETE_STRATEGY':
      return {
        ...state,
        strategies: state.strategies.filter((s) => s.id !== action.payload),
        strategyAllocations: state.strategyAllocations.filter(
          (a) => a.strategyId !== action.payload
        ),
        strategyWithdrawals: state.strategyWithdrawals.filter(
          (w) => w.strategyId !== action.payload
        ),
      };

    case 'ADD_STRATEGY_ALLOCATION':
      return {
        ...state,
        strategyAllocations: [
          ...state.strategyAllocations,
          { ...action.payload, id: uid() },
        ],
      };

    case 'DELETE_STRATEGY_ALLOCATION':
      return {
        ...state,
        strategyAllocations: state.strategyAllocations.filter(
          (a) => a.id !== action.payload
        ),
      };

    case 'ADD_STRATEGY_WITHDRAWAL':
      return {
        ...state,
        strategyWithdrawals: [
          ...state.strategyWithdrawals,
          { ...action.payload, id: uid() },
        ],
      };

    case 'DELETE_STRATEGY_WITHDRAWAL':
      return {
        ...state,
        strategyWithdrawals: state.strategyWithdrawals.filter(
          (w) => w.id !== action.payload
        ),
      };

    case 'LOAD_SAMPLE_DATA':
      return { ...sampleState };

    case 'RESET':
      return { ...initialState };

    default:
      return state;
  }
}

// --- Context ---

interface SimulationContextType {
  state: SimulationState;
  dispatch: React.Dispatch<Action>;
}

export const SimulationContext = createContext<SimulationContextType>({
  state: initialState,
  dispatch: () => {},
});

export function useSimulation() {
  return useContext(SimulationContext);
}
