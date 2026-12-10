/**
 * Dashboard Charts Grid
 *
 * Renders 6 ChartWidgets in a responsive grid layout.
 * Each chart fetches its own data via TanStack Query and manages its own
 * error boundary. Date range is passed from the parent to filter all charts.
 *
 * Requirements: 1.2, 1.5, 1.6
 */

import { ChartWidget } from '@/components/ChartWidget';
import { DashboardSectionHeading } from '@/components/Dashboard/DashboardSectionHeading';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';

const CHARTS_ENDPOINT = '/api/v1/reports/dashboard-charts/';

interface ChartsGridProps {
  dateRange: { from: string; to: string };
}

export function ChartsGrid({ dateRange }: ChartsGridProps) {
  const { hasPermission, canAccessFeature } = useHrmsPermissionsContext();

  const showHeadcount =
    hasPermission('employees.view') && canAccessFeature('can_view_employees_chart');
  const showGender =
    hasPermission('employees.view') && canAccessFeature('can_view_gender_chart');
  const showDepartment =
    hasPermission('employees.view') && canAccessFeature('can_view_department_chart');
  const showAttendance =
    hasPermission('attendance.view') && canAccessFeature('can_view_attendance_chart');
  const showLeave =
    hasPermission('leaves.view') && canAccessFeature('can_view_leave_chart');
  const showPayroll = hasPermission('payroll.view');
  const showRecruitment = hasPermission('recruitment.view');

  if (
    !showHeadcount &&
    !showGender &&
    !showDepartment &&
    !showAttendance &&
    !showLeave &&
    !showPayroll &&
    !showRecruitment
  ) {
    return null;
  }

  return (
    <section className="space-y-4">
      <DashboardSectionHeading title="People & operations analytics" description="Trends and distributions from your current HRMS data." icon="chart" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {showHeadcount && (
          <ChartWidget
            title="Headcount Trend"
            queryKey={['chart', 'headcount-trend']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'headcount-trend' }}
            type="line"
            dateRange={dateRange}
          />
        )}

        {showGender && (
          <ChartWidget
            title="Gender Distribution"
            queryKey={['chart', 'gender-distribution']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'gender-distribution' }}
            type="donut"
            dateRange={dateRange}
          />
        )}

        {showDepartment && (
          <ChartWidget
            title="Department Distribution"
            queryKey={['chart', 'department-distribution']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'department-distribution' }}
            type="pie"
            dateRange={dateRange}
          />
        )}

        {showAttendance && (
          <ChartWidget
            title="Attendance Overview"
            queryKey={['chart', 'attendance-overview']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'attendance-overview' }}
            type="bar"
            dateRange={dateRange}
          />
        )}

        {showLeave && (
          <ChartWidget
            title="Leave Statistics"
            queryKey={['chart', 'leave-statistics']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'leave-statistics' }}
            type="donut"
            dateRange={dateRange}
          />
        )}

        {showPayroll && (
          <ChartWidget
            title="Payroll Summary"
            queryKey={['chart', 'payroll-summary']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'payroll-summary' }}
            type="bar"
            dateRange={dateRange}
          />
        )}

        {showRecruitment && (
          <ChartWidget
            title="Recruitment Pipeline"
            queryKey={['chart', 'recruitment-pipeline']}
            endpoint={CHARTS_ENDPOINT}
            extraParams={{ chart: 'recruitment-pipeline' }}
            type="funnel"
            dateRange={dateRange}
          />
        )}
      </div>
    </section>
  );
}
