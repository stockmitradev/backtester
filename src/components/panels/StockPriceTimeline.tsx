'use client';

import { useState } from 'react';
import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDate, formatNumber } from '@/lib/utils';
import { Plus, Trash2, Eye } from 'lucide-react';

export function StockPriceTimeline() {
  const { state, dispatch } = useSimulation();
  const [form, setForm] = useState({ date: '', price: '' });

  const sortedPrices = [...state.stockPriceTimeline].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const addPrice = () => {
    if (!form.date || !form.price) return;
    dispatch({
      type: 'ADD_STOCK_PRICE',
      payload: {
        date: form.date,
        price: Number(form.price),
        isInvestmentDate: false,
      },
    });
    setForm({ date: '', price: '' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Eye className="h-5 w-5 text-indigo-600" />
          Valuation Checkpoints
        </CardTitle>
        <Badge>{sortedPrices.length} price points</Badge>
      </CardHeader>

      <p className="text-sm text-slate-500 mb-4">
        Add stock prices on any date to track mark-to-market wealth. Investment dates are auto-added.
      </p>

      {/* Add New */}
      <div className="grid grid-cols-3 gap-3 items-end mb-4">
        <Input
          label="Date"
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
        />
        <Input
          label="Stock Price"
          type="number"
          prefix="₹"
          placeholder="350"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
        />
        <Button onClick={addPrice} variant="secondary">
          <Plus className="h-4 w-4" /> Add Checkpoint
        </Button>
      </div>

      {/* Timeline */}
      <div className="max-h-64 overflow-auto space-y-1">
        {sortedPrices.map((sp) => (
          <div
            key={sp.id}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 group"
          >
            <div
              className={`h-2.5 w-2.5 rounded-full ${
                sp.isInvestmentDate ? 'bg-indigo-500' : 'bg-slate-300'
              }`}
            />
            <span className="text-slate-600 w-28">{formatDate(sp.date)}</span>
            <span className="font-mono font-medium text-slate-800">
              ₹{formatNumber(sp.price, 2)}
            </span>
            {sp.isInvestmentDate && (
              <Badge variant="info" className="text-xs">
                Buy date
              </Badge>
            )}
            <div className="flex-1" />
            {!sp.isInvestmentDate && (
              <button
                onClick={() =>
                  dispatch({ type: 'DELETE_STOCK_PRICE', payload: sp.id })
                }
                className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
        {sortedPrices.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-6">
            No price checkpoints yet. Add stock prices to track wealth over time.
          </p>
        )}
      </div>
    </Card>
  );
}
