import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';

// Data e hora do evento do checklist: saída (etapa 1) ou retorno (etapa 2).
export default function ChecklistDateTimeFields({ type, date, time, onDateChange, onTimeChange }) {
  const label = type === 'retorno' ? 'Retorno' : 'Saída';
  return (
    <Card className="shadow-none">
      <CardContent className="p-4 grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="checklist_event_date" className="text-xs">{label} · data *</Label>
          <Input
            id="checklist_event_date"
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="checklist_event_time" className="text-xs">{label} · hora *</Label>
          <Input
            id="checklist_event_time"
            type="time"
            value={time}
            onChange={(event) => onTimeChange(event.target.value)}
          />
        </div>
      </CardContent>
    </Card>
  );
}