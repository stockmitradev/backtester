'use client';

import { useSimulation } from '@/lib/store';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Calendar, Sparkles, RotateCcw } from 'lucide-react';

export function SimulationSetup() {
  const { state, dispatch } = useSimulation();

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
      </div>
    </Card>
  );
}
