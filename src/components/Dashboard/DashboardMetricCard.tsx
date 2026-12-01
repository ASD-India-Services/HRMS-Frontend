import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Iconify, type IconName } from '@/components/Iconify';
import { cx } from '@/components/ui/cx';

export interface DashboardMetricCardProps {
  title: string;
  value: number | string | null;
  icon?: IconName;
  caption?: ReactNode;
  href?: string;
  isLoading?: boolean;
  className?: string;
}

export function DashboardMetricCard({
  title,
  value,
  icon,
  caption,
  href,
  isLoading = false,
  className,
}: DashboardMetricCardProps) {
  const content = (
    <>
      <div className="flex min-h-[5.5rem] items-start justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-normal leading-tight text-ink-secondary">{title}</p>
          {isLoading ? (
            <div className="mt-3 h-9 w-16 animate-pulse rounded bg-surface-neutral" />
          ) : (
            <p className="mt-3 truncate text-3xl font-bold leading-none tracking-tight text-ink-primary">{value ?? '—'}</p>
          )}
        </div>
        {icon && (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-divider bg-surface-paper text-ink-primary">
            <Iconify icon={icon} width={24} />
          </span>
        )}
      </div>
      <div className="flex min-h-12 items-center gap-2.5 border-t border-divider bg-surface-paper px-3 py-2 text-xs font-semibold text-ink-secondary">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-divider text-ink-primary">
            <Iconify icon="chart" width={18} />
          </span>
          <span className="min-w-0 truncate">{caption ?? (href ? 'View details' : 'No trend data')}</span>
        </div>
    </>
  );
  const classes = cx(
    'block h-full overflow-hidden rounded-2xl border border-divider bg-surface-paper shadow-z1 transition-shadow hover:shadow-z4',
    href && 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-main focus-visible:ring-offset-2',
    isLoading && 'pointer-events-none',
    className,
  );

  return href ? (
    <Link to={href} className={classes} aria-label={`${title}: ${value ?? 'N/A'}`}>
      {content}
    </Link>
  ) : (
    <div className={classes} aria-busy={isLoading}>
      {content}
    </div>
  );
}
