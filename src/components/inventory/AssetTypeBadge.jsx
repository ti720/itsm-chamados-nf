import { ASSET_TYPE_LABELS, ASSET_TYPE_ICONS } from '@/lib/inventoryUtils';

export default function AssetTypeBadge({ type }) {
  return (
    <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground border flex items-center gap-1 w-fit">
      <span>{ASSET_TYPE_ICONS[type] || '📦'}</span>
      {ASSET_TYPE_LABELS[type] || type}
    </span>
  );
}