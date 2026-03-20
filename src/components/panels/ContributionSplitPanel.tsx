'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatMonth } from '@/lib/utils';
import type { SplitEntry } from '@/lib/types';
import { Split, Plus, Trash2, Percent } from 'lucide-react';

export function ContributionSplitPanel() {
  const { state, dispatch } = useSimulation();

  // Available strategies for splitting (exclude stock_manual — stock is manually deployed)
  const splittableStrategies = state.strategies.filter(
    (s) => s.type === 'fixed_return' || s.type === 'custom'
  );

  // Also include stock_manual so users can auto-allocate to stock cash bucket
  // Actually, stock is manual-buy, so splitting into stock doesn't make sense
  // Keep it to fixed-return strategies only

  const [form, setForm] = useState({
    startMonth: state.settings.startDate.substring(0, 7),
    endMonth: state.settings.endDate.substring(0, 7),
    label: '',
    splits: [] as SplitEntry[],
  });

  const [editingSplit, setEditingSplit] = useState({
    strategyId: '',
    percent: '',
  });

  const totalPercent = form.splits.reduce((s, e) => s + e.percent, 0);
  const cashPercent = 100 - totalPercent;

  const addSplitEntry = () => {
    if (!editingSplit.strategyId || !editingSplit.percent) return;
    const percent = Number(editingSplit.percent);
    if (percent <= 0 || percent > 100) return;

    // Check if adding this would exceed 100%
    const existingTotal = form.splits
      .filter((s) => s.strategyId !== editingSplit.strategyId)
      .reduce((s, e) => s + e.percent, 0);
    if (existingTotal + percent > 100) return;

    // Replace if strategy already exists, otherwise add
    const existing = form.splits.find(
      (s) => s.strategyId === editingSplit.strategyId
    );
    if (existing) {
      setForm({
        ...form,
        splits: form.splits.map((s) =>
          s.strategyId === editingSplit.strategyId
            ? { ...s, percent }
            : s
        ),
      });
    } else {
      setForm({
        ...form,
        splits: [...form.splits, { strategyId: editingSplit.strategyId, percent }],
      });
    }
    setEditingSplit({ strategyId: '', percent: '' });
  };

  const removeSplitEntry = (strategyId: string) => {
    setForm({
      ...form,
      splits: form.splits.filter((s) => s.strategyId !== strategyId),
    });
  };

  const addRule = () => {
    if (form.splits.length === 0 || !form.startMonth || !form.endMonth) return;
    dispatch({
      type: 'ADD_CONTRIBUTION_SPLIT_RULE',
      payload: {
        startMonth: form.startMonth,
        endMonth: form.endMonth,
        splits: [...form.splits],
        label: form.label || undefined,
      },
    });
    setForm({
      startMonth: form.startMonth,
      endMonth: form.endMonth,
      label: '',
      splits: [],
    });
  };

  const getStrategyName = (id: string) =>
    state.strategies.find((s) => s.id === id)?.name ?? id;
  const getStrategyColor = (id: string) =>
    state.strategies.find((s) => s.id === id)?.color ?? '#94a3b8';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Split className="h-5 w-5 text-indigo-600" />
          Contribution Auto-Split
        </CardTitle>
        <Badge variant="info">
          {state.contributionSplitRules.length} rule{state.contributionSplitRules.length !== 1 ? 's' : ''}
        </Badge>
      </CardHeader>

      <p className="text-sm text-slate-500 mb-4">
        Automatically split each month&apos;s contribution by percentage across strategies.
        The remainder stays in your cash pool for manual deployment.
      </p>

      {/* Existing Split Rules */}
      {state.contributionSplitRules.map((rule) => {
        const ruleTotal = rule.splits.reduce((s, e) => s + e.percent, 0);
        return (
          <div
            key={rule.id}
            className="mb-3 rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-3">
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-800">
                  {formatMonth(rule.startMonth)} — {formatMonth(rule.endMonth)}
                  {rule.label && (
                    <span className="ml-2 text-indigo-500 text-xs">
                      ({rule.label})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {rule.splits.map((entry) => (
                    <span
                      key={entry.strategyId}
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: `${getStrategyColor(entry.strategyId)}15`,
                        color: getStrategyColor(entry.strategyId),
                      }}
                    >
                      <div
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: getStrategyColor(entry.strategyId) }}
                      />
                      {getStrategyName(entry.strategyId)}: {entry.percent}%
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Cash pool: {100 - ruleTotal}%
                  </span>
                </div>
              </div>
              <button
                onClick={() =>
                  dispatch({
                    type: 'DELETE_CONTRIBUTION_SPLIT_RULE',
                    payload: rule.id,
                  })
                }
                className="text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}

      {/* Add New Split Rule */}
      {splittableStrategies.length > 0 ? (
        <div className="space-y-4 rounded-xl border border-dashed border-slate-300 p-4">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> New Split Rule
          </h4>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 items-end">
            <Input
              label="From"
              type="month"
              value={form.startMonth}
              onChange={(e) => setForm({ ...form, startMonth: e.target.value })}
            />
            <Input
              label="To"
              type="month"
              value={form.endMonth}
              onChange={(e) => setForm({ ...form, endMonth: e.target.value })}
            />
            <Input
              label="Label"
              placeholder="e.g. Balanced phase"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
            />
          </div>

          {/* Split Entries */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600 uppercase tracking-wider">
              Allocation
            </div>

            {form.splits.map((entry) => (
              <div
                key={entry.strategyId}
                className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"
              >
                <div
                  className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: getStrategyColor(entry.strategyId) }}
                />
                <span className="font-medium text-slate-700 flex-1">
                  {getStrategyName(entry.strategyId)}
                </span>
                <span className="font-mono text-indigo-600 font-semibold">
                  {entry.percent}%
                </span>
                <button
                  onClick={() => removeSplitEntry(entry.strategyId)}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {/* Visual Split Bar */}
            {form.splits.length > 0 && (
              <div className="flex h-3 rounded-full overflow-hidden bg-slate-200">
                {form.splits.map((entry) => (
                  <div
                    key={entry.strategyId}
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${entry.percent}%`,
                      backgroundColor: getStrategyColor(entry.strategyId),
                    }}
                    title={`${getStrategyName(entry.strategyId)}: ${entry.percent}%`}
                  />
                ))}
                <div
                  className="h-full bg-slate-300"
                  style={{ width: `${cashPercent}%` }}
                  title={`Cash pool: ${cashPercent}%`}
                />
              </div>
            )}

            {/* Add Entry Row */}
            <div className="grid grid-cols-3 gap-2 items-end">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Strategy
                </label>
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  value={editingSplit.strategyId}
                  onChange={(e) =>
                    setEditingSplit({ ...editingSplit, strategyId: e.target.value })
                  }
                >
                  <option value="">Select...</option>
                  {splittableStrategies
                    .filter((s) => !form.splits.find((sp) => sp.strategyId === s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
              <Input
                label="Percentage"
                type="number"
                suffix="%"
                placeholder="20"
                value={editingSplit.percent}
                onChange={(e) =>
                  setEditingSplit({ ...editingSplit, percent: e.target.value })
                }
              />
              <Button onClick={addSplitEntry} variant="secondary" size="md">
                <Percent className="h-3.5 w-3.5" /> Add
              </Button>
            </div>

            {cashPercent < 100 && (
              <p className="text-xs text-slate-500">
                <span className="font-medium text-slate-700">{cashPercent}%</span>{' '}
                remains in cash pool for manual stock deployment
              </p>
            )}
          </div>

          <Button
            onClick={addRule}
            disabled={form.splits.length === 0}
            className="w-full"
          >
            <Plus className="h-4 w-4" /> Create Split Rule
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Add a fixed-return strategy first (in the Other Strategies panel), then you
          can set up auto-splits here.
        </div>
      )}
    </Card>
  );
}
