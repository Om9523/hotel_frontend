import React from 'react';
import {
  CheckCircle2,
  BedDouble,
  Brush,
  ClipboardCheck,
  Wrench,
} from 'lucide-react';
import { RoomStatus } from '@/lib/types';

const STATUS_MAP: Record<
  RoomStatus,
  { label: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  available: {
    label: 'Available',
    classes:
      'bg-[var(--st-avail-bg)] text-[var(--st-avail-text)] border-[var(--st-avail-border)]',
    Icon: CheckCircle2,
  },
  occupied: {
    label: 'Occupied',
    classes:
      'bg-[var(--st-occ-bg)] text-[var(--st-occ-text)] border-[var(--st-occ-border)]',
    Icon: BedDouble,
  },
  cleaning: {
    label: 'Cleaning',
    classes:
      'bg-[var(--st-clean-bg)] text-[var(--st-clean-text)] border-[var(--st-clean-border)]',
    Icon: Brush,
  },
  ready: {
    label: 'Ready',
    classes:
      'bg-[var(--st-ready-bg)] text-[var(--st-ready-text)] border-[var(--st-ready-border)]',
    Icon: ClipboardCheck,
  },
  out_of_order: {
    label: 'Out of order',
    classes:
      'bg-[var(--st-ooo-bg)] text-[var(--st-ooo-text)] border-[var(--st-ooo-border)]',
    Icon: Wrench,
  },
};

export function RoomStatusBadge({
  status,
  size = 'sm',
}: {
  status: RoomStatus;
  size?: 'xs' | 'sm';
}) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.available;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition-colors duration-300 ${
        cfg.classes
      } ${
        size === 'xs'
          ? 'px-2.5 py-0.5 text-[12.5px]'
          : 'px-3 py-1 text-[13px]'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
