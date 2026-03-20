'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatCurrencyPrecise,
} from '@/lib/utils';
import { getAvailableCash } from '@/lib/engine';
import { TrendingUp, Plus, Trash2, ShoppingCart, Banknote } from 'lucide-react';

export function InvestmentEvents() {
  const { state, dispatch } = useSimulation();
  const availableCash = getAvailableCash(state);

  const [form, setForm] = useState({
    date: '',
    stockPrice: '',
    amount: '',
    investAll: false,
  });

  const stockStrategyId =
    state.strategies.find((s) => s.type === 'stock_manual')?.id ?? 'stock_manual';

  const stockEvents = state.investmentEvents
    .filter((e) => e.strategyId === stockStrategyId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const addEvent = () => {
    if (!form.date || !form.stockPrice) return;
    const price = Number(form.stockPrice);
    const amount = form.investAll ? availableCash : Number(form.amount);
    if (amount <= 0 || price <= 0) return;

    dispatch({
      type: 'ADD_INVESTMENT_EVENT',
      payload: {
        date: form.date,
        stockPrice: price,
        amountInvested: amount,
        investAll: form.investAll,
        strategyId: stockStrategyId,
      },
    });
    setForm({ date: '', stockPrice: '', amount: '', investAll: false });
  };

  const totalInvested = stockEvents.reduce((s, e) => s + e.amountInvested, 0);
  const totalShares = stockEvents.reduce((s, e) => s + e.sharesPurchased, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-indigo-600" />
          Stock Buy Events
        </CardTitle>
        <div className="flex gap-2">
          <Badge variant="info">{stockEvents.length} buys</Badge>
          <Badge variant="success">{formatNumber(totalShares, 4)} shares</Badge>
        </div>
      </CardHeader>

      {/* Available Cash Indicator */}
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3">
        <Banknote className="h-5 w-5 text-emerald-600" />
        <div>
          <div className="text-sm font-medium text-emerald-800">
            Available Cash Pool: {formatCurrency(availableCash)}
          </div>
          <div className="text-xs text-emerald-600">
            Accumulated contributions minus all deployments
          </div>
        </div>
      </div>

      {/* Existing Events */}
      <div className="space-y-2 mb-4">
        {stockEvents.map((event) => (
          <div
            key={event.id}
            className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"
          >
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800">
                  {formatDate(event.date)}
                </span>
                <span className="text-slate-400">@</span>
                <span className="text-indigo-600 font-mono">
                  ₹{formatNumber(event.stockPrice, 2)}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Invested {formatCurrency(event.amountInvested)} →{' '}
                <span className="text-emerald-600 font-medium">
                  {formatNumber(event.sharesPurchased, 4)} shares
                </span>
                {event.investAll && (
                  <Badge variant="warning" className="ml-2">
                    Full deploy
                  </Badge>
                )}
              </div>
            </div>
            <button
              onClick={() =>
                dispatch({ type: 'DELETE_INVESTMENT_EVENT', payload: event.id })
              }
              className="text-slate-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Add New Event */}
      <div className="space-y-3 rounded-xl border border-dashed border-slate-300 p-4">
        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Record New Buy
        </h4>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 items-end">
          <Input
            label="Buy Date"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <Input
            label="Stock Price"
            type="number"
            prefix="₹"
            placeholder="250"
            value={form.stockPrice}
            onChange={(e) => setForm({ ...form, stockPrice: e.target.value })}
          />
          <div className="space-y-1.5">
            <Input
              label="Amount to Invest"
              type="number"
              prefix="₹"
              placeholder={form.investAll ? 'All cash' : '100000'}
              value={form.investAll ? '' : form.amount}
              disabled={form.investAll}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.investAll}
                onChange={(e) =>
                  setForm({ ...form, investAll: e.target.checked, amount: '' })
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-slate-600">Invest all cash</span>
            </label>
            <Button onClick={addEvent} size="md" className="w-full">
              <TrendingUp className="h-4 w-4" /> Buy
            </Button>
          </div>
        </div>

        {form.investAll && (
          <p className="text-xs text-amber-600">
            Will deploy entire available cash pool ({formatCurrency(availableCash)})
          </p>
        )}
      </div>

      {/* Summary Row */}
      {stockEvents.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-indigo-50 p-3">
            <div className="text-xs text-indigo-500">Total Invested</div>
            <div className="text-sm font-bold text-indigo-700">
              {formatCurrency(totalInvested)}
            </div>
          </div>
          <div className="rounded-xl bg-violet-50 p-3">
            <div className="text-xs text-violet-500">Total Shares</div>
            <div className="text-sm font-bold text-violet-700">
              {formatNumber(totalShares, 4)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100 p-3">
            <div className="text-xs text-slate-500">Avg Buy Price</div>
            <div className="text-sm font-bold text-slate-700">
              {totalShares > 0
                ? formatCurrencyPrecise(totalInvested / totalShares)
                : '—'}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
