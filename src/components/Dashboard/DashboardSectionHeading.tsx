import type { ReactNode } from 'react';
import type { IconName } from '@/components/Iconify';

export function DashboardSectionHeading({
  action,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    action ? <div className="flex justify-end">{action}</div> : null
  );
}
