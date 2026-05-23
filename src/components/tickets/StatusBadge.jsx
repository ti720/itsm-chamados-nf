import React from 'react';
import { Badge } from '@/components/ui/badge';
import { statusLabels, statusColors, priorityLabels, priorityColors } from '@/lib/ticketUtils';
import { cn } from '@/lib/utils';

export function StatusBadge({ status }) {
  return (
    <Badge variant="outline" className={cn("text-xs font-medium border", statusColors[status])}>
      {statusLabels[status] || status}
    </Badge>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <Badge variant="outline" className={cn("text-xs font-medium border", priorityColors[priority])}>
      {priorityLabels[priority] || priority}
    </Badge>
  );
}