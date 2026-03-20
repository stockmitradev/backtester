'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getAvailableCash } from '@/lib/engine';
import type { FixedReturnStrategy, CustomStrategy } from '@/lib/types';
import { Layers, Plus, Trash2, Percent, PiggyBank } from 'lucide-react';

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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-indigo-600" />
          Other Strategies
        </CardTitle>
        <Badge variant="success">
          Cash available: {formatCurrency(availableCash)}
        </Badge>
      </CardHeader>

      <p className="text-sm text-slate-500 mb-4">
        Add fixed-return strategies (FD, debt funds, etc.) and allocate capital from your cash pool.
      </p>

      {/* Existing Strategies */}
      {fixedStrategies.map((strategy) => {
        const allocations = state.strategyAllocations.filter(
          (a) => a.strategyId === strategy.id
        );
        const totalAllocated = allocations.reduce((s, a) => s + a.amount, 0);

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
                  {strategy.compoundingFrequency} compounding •{' '}
                  {formatCurrency(totalAllocated)} allocated
                </div>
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

            {allocations.length > 0 && (
              <div className="px-4 py-2 space-y-1">
                {allocations.map((alloc) => (
                  <div
                    key={alloc.id}
                    className="flex items-center gap-2 text-xs text-slate-600"
                  >
                    <span>{formatDate(alloc.date)}</span>
                    <span>→</span>
                    <span className="font-medium">{formatCurrency(alloc.amount)}</span>
                    <div className="flex-1" />
                    <button
                      onClick={() =>
                        dispatch({
                          type: 'DELETE_STRATEGY_ALLOCATION',
                          payload: alloc.id,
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
        <div className="space-y-3 rounded-xl border border-dashed border-emerald-300 p-4">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <Percent className="h-4 w-4" /> Allocate Cash to Strategy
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
              <Plus className="h-4 w-4" /> Allocate
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
