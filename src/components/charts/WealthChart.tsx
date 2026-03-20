'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
  Legend,
} from 'recharts';
import type { WealthSnapshot, InvestmentEvent } from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { TrendingUp } from 'lucide-react';

interface Props {
  timeline: WealthSnapshot[];
  investments: InvestmentEvent[];
}

export function WealthChart({ timeline, investments }: Props) {
  const data = timeline.map((snap) => ({
    date: snap.date,
    dateLabel: formatDate(snap.date),
    totalWealth: snap.totalWealth,
    stockValue: snap.stockValue,
    cashPool: snap.cashPool,
    otherStrategies: Object.values(snap.fixedReturnValues).reduce((s, v) => s + v, 0),
    contributed: snap.totalContributed,
  }));

  const investmentDates = new Set(investments.map((i) => i.date));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-indigo-600" />
          Wealth Evolution
        </CardTitle>
      </CardHeader>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradWealth" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradContrib" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg p-3 text-sm">
                    <div className="font-medium text-slate-800 mb-1">{label}</div>
                    {payload.map((entry, idx) => (
                      <div key={idx} className="flex justify-between gap-4">
                        <span style={{ color: entry.color ?? '#333' }}>{entry.name}</span>
                        <span className="font-mono">{formatCurrency(entry.value as number)}</span>
                      </div>
                    ))}
                  </div>
                );
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              iconType="circle"
              iconSize={8}
            />
            <Area
              type="monotone"
              dataKey="contributed"
              name="Capital Contributed"
              stroke="#94a3b8"
              fill="url(#gradContrib)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="totalWealth"
              name="Total Wealth"
              stroke="#6366f1"
              fill="url(#gradWealth)"
              strokeWidth={2.5}
              dot={false}
            />
            {/* Investment markers */}
            {data
              .filter((d) => investmentDates.has(d.date))
              .map((d) => (
                <ReferenceDot
                  key={d.date}
                  x={d.dateLabel}
                  y={d.totalWealth ?? 0}
                  r={4}
                  fill="#6366f1"
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
