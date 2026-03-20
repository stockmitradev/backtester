'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getAvailableCash, getStrategyValueBreakdown } from '@/lib/engine';
import type { FixedReturnStrategy, CustomStrategy } from '@/lib/types';
import { Layers, Plus, Trash2, PiggyBank, ArrowUpRight, ArrowDownLeft, Lock, Unlock } from 'lucide-react';

export function StrategyPanel() {
  const { state, dispatch } = useSimulation();
  const availableCash = getAvailableCash(state);

  const [newStrategy, setNewStrategy] = useState({
    name: '',
    annualReturn: '7.5',
    compounding: 'quarterly' as 'monthly' | 'quarterly' | 'annually',
  });

  const [allocForm, setAllocForm] = useState({
    strategyId: '',
    date: '',
    amount: '',
  });

  const [withdrawForm, setWithdrawForm] = useState({
    strategyId: '',
    date: '',
    amount: '',
    withdrawAll: false,
    purpose: '',
  });

  const fixedStrategies = state.strategies.filter(
    (s) => s.type === 'fixed_return' || s.type === 'custom'
  ) as (FixedReturnStrategy | CustomStrategy)[];

  const addStrategy = () => {
    if (!newStrategy.name) return;
    dispatch({
      type: 'ADD_STRATEGY',
      payload: {
        name: newStrategy.name,
        type: 'fixed_return',
        annualReturnPercent: Number(newStrategy.annualReturn),
        compoundingFrequency: newStrategy.compounding,
        color: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
      } as Omit<FixedReturnStrategy, 'id'>,
    });
    setNewStrategy({ name: '', annualReturn: '7.5', compounding: 'quarterly' });
  };

  const allocate = () => {
    if (!allocForm.strategyId || !allocForm.date || !allocForm.amount) return;
    dispatch({
      type: 'ADD_STRATEGY_ALLOCATION',
      payload: {
        strategyId: allocForm.strategyId,
        date: allocForm.date,
        amount: Number(allocForm.amount),
      },
    });
    setAllocForm({ strategyId: '', date: '', amount: '' });
  };

  const withdraw = () => {
    if (!withdrawForm.strategyId || !withdrawForm.date) return;
    if (!withdrawForm.withdrawAll && !withdrawForm.amount) return;

    const parkedValue = getStrategyValueBreakdown(
      state, withdrawForm.strategyId, withdrawForm.date
    ).parked;
    const amount = withdrawForm.withdrawAll ? parkedValue : Number(withdrawForm.amount);
    if (amount <= 0) return;

    dispatch({
      type: 'ADD_STRATEGY_WITHDRAWAL',
      payload: {
        strategyId: withdrawForm.strategyId,
        date: withdrawForm.date,
        amount,
        withdrawAll: withdrawForm.withdrawAll,
        purpose: withdrawForm.purpose || undefined,
      },
    });
    setWithdrawForm({ strategyId: '', date: '', amount: '', withdrawAll: false, purpose: '' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-indigo-600" />
          Other Strategies
        </CardTitle>
        <Badge variant="success">
          Cash: {formatCurrency(availableCash)}
        </Badge>
      </CardHeader>

      <p className="text-sm text-slate-500 mb-4">
        Park cash in fixed-return strategies. Withdraw anytime to deploy into stocks.
      </p>

      {/* Existing Strategies with allocation + withdrawal history */}
      {fixedStrategies.map((strategy) => {
        const allocations = state.strategyAllocations.filter(
          (a) => a.strategyId === strategy.id
        );
        const withdrawals = state.strategyWithdrawals.filter(
          (w) => w.strategyId === strategy.id
        );
        const totalWithdrawn = withdrawals.reduce((s, w) => s + w.amount, 0);
        const breakdown = getStrategyValueBreakdown(
          state,
          strategy.id,
          state.settings.endDate
        );
        const currentValue = breakdown.total;

        // Merge allocations and withdrawals into a single timeline
        type TimelineEntry =
          | { type: 'deposit'; id: string; date: string; amount: number }
          | { type: 'withdrawal'; id: string; date: string; amount: number; purpose?: string };

        const timeline: TimelineEntry[] = [
          ...allocations.map((a) => ({
            type: 'deposit' as const,
            id: a.id,
            date: a.date,
            amount: a.amount,
          })),
          ...withdrawals.map((w) => ({
            type: 'withdrawal' as const,
            id: w.id,
            date: w.date,
            amount: w.amount,
            purpose: w.purpose,
          })),
        ].sort((a, b) => a.date.localeCompare(b.date));

        return (
          <div
            key={strategy.id}
            className="mb-4 rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-3">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: strategy.color }}
              />
              <div className="flex-1">
                <div className="font-medium text-sm text-slate-800">
                  {strategy.name}
                </div>
                <div className="text-xs text-slate-500">
                  {strategy.annualReturnPercent}% p.a. •{' '}
                  {strategy.compoundingFrequency} compounding
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-emerald-700">
                  {formatCurrency(currentValue)}
                </div>
                <div className="text-xs text-slate-400">current value</div>
              </div>
              <button
                onClick={() =>
                  dispatch({ type: 'DELETE_STRATEGY', payload: strategy.id })
                }
                className="text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {/* Unified timeline of deposits and withdrawals */}
            {timeline.length > 0 && (
              <div className="px-4 py-2 space-y-1">
                {timeline.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-2 text-xs"
                  >
                    {entry.type === 'deposit' ? (
                      <ArrowDownLeft className="h-3 w-3 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <ArrowUpRight className="h-3 w-3 text-amber-500 flex-shrink-0" />
                    )}
                    <span className="text-slate-500">{formatDate(entry.date)}</span>
                    <span
                      className={`font-medium ${
                        entry.type === 'deposit'
                          ? 'text-emerald-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {entry.type === 'deposit' ? '+' : '−'}
                      {formatCurrency(entry.amount)}
                    </span>
                    {entry.type === 'withdrawal' && entry.purpose && (
                      <span className="text-slate-400 truncate">
                        — {entry.purpose}
                      </span>
                    )}
                    <div className="flex-1" />
                    <button
                      onClick={() =>
                        dispatch({
                          type:
                            entry.type === 'deposit'
                              ? 'DELETE_STRATEGY_ALLOCATION'
                              : 'DELETE_STRATEGY_WITHDRAWAL',
                          payload: entry.id,
                        })
                      }
                      className="text-slate-300 hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Quick stats */}
            <div className="grid grid-cols-4 gap-px bg-slate-200">
              <div className="bg-white px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-0.5 text-xs text-amber-500">
                  <Lock className="h-3 w-3" /> Locked
                </div>
                <div className="text-xs font-semibold text-amber-700">
                  {formatCurrency(breakdown.permanent)}
                </div>
              </div>
              <div className="bg-white px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-0.5 text-xs text-emerald-500">
                  <Unlock className="h-3 w-3" /> Parked
                </div>
                <div className="text-xs font-semibold text-emerald-700">
                  {formatCurrency(breakdown.parked)}
                </div>
              </div>
              <div className="bg-white px-2 py-2 text-center">
                <div className="text-xs text-slate-400">Withdrawn</div>
                <div className="text-xs font-semibold text-slate-600">
                  {formatCurrency(totalWithdrawn)}
                </div>
              </div>
              <div className="bg-white px-2 py-2 text-center">
                <div className="text-xs text-indigo-500">Total Value</div>
                <div className="text-xs font-semibold text-indigo-700">
                  {formatCurrency(currentValue)}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Add New Strategy */}
      <div className="space-y-3 rounded-xl border border-dashed border-slate-300 p-4 mb-4">
        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <PiggyBank className="h-4 w-4" /> Add Fixed-Return Strategy
        </h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 items-end">
          <Input
            label="Name"
            placeholder="Fixed Deposit"
            value={newStrategy.name}
            onChange={(e) =>
              setNewStrategy({ ...newStrategy, name: e.target.value })
            }
          />
          <Input
            label="Annual Return %"
            type="number"
            suffix="%"
            value={newStrategy.annualReturn}
            onChange={(e) =>
              setNewStrategy({ ...newStrategy, annualReturn: e.target.value })
            }
          />
          <Select
            label="Compounding"
            value={newStrategy.compounding}
            onChange={(e) =>
              setNewStrategy({
                ...newStrategy,
                compounding: e.target.value as 'monthly' | 'quarterly' | 'annually',
              })
            }
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' },
              { value: 'annually', label: 'Annually' },
            ]}
          />
          <Button onClick={addStrategy} variant="secondary">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </div>

      {/* Allocate to Strategy */}
      {fixedStrategies.length > 0 && (
        <div className="space-y-3 rounded-xl border border-dashed border-emerald-300 p-4 mb-4">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" /> Deposit Cash into Strategy
          </h4>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 items-end">
            <Select
              label="Strategy"
              value={allocForm.strategyId}
              onChange={(e) =>
                setAllocForm({ ...allocForm, strategyId: e.target.value })
              }
              options={[
                { value: '', label: 'Select...' },
                ...fixedStrategies.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <Input
              label="Date"
              type="date"
              value={allocForm.date}
              onChange={(e) =>
                setAllocForm({ ...allocForm, date: e.target.value })
              }
            />
            <Input
              label="Amount"
              type="number"
              prefix="₹"
              placeholder="100000"
              value={allocForm.amount}
              onChange={(e) =>
                setAllocForm({ ...allocForm, amount: e.target.value })
              }
            />
            <Button onClick={allocate}>
              <Plus className="h-4 w-4" /> Deposit
            </Button>
          </div>
        </div>
      )}

      {/* Withdraw from Strategy */}
      {fixedStrategies.length > 0 && (
        <div className="space-y-3 rounded-xl border border-dashed border-amber-300 p-4">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <ArrowUpRight className="h-4 w-4 text-amber-500" /> Withdraw to Cash Pool
          </h4>
          <p className="text-xs text-slate-500">
            Pull money from a strategy back into your cash pool — e.g. when a stock buying opportunity comes.
            Withdrawn amount includes compounded returns earned till the withdrawal date.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 items-end">
            <Select
              label="From Strategy"
              value={withdrawForm.strategyId}
              onChange={(e) =>
                setWithdrawForm({ ...withdrawForm, strategyId: e.target.value })
              }
              options={[
                { value: '', label: 'Select...' },
                ...fixedStrategies.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <Input
              label="Withdrawal Date"
              type="date"
              value={withdrawForm.date}
              onChange={(e) =>
                setWithdrawForm({ ...withdrawForm, date: e.target.value })
              }
            />
            <div className="space-y-1.5">
              <Input
                label="Amount"
                type="number"
                prefix="₹"
                placeholder={withdrawForm.withdrawAll ? 'All' : '100000'}
                value={withdrawForm.withdrawAll ? '' : withdrawForm.amount}
                disabled={withdrawForm.withdrawAll}
                onChange={(e) =>
                  setWithdrawForm({ ...withdrawForm, amount: e.target.value })
                }
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={withdrawForm.withdrawAll}
                  onChange={(e) =>
                    setWithdrawForm({
                      ...withdrawForm,
                      withdrawAll: e.target.checked,
                      amount: '',
                    })
                  }
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span className="text-slate-600">Withdraw all parked</span>
              </label>
            </div>
            <div className="space-y-1.5">
              <Input
                label="Purpose"
                placeholder="Stock opportunity"
                value={withdrawForm.purpose}
                onChange={(e) =>
                  setWithdrawForm({ ...withdrawForm, purpose: e.target.value })
                }
              />
              <Button onClick={withdraw} variant="secondary" className="w-full">
                <ArrowUpRight className="h-4 w-4" /> Withdraw
              </Button>
            </div>
          </div>
          {withdrawForm.strategyId && withdrawForm.date && (() => {
            const wb = getStrategyValueBreakdown(state, withdrawForm.strategyId, withdrawForm.date);
            return (
              <div className="text-xs space-y-1 rounded-lg bg-amber-50 p-2">
                <div className="flex gap-4">
                  <span className="text-slate-600">
                    Total value: <span className="font-semibold font-mono">{formatCurrency(wb.total)}</span>
                  </span>
                  <span className="flex items-center gap-0.5 text-amber-600">
                    <Lock className="h-3 w-3" /> Locked: <span className="font-semibold font-mono">{formatCurrency(wb.permanent)}</span>
                  </span>
                  <span className="flex items-center gap-0.5 text-emerald-600">
                    <Unlock className="h-3 w-3" /> Withdrawable: <span className="font-semibold font-mono">{formatCurrency(wb.parked)}</span>
                  </span>
                </div>
                <p className="text-amber-500">
                  Only the parked/manually allocated portion can be withdrawn. Auto-split contributions stay locked.
                </p>
              </div>
            );
          })()}
        </div>
      )}
    </Card>
  );
}
