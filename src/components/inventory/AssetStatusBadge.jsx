import { ASSET_STATUS_CONFIG } from '@/lib/inventoryUtils';

export default function AssetStatusBadge({ status }) {
  const cfg = ASSET_STATUS_CONFIG[status] || { label: status, color: 'bg-muted text-muted-foreground' };
  return (
    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}