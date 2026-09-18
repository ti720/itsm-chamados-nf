import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function StatCard({ title, value, icon: Icon, color, subtitle, to }) {
  const inner = (
    <Card className={cn(
      "p-5 relative overflow-hidden transition-all duration-200",
      to && "cursor-pointer hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/40"
    )}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", color || "bg-primary/10")}>
            <Icon className={cn("w-5 h-5", color ? "text-white" : "text-primary")} />
          </div>
        )}
      </div>
    </Card>
  );

  if (to) {
    return <Link to={to}>{inner}</Link>;
  }
  return inner;
}