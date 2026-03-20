'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
} from 'recharts';
import type { StockPricePoint, InvestmentEvent } from '@/lib/types';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Activity } from 'lucide-react';

interface Props {
  priceTimeline: StockPricePoint[];
  investments: InvestmentEvent[];
}

export function PriceChart({ priceTimeline, investments }: Props) {
  const sorted = [...priceTimeline].sort((a, b) => a.date.localeCompare(b.date));
  const data = sorted.map((sp) => ({
    date: sp.date,
    dateLabel: formatDate(sp.date),
    price: sp.price,
    isInvestment: sp.isInvestmentDate,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-violet-600" />
          Stock Price Timeline
        </CardTitle>
      </CardHeader>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0]?.payload;
                const investment = investments.find((i) => i.date === point?.date);
                return (
                  <div className="rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg p-3 text-sm">
                    <div className="font-medium text-slate-800 mb-1">{label}</div>
                    <div className="font-mono text-violet-600">
                      ₹{formatNumber(point?.price, 2)}
                    </div>
                    {investment && (
                      <div className="mt-1 pt-1 border-t border-slate-100 text-xs text-indigo-600">
                        Bought {formatNumber(investment.sharesPurchased, 2)} shares
                        for {formatCurrency(investment.amountInvested)}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="price"
              stroke="#8b5cf6"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
            />
            {data
              .filter((d) => d.isInvestment)
              .map((d) => (
                <ReferenceDot
                  key={d.date}
                  x={d.dateLabel}
                  y={d.price}
                  r={5}
                  fill="#6366f1"
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 rounded-full bg-violet-500" />
          Price checkpoints
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-indigo-500 border-2 border-white shadow" />
          Buy events
        </div>
      </div>
    </Card>
  );
}
