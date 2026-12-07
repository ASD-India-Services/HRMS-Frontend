import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';
import { Can } from '@/components/Can';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Iconify } from '@/components/Iconify';
import { formatDate } from '@/utils/formatters';

interface CelebrationEmployee {
  id: string;
  first_name: string;
  last_name: string;
  employee_id: string;
  department_name: string | null;
  designation_name: string | null;
  date_of_birth?: string;
  date_of_joining?: string;
  years_of_service?: number;
}

export function CelebrationsWidget() {
  const { hasPermission, canAccessFeature } = useHrmsPermissionsContext();
  const hasEmployeesView = hasPermission('employees.view');
  const canViewBirthdays = hasEmployeesView && canAccessFeature('can_view_birthdays');
  const canViewAnniversaries = hasEmployeesView && canAccessFeature('can_view_anniversaries');

  const currentMonth = new Date().getMonth() + 1;

  const { data: birthdays = [], isLoading: birthdaysLoading } = useQuery<CelebrationEmployee[]>({
    queryKey: ['dashboard', 'birthdays', currentMonth],
    queryFn: async () => {
      const res = await api.get<{ results?: CelebrationEmployee[] }>(
        '/api/v1/reports/employee-birthdays/',
        { params: { month: currentMonth } },
      );
      return res.data?.results ?? [];
    },
    enabled: canViewBirthdays,
    staleTime: 5 * 60 * 1000,
  });

  const { data: anniversaries = [], isLoading: anniversariesLoading } = useQuery<CelebrationEmployee[]>({
    queryKey: ['dashboard', 'anniversaries', currentMonth],
    queryFn: async () => {
      const res = await api.get<{ results?: CelebrationEmployee[] }>(
        '/api/v1/reports/employee-anniversaries/',
        { params: { month: currentMonth } },
      );
      return res.data?.results ?? [];
    },
    enabled: canViewAnniversaries,
    staleTime: 5 * 60 * 1000,
  });

  if (!canViewBirthdays && !canViewAnniversaries) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {canViewBirthdays && (
        <Can permissions={['employees.view']}>
          <Card>
            <CardHeader
              title="Birthdays This Month"
              action={<Iconify icon="holidayLists" width={20} className="text-primary-main" />}
            />
            <CardContent>
              {birthdaysLoading ? (
                <div className="space-y-2">
                  <div className="h-8 animate-pulse rounded bg-surface-neutral" />
                  <div className="h-8 animate-pulse rounded bg-surface-neutral" />
                </div>
              ) : birthdays.length === 0 ? (
                <p className="text-sm text-ink-secondary">No birthdays this month.</p>
              ) : (
                <div className="space-y-2.5">
                  {birthdays.slice(0, 6).map((emp) => (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between rounded-lg bg-surface-neutral px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink-primary">
                          {emp.first_name} {emp.last_name}
                        </p>
                        <p className="text-ink-secondary">
                          {emp.department_name || emp.designation_name || emp.employee_id}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary-lighter px-2.5 py-0.5 font-medium text-primary-dark">
                        {emp.date_of_birth ? formatDate(emp.date_of_birth) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </Can>
      )}

      {canViewAnniversaries && (
        <Can permissions={['employees.view']}>
          <Card>
            <CardHeader
              title="Work Anniversaries This Month"
              action={<Iconify icon="promotions" width={20} className="text-primary-main" />}
            />
            <CardContent>
              {anniversariesLoading ? (
                <div className="space-y-2">
                  <div className="h-8 animate-pulse rounded bg-surface-neutral" />
                  <div className="h-8 animate-pulse rounded bg-surface-neutral" />
                </div>
              ) : anniversaries.length === 0 ? (
                <p className="text-sm text-ink-secondary">No work anniversaries this month.</p>
              ) : (
                <div className="space-y-2.5">
                  {anniversaries.slice(0, 6).map((emp) => (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between rounded-lg bg-surface-neutral px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink-primary">
                          {emp.first_name} {emp.last_name}
                        </p>
                        <p className="text-ink-secondary">
                          {emp.department_name || emp.designation_name || emp.employee_id}
                        </p>
                      </div>
                      <span className="rounded-full bg-success-lighter px-2.5 py-0.5 font-medium text-success-dark">
                        {emp.years_of_service ?? 1} yr{(emp.years_of_service ?? 1) === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </Can>
      )}
    </div>
  );
}

