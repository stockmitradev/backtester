'use client';

import type { WealthSnapshot, Strategy } from '@/lib/types';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/utils';
import { ScrollText } from 'lucide-react';

interface Props {
  timeline: WealthSnapshot[];
  strategies: Strategy[];
}

export function WealthLedger({ timeline, strategies }: Props) {
  if (timeline.length === 0) return null;
  const strategyIds = Array.from(
    new Set(timeline.flatMap((snap) => Object.keys(snap.fixedReturnValues)))
  );
  const getStrategyName = (strategyId: string) =>
    strategies.find((s) => s.id === strategyId)?.name ?? strategyId;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-indigo-600" />
          Wealth Timeline Ledger
        </CardTitle>
        <Badge>{timeline.length} data points</Badge>
      </CardHeader>

      <div className="ledger-scroll overflow-auto max-h-96 rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 sticky top-0 z-10">
            <tr>
              <th className="text-left px-3 py-2.5 text-slate-600 font-medium">Date</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Shares</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Price</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Stock Value</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Cash</th>
              {strategyIds.map((strategyId) => (
                <th
                  key={strategyId}
                  className="text-right px-3 py-2.5 text-slate-600 font-medium whitespace-nowrap"
                >
                  {getStrategyName(strategyId)}
                </th>
              ))}
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Contributed</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Total Wealth</th>
              <th className="text-right px-3 py-2.5 text-slate-600 font-medium">Return</th>
            </tr>
          </thead>
          <tbody>
            {timeline.map((snap) => (
              <tr
                key={snap.date}
                className="border-t border-slate-100 hover:bg-indigo-50/30 transition-colors"
              >
                <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                  {formatDate(snap.date)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-slate-600">
                  {formatNumber(snap.stockShares, 2)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-violet-600">
                  {snap.stockPrice !== null ? `₹${formatNumber(snap.stockPrice, 2)}` : '—'}
                </td>
                <td className="px-3 py-2 text-right font-mono text-indigo-600">
                  {formatCurrency(snap.stockValue)}
                </td>
                <td className="px-3 py-2 text-right font-mono text-amber-600">
                  {formatCurrency(snap.cashPool)}
                </td>
                {strategyIds.map((strategyId) => {
                  const value = snap.fixedReturnValues[strategyId] ?? 0;
                  return (
                    <td key={strategyId} className="px-3 py-2 text-right font-mono text-emerald-600">
                      {value > 0 ? formatCurrency(value) : '—'}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right font-mono text-slate-500">
                  {formatCurrency(snap.totalContributed)}
                </td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                  {formatCurrency(snap.totalWealth)}
                </td>
                <td className="px-3 py-2 text-right">
                  {snap.returnPercent !== null ? (
                    <span
                      className={`font-mono text-xs font-medium ${
                        snap.returnPercent >= 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {formatPercent(snap.returnPercent)}
                    </span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
