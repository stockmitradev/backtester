'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatMonth } from '@/lib/utils';
import { resolveContributions } from '@/lib/engine';
import {
  Wallet,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Gift,
  Edit3,
} from 'lucide-react';

export function ContributionPlanner() {
  const { state, dispatch } = useSimulation();
  const [showResolved, setShowResolved] = useState(false);

  // Form state for new rule
  const [newRule, setNewRule] = useState({
    startMonth: state.settings.startDate.substring(0, 7),
    endMonth: state.settings.endDate.substring(0, 7),
    monthlyAmount: '',
    label: '',
  });

  // Form state for new lump sum
  const [newLumpSum, setNewLumpSum] = useState({
    month: '',
    amount: '',
    label: '',
  });

  const addRule = () => {
    if (!newRule.monthlyAmount || !newRule.startMonth || !newRule.endMonth) return;
    dispatch({
      type: 'ADD_CONTRIBUTION_RULE',
      payload: {
        startMonth: newRule.startMonth,
        endMonth: newRule.endMonth,
        monthlyAmount: Number(newRule.monthlyAmount),
        label: newRule.label || undefined,
      },
    });
    setNewRule((prev) => ({ ...prev, monthlyAmount: '', label: '' }));
  };

  const addLumpSum = () => {
    if (!newLumpSum.amount || !newLumpSum.month) return;
    dispatch({
      type: 'ADD_LUMP_SUM',
      payload: {
        month: newLumpSum.month,
        amount: Number(newLumpSum.amount),
        label: newLumpSum.label || undefined,
      },
    });
    setNewLumpSum({ month: '', amount: '', label: '' });
  };

  const resolved = resolveContributions(state);
  const totalContributions = resolved.reduce((s, c) => s + c.totalContribution, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-indigo-600" />
          Monthly Contribution Planner
        </CardTitle>
        <Badge variant="info">{formatCurrency(totalContributions)} total</Badge>
      </CardHeader>

      <p className="text-sm text-slate-500 mb-4">
        Define contribution ranges instead of entering each month individually.
        Rules stack — the last matching rule for a month wins. Add lump sums for bonuses.
      </p>

      {/* Contribution Rules */}
      <div className="space-y-3 mb-6">
        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <Edit3 className="h-4 w-4" /> Contribution Rules
        </h4>

        {state.contributionRules.map((rule) => (
          <div
            key={rule.id}
            className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"
          >
            <div className="flex-1">
              <div className="font-medium text-slate-800">
                {formatCurrency(rule.monthlyAmount)}/month
              </div>
              <div className="text-xs text-slate-500">
                {formatMonth(rule.startMonth)} — {formatMonth(rule.endMonth)}
                {rule.label && <span className="ml-2 text-indigo-500">({rule.label})</span>}
              </div>
            </div>
            <button
              onClick={() => dispatch({ type: 'DELETE_CONTRIBUTION_RULE', payload: rule.id })}
              className="text-slate-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        {/* Add new rule */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 items-end">
          <Input
            label="From"
            type="month"
            value={newRule.startMonth}
            onChange={(e) => setNewRule({ ...newRule, startMonth: e.target.value })}
          />
          <Input
            label="To"
            type="month"
            value={newRule.endMonth}
            onChange={(e) => setNewRule({ ...newRule, endMonth: e.target.value })}
          />
          <Input
            label="Amount/month"
            type="number"
            prefix="₹"
            placeholder="25000"
            value={newRule.monthlyAmount}
            onChange={(e) => setNewRule({ ...newRule, monthlyAmount: e.target.value })}
          />
          <Input
            label="Label"
            type="text"
            placeholder="Post hike"
            value={newRule.label}
            onChange={(e) => setNewRule({ ...newRule, label: e.target.value })}
          />
          <Button onClick={addRule} size="md">
            <Plus className="h-4 w-4" /> Add Rule
          </Button>
        </div>
      </div>

      {/* Lump Sums */}
      <div className="space-y-3 mb-6">
        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <Gift className="h-4 w-4" /> Lump Sum Additions
        </h4>

        {state.lumpSums.map((ls) => (
          <div
            key={ls.id}
            className="flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm"
          >
            <div className="flex-1">
              <div className="font-medium text-amber-800">{formatCurrency(ls.amount)}</div>
              <div className="text-xs text-amber-600">
                {formatMonth(ls.month)}
                {ls.label && <span className="ml-2">— {ls.label}</span>}
              </div>
            </div>
            <button
              onClick={() => dispatch({ type: 'DELETE_LUMP_SUM', payload: ls.id })}
              className="text-amber-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 items-end">
          <Input
            label="Month"
            type="month"
            value={newLumpSum.month}
            onChange={(e) => setNewLumpSum({ ...newLumpSum, month: e.target.value })}
          />
          <Input
            label="Amount"
            type="number"
            prefix="₹"
            placeholder="200000"
            value={newLumpSum.amount}
            onChange={(e) => setNewLumpSum({ ...newLumpSum, amount: e.target.value })}
          />
          <Input
            label="Label"
            type="text"
            placeholder="Annual bonus"
            value={newLumpSum.label}
            onChange={(e) => setNewLumpSum({ ...newLumpSum, label: e.target.value })}
          />
          <Button onClick={addLumpSum} size="md" variant="secondary">
            <Plus className="h-4 w-4" /> Add Lump Sum
          </Button>
        </div>
      </div>

      {/* Resolved Contributions Toggle */}
      <button
        onClick={() => setShowResolved(!showResolved)}
        className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 transition-colors"
      >
        {showResolved ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {showResolved ? 'Hide' : 'Show'} resolved month-by-month breakdown ({resolved.length} months)
      </button>

      {showResolved && (
        <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 text-slate-600 font-medium">Month</th>
                <th className="text-right px-3 py-2 text-slate-600 font-medium">Rule</th>
                <th className="text-right px-3 py-2 text-slate-600 font-medium">Override</th>
                <th className="text-right px-3 py-2 text-slate-600 font-medium">Lump Sum</th>
                <th className="text-right px-3 py-2 text-slate-600 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {resolved.map((c) => (
                <tr key={c.month} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-1.5 text-slate-700">{formatMonth(c.month)}</td>
                  <td className="px-3 py-1.5 text-right text-slate-500">
                    {formatCurrency(c.ruleAmount)}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {c.overrideAmount !== null ? (
                      <span className="text-amber-600">{formatCurrency(c.overrideAmount)}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {c.lumpSums > 0 ? (
                      <span className="text-emerald-600">+{formatCurrency(c.lumpSums)}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right font-medium text-slate-900">
                    {formatCurrency(c.totalContribution)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
