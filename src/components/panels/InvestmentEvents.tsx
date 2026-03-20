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
import { getAvailableCashAtDate, getStrategyValueBreakdown } from '@/lib/engine';
import type { FundingSource } from '@/lib/types';
import { TrendingUp, Plus, Trash2, ShoppingCart, Banknote, ArrowUpRight, Lock, Unlock } from 'lucide-react';

export function InvestmentEvents() {
  const { state, dispatch } = useSimulation();

  const fixedStrategies = state.strategies.filter(
    (s) => s.type === 'fixed_return' || s.type === 'custom'
  );

  const [form, setForm] = useState({
    date: '',
    stockPrice: '',
    amount: '',
    investAll: false,
    fundingType: 'cash_pool' as 'cash_pool' | 'strategy',
    fundingStrategyId: '',
  });

  const stockStrategyId =
    state.strategies.find((s) => s.type === 'stock_manual')?.id ?? 'stock_manual';

  const stockEvents = state.investmentEvents
    .filter((e) => e.strategyId === stockStrategyId)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Compute available amount based on funding source
  // When funding from a strategy, only the PARKED portion is available (not permanent splits)
  const valDate = form.date || state.settings.endDate;
  const availableCash = getAvailableCashAtDate(state, valDate);
  const selectedBreakdown =
    form.fundingType === 'strategy' && form.fundingStrategyId
      ? getStrategyValueBreakdown(state, form.fundingStrategyId, valDate)
      : { total: 0, permanent: 0, parked: 0 };

  const availableForInvestment =
    form.fundingType === 'cash_pool' ? availableCash : selectedBreakdown.parked;

  const addEvent = () => {
    if (!form.date || !form.stockPrice) return;
    const price = Number(form.stockPrice);
    const amount = form.investAll ? availableForInvestment : Number(form.amount);
    if (amount <= 0 || price <= 0) return;

    const fundingSource: FundingSource =
      form.fundingType === 'strategy' && form.fundingStrategyId
        ? { type: 'strategy', strategyId: form.fundingStrategyId }
        : { type: 'cash_pool' };

    dispatch({
      type: 'ADD_INVESTMENT_EVENT',
      payload: {
        date: form.date,
        stockPrice: price,
        amountInvested: amount,
        investAll: form.investAll,
        strategyId: stockStrategyId,
        fundingSource,
      },
    });
    setForm({
      date: '',
      stockPrice: '',
      amount: '',
      investAll: false,
      fundingType: 'cash_pool',
      fundingStrategyId: '',
    });
  };

  const getStrategyName = (id: string) =>
    state.strategies.find((s) => s.id === id)?.name ?? id;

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

      {/* Available Funds Indicator */}
      <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <Banknote className="h-5 w-5 text-emerald-600" />
          <div className="text-sm font-medium text-emerald-800">
            Cash Pool ({form.date ? formatDate(form.date) : 'current'}): {formatCurrency(availableCash)}
          </div>
        </div>
        {fixedStrategies.map((s) => {
          const breakdown = getStrategyValueBreakdown(state, s.id, valDate);
          if (breakdown.total <= 0) return null;
          return (
            <div key={s.id} className="flex items-center gap-3 text-xs mt-1.5 pl-8">
              <div className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="text-slate-600 font-medium">{s.name}:</span>
              <span className="font-mono text-slate-800">{formatCurrency(breakdown.total)}</span>
              <span className="text-slate-400">|</span>
              <span className="flex items-center gap-0.5 text-emerald-600">
                <Unlock className="h-3 w-3" />
                {formatCurrency(breakdown.parked)} withdrawable
              </span>
              {breakdown.permanent > 0 && (
                <>
                  <span className="text-slate-400">|</span>
                  <span className="flex items-center gap-0.5 text-amber-600">
                    <Lock className="h-3 w-3" />
                    {formatCurrency(breakdown.permanent)} locked (split)
                  </span>
                </>
              )}
            </div>
          );
        })}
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
                {event.fundingSource?.type === 'strategy' && (
                  <Badge variant="info" className="ml-2">
                    <ArrowUpRight className="h-2.5 w-2.5 mr-0.5" />
                    from {getStrategyName(event.fundingSource.strategyId)}
                  </Badge>
                )}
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

        {/* Funding Source Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Fund from
          </label>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() =>
                setForm({ ...form, fundingType: 'cash_pool', fundingStrategyId: '' })
              }
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                form.fundingType === 'cash_pool'
                  ? 'bg-emerald-100 text-emerald-700 ring-2 ring-emerald-300'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Cash Pool ({formatCurrency(availableCash)})
            </button>
            {fixedStrategies.map((s) => {
              const breakdown = getStrategyValueBreakdown(state, s.id, valDate);
              if (breakdown.parked <= 0 && breakdown.total <= 0) return null;
              return (
                <button
                  key={s.id}
                  onClick={() =>
                    setForm({
                      ...form,
                      fundingType: 'strategy',
                      fundingStrategyId: s.id,
                    })
                  }
                  disabled={breakdown.parked <= 0}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    form.fundingType === 'strategy' &&
                    form.fundingStrategyId === s.id
                      ? 'bg-indigo-100 text-indigo-700 ring-2 ring-indigo-300'
                      : breakdown.parked > 0
                      ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      : 'bg-slate-50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Unlock className="h-3 w-3" />
                  {s.name} ({formatCurrency(breakdown.parked)})
                </button>
              );
            })}
          </div>

          {/* Detail breakdown when a strategy is selected */}
          {form.fundingType === 'strategy' && form.fundingStrategyId && (
            <div className="mt-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs">
              <div className="font-medium text-indigo-700 mb-1">
                {getStrategyName(form.fundingStrategyId)} — breakdown
                {form.date && <span className="text-indigo-400"> as of {formatDate(form.date)}</span>}
              </div>
              <div className="flex gap-4">
                <span className="text-slate-600">
                  Total: <span className="font-mono font-semibold text-slate-800">{formatCurrency(selectedBreakdown.total)}</span>
                </span>
                <span className="flex items-center gap-1 text-amber-600">
                  <Lock className="h-3 w-3" />
                  Locked (split): <span className="font-mono font-semibold">{formatCurrency(selectedBreakdown.permanent)}</span>
                </span>
                <span className="flex items-center gap-1 text-emerald-600">
                  <Unlock className="h-3 w-3" />
                  Withdrawable: <span className="font-mono font-semibold">{formatCurrency(selectedBreakdown.parked)}</span>
                </span>
              </div>
              <p className="text-indigo-500 mt-1">
                Only the withdrawable (parked/manually allocated) portion can fund stock buys.
                The locked portion from auto-splits stays permanently invested.
              </p>
            </div>
          )}
        </div>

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
              placeholder={
                form.investAll
                  ? `All (${formatCurrency(availableForInvestment)})`
                  : '100000'
              }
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
              <span className="text-slate-600">
                {form.fundingType === 'strategy'
                  ? 'Invest all withdrawable'
                  : 'Invest all cash'}
              </span>
            </label>
            <Button onClick={addEvent} size="md" className="w-full">
              <TrendingUp className="h-4 w-4" /> Buy
            </Button>
          </div>
        </div>

        {form.investAll && (
          <p className="text-xs text-amber-600">
            Will deploy {formatCurrency(availableForInvestment)} from{' '}
            {form.fundingType === 'strategy'
              ? `${getStrategyName(form.fundingStrategyId)} (withdrawable portion only)`
              : 'cash pool'}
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
