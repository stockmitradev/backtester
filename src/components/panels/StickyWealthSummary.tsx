'use client';

import type { PerformanceSummary, Strategy } from '@/lib/types';
import { formatCurrency, formatPercent, formatNumber } from '@/lib/utils';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  BarChart3,
  PiggyBank,
  Target,
  Clock,
  ShoppingCart,
} from 'lucide-react';

interface Props {
  summary: PerformanceSummary;
  strategies: Strategy[];
}

function MetricCard({
  icon: Icon,
  label,
  value,
  subValue,
  color = 'slate',
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  subValue?: string;
  color?: string;
}) {
  const colorMap: Record<string, string> = {
    slate: 'bg-slate-50 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    violet: 'bg-violet-50 text-violet-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  };

  return (
    <div className={`rounded-xl p-3 ${colorMap[color] || colorMap.slate}`}>
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="h-3.5 w-3.5 opacity-60" />
        <span className="text-xs font-medium opacity-70">{label}</span>
      </div>
      <div className="text-sm font-bold">{value}</div>
      {subValue && <div className="text-xs opacity-60 mt-0.5">{subValue}</div>}
    </div>
  );
}

export function StickyWealthSummary({ summary, strategies }: Props) {
  const isPositive = (summary.absoluteGain ?? 0) >= 0;
  const GainIcon = isPositive ? TrendingUp : TrendingDown;

  return (
    <div className="sticky top-4 space-y-3">
      {/* Main Wealth Card */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-700 p-5 text-white shadow-xl">
        <div className="text-xs font-medium text-indigo-200 uppercase tracking-wider mb-1">
          Total Wealth
        </div>
        <div className="text-3xl font-bold">
          {formatCurrency(summary.totalWealth)}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <GainIcon className="h-4 w-4" />
          <span
            className={`text-sm font-semibold ${
              isPositive ? 'text-emerald-300' : 'text-red-300'
            }`}
          >
            {formatCurrency(summary.absoluteGain)}{' '}
            <span className="opacity-80">
              ({formatPercent(summary.percentageReturn)})
            </span>
          </span>
        </div>
        {summary.cagr !== null && (
          <div className="mt-1 text-xs text-indigo-200">
            CAGR: {formatPercent(summary.cagr)} over{' '}
            {(summary.timeSpanMonths / 12).toFixed(1)} years
          </div>
        )}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-2">
        <MetricCard
          icon={Wallet}
          label="Total Contributed"
          value={formatCurrency(summary.totalContributed)}
          color="slate"
        />
        <MetricCard
          icon={ShoppingCart}
          label="Deployed to Stock"
          value={formatCurrency(summary.totalDeployedToStock)}
          subValue={`${summary.investmentCount} buys`}
          color="indigo"
        />
        <MetricCard
          icon={PiggyBank}
          label="Cash Pool"
          value={formatCurrency(summary.cashRemaining)}
          color="amber"
        />
        <MetricCard
          icon={BarChart3}
          label="Stock Value"
          value={formatCurrency(summary.currentStockValue)}
          subValue={`${formatNumber(summary.totalSharesAccumulated, 2)} shares`}
          color="violet"
        />
        <MetricCard
          icon={Target}
          label="Avg Buy Price"
          value={`₹${formatNumber(summary.averageBuyPrice, 2)}`}
          color="emerald"
        />
        <MetricCard
          icon={Clock}
          label="Time Span"
          value={`${(summary.timeSpanMonths / 12).toFixed(1)} years`}
          subValue={`${summary.timeSpanMonths} months`}
          color="slate"
        />
      </div>

      {/* Strategy Values */}
      {strategies
        .filter((s) => s.type === 'fixed_return' || s.type === 'custom')
        .map((s) => {
          const value = summary.fixedReturnValues[s.id];
          if (!value) return null;
          return (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-xs font-medium text-slate-600">
                  {s.name}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-800">
                {formatCurrency(value)}
              </div>
            </div>
          );
        })}
    </div>
  );
}
