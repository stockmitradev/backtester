'use client';

import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Calendar, Sparkles, RotateCcw, ParkingCircle } from 'lucide-react';

export function SimulationSetup() {
  const { state, dispatch } = useSimulation();

  const fixedStrategies = state.strategies.filter(
    (s) => s.type === 'fixed_return' || s.type === 'custom'
  );

  return (
    <Card variant="highlight">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-indigo-600" />
          Simulation Setup
        </CardTitle>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch({ type: 'LOAD_SAMPLE_DATA' })}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Example
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dispatch({ type: 'RESET' })}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </CardHeader>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Start Date"
          type="date"
          value={state.settings.startDate}
          onChange={(e) =>
            dispatch({ type: 'SET_START_DATE', payload: e.target.value })
          }
        />
        <Input
          label="End Date"
          type="date"
          value={state.settings.endDate}
          onChange={(e) =>
            dispatch({ type: 'SET_END_DATE', payload: e.target.value })
          }
        />
        <Input
          label="Current Stock Price"
          type="number"
          prefix="₹"
          placeholder="e.g. 485"
          value={state.settings.currentStockPrice ?? ''}
          onChange={(e) =>
            dispatch({
              type: 'SET_CURRENT_PRICE',
              payload: e.target.value ? Number(e.target.value) : null,
            })
          }
          hint="Used for as-of-now valuation"
        />
        <Input
          label="Report Name"
          type="text"
          placeholder="wealthlab-report"
          value={state.settings.reportName}
          onChange={(e) =>
            dispatch({ type: 'SET_REPORT_NAME', payload: e.target.value })
          }
          hint="Used as default PDF filename"
        />
      </div>

      {/* Auto-Park Idle Cash Setting */}
      {fixedStrategies.length > 0 && (
        <div className="mt-4 rounded-xl bg-white/60 border border-indigo-100 p-4">
          <div className="flex items-start gap-3">
            <ParkingCircle className="h-5 w-5 text-indigo-500 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <Select
                label="Auto-park idle cash into"
                value={state.settings.cashParkingStrategyId ?? ''}
                onChange={(e) =>
                  dispatch({
                    type: 'SET_CASH_PARKING_STRATEGY',
                    payload: e.target.value || null,
                  })
                }
                options={[
                  { value: '', label: 'None — keep as cash' },
                  ...fixedStrategies.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${'annualReturnPercent' in s ? `${s.annualReturnPercent}% p.a.` : ''})`,
                  })),
                ]}
              />
              <p className="text-xs text-slate-500 mt-1">
                When enabled, any idle cash remaining after deployments each month is
                automatically parked into this strategy to earn returns.
                When a stock opportunity comes, you can fund the buy directly from the strategy.
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
