'use client';

import { useReducer, useMemo } from 'react';
import { SimulationContext, reducer, initialState } from '@/lib/store';
import { runSimulation } from '@/lib/engine';
import { SimulationSetup } from './panels/SimulationSetup';
import { ContributionPlanner } from './panels/ContributionPlanner';
import { InvestmentEvents } from './panels/InvestmentEvents';
import { StockPriceTimeline } from './panels/StockPriceTimeline';
import { StrategyPanel } from './panels/StrategyPanel';
import { ContributionSplitPanel } from './panels/ContributionSplitPanel';
import { StickyWealthSummary } from './panels/StickyWealthSummary';
import { WealthLedger } from './panels/WealthLedger';
import { WealthChart } from './charts/WealthChart';
import { CashPoolChart, AllocationPieChart } from './charts/BreakdownChart';
import { PriceChart } from './charts/PriceChart';
import { Button } from './ui/Button';
import { Sparkles, Printer } from 'lucide-react';

export function SimulationApp() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const result = useMemo(() => {
    try {
      return runSimulation(state);
    } catch {
      return null;
    }
  }, [state]);

  const hasData =
    state.contributionRules.length > 0 ||
    state.investmentEvents.length > 0 ||
    state.stockPriceTimeline.length > 0;

  const handleDownloadPdf = () => {
    const previousTitle = document.title;
    const cleanName = state.settings.reportName.trim();
    document.title = cleanName || 'wealthlab-report';
    window.print();
    window.setTimeout(() => {
      document.title = previousTitle;
    }, 300);
  };

  return (
    <SimulationContext.Provider value={{ state, dispatch }}>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30">
        {/* Header */}
        <header className="border-b border-slate-200/60 bg-white/70 backdrop-blur-xl sticky top-0 z-50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  WealthLab
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Investment Strategy Backtesting & Wealth Simulation
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
                <Button onClick={handleDownloadPdf} variant="secondary" size="sm">
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </Button>
                <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 font-medium">
                  {state.settings.startDate} → {state.settings.endDate}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column — Input Panels */}
            <div className="lg:col-span-8 space-y-6">
              <SimulationSetup />
              <ContributionPlanner />
              <InvestmentEvents />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <StrategyPanel />
                <ContributionSplitPanel />
              </div>

              <StockPriceTimeline />

              {/* Charts */}
              {hasData && result && (
                <>
                  <WealthChart
                    timeline={result.wealthTimeline}
                    investments={state.investmentEvents}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <PriceChart
                      priceTimeline={state.stockPriceTimeline}
                      investments={state.investmentEvents}
                    />
                    <CashPoolChart timeline={result.wealthTimeline} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <AllocationPieChart
                      summary={result.summary}
                      strategies={state.strategies}
                    />
                    <div /> {/* Balance grid */}
                  </div>

                  <WealthLedger timeline={result.wealthTimeline} strategies={state.strategies} />
                </>
              )}

              {!hasData && (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
                  <Sparkles className="h-10 w-10 text-indigo-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-2">
                    Start Building Your Simulation
                  </h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto mb-4">
                    Set your date range, add contribution rules, record stock buys,
                    and watch your wealth story unfold. Or load the example scenario
                    to explore.
                  </p>
                  <button
                    onClick={() => dispatch({ type: 'LOAD_SAMPLE_DATA' })}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors shadow-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                    Load Example Scenario
                  </button>
                </div>
              )}
            </div>

            {/* Right Column — Sticky Summary */}
            <div className="lg:col-span-4">
              {result && (
                <StickyWealthSummary
                  summary={result.summary}
                  strategies={state.strategies}
                />
              )}
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200/60 bg-white/50 mt-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 text-center text-xs text-slate-400">
            WealthLab — Investment Strategy Backtesting Tool. For simulation purposes only.
            Not financial advice.
          </div>
        </footer>
      </div>
    </SimulationContext.Provider>
  );
}
