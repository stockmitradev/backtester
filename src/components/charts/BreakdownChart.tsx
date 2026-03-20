'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import type { WealthSnapshot, PerformanceSummary, Strategy } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { PieChart as PieIcon, BarChart3 } from 'lucide-react';

interface CashChartProps {
  timeline: WealthSnapshot[];
}

export function CashPoolChart({ timeline }: CashChartProps) {
  // Sample at reasonable intervals (max ~30 points)
  const step = Math.max(1, Math.floor(timeline.length / 30));
  const data = timeline
    .filter((_, i) => i % step === 0 || i === timeline.length - 1)
    .map((snap) => ({
      date: snap.date.substring(0, 7),
      cashPool: snap.cashPool,
      deployed: snap.totalDeployed,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-emerald-600" />
          Cash Pool Over Time
        </CardTitle>
      </CardHeader>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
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
            <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
            <Bar
              dataKey="cashPool"
              name="Uninvested Cash"
              fill="#10b981"
              radius={[4, 4, 0, 0]}
              maxBarSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

interface AllocationProps {
  summary: PerformanceSummary;
  strategies: Strategy[];
}

export function AllocationPieChart({ summary, strategies }: AllocationProps) {
  const data = [
    {
      name: 'Stock Portfolio',
      value: summary.currentStockValue ?? 0,
      color: '#6366f1',
    },
    {
      name: 'Uninvested Cash',
      value: summary.cashRemaining,
      color: '#94a3b8',
    },
    ...strategies
      .filter((s) => s.type === 'fixed_return' || s.type === 'custom')
      .map((s) => ({
        name: s.name,
        value: summary.fixedReturnValues[s.id] ?? 0,
        color: s.color,
      })),
  ].filter((d) => d.value > 0);

  const RADIAN = Math.PI / 180;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderCustomizedLabel = (props: any) => {
    const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    if (percent < 0.05) return null;
    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11}
        fontWeight={600}
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PieIcon className="h-5 w-5 text-violet-600" />
          Wealth Allocation
        </CardTitle>
      </CardHeader>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomizedLabel}
              outerRadius={100}
              innerRadius={50}
              dataKey="value"
              strokeWidth={2}
              stroke="#fff"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0];
                return (
                  <div className="rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg p-3 text-sm">
                    <div className="font-medium text-slate-800">{d.name}</div>
                    <div className="font-mono text-indigo-600">
                      {formatCurrency(d.value as number)}
                    </div>
                  </div>
                );
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              iconType="circle"
              iconSize={8}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
