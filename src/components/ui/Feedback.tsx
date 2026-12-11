import React from 'react';
import { Inbox } from 'lucide-react';

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full animate-pulse rounded-lg bg-mutedSurface"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-borderWarm bg-surface px-6 py-12 text-center">
      <div className="rounded-full bg-mutedSurface p-3 text-inkMuted">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-inkMuted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
