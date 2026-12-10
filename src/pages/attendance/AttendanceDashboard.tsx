import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '@/lib/api';
import { ATTENDANCE, DEPARTMENTS, LEAVES, OVERTIME } from '@/lib/endpoints';
import { useEmployees } from '@/hooks/useEmployees';
import { useHourAccounts } from '@/hooks/useHourAccounts';
import type { Employee } from '@/types/employee';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { DashboardMetricCard as StatCard } from '@/components/Dashboard/DashboardMetricCard';
import { DashboardSectionHeading } from '@/components/Dashboard/DashboardSectionHeading';
import { ChartCard, ChartTooltip, AXIS_PROPS, getChartTheme } from '@/components/ui/Chart';
import { Iconify } from '@/components/Iconify';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface AttendanceRecord {
  id: string;
  employee: string;
  employee_name?: string;
  attendance_date?: string;
  date?: string;
  check_in?: string | null;
  check_out?: string | null;
  status?: string;
  is_late?: boolean;
  is_early_out?: boolean;
  early_out_reason?: string;
  working_hours?: string | number | null;
  overtime?: string | number | null;
}

interface LeaveRecord {
  id: string;
  employee: string | { id: string };
  from_date: string;
  to_date: string;
  status: string;
}

interface OvertimeSlipRecord {
  id: string;
  employee: string;
  date: string;
  hours: string | number;
  status: string;
}

function getPeriodRange(period: 'Day' | 'Week' | 'Month', dateStr: string): { from: string; to: string } {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  if (isNaN(base.getTime())) {
    const today = new Date().toISOString().split('T')[0];
    return { from: today, to: today };
  }
  const toISO = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  if (period === 'Day') {
    const iso = toISO(base);
    return { from: iso, to: iso };
  }
  if (period === 'Week') {
    const dayOfWeek = base.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(base);
    start.setDate(base.getDate() + diffToMon);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { from: toISO(start), to: toISO(end) };
  }
  const start = new Date(base.getFullYear(), base.getMonth(), 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  return { from: toISO(start), to: toISO(end) };
}

function parseHoursToNumber(val: string | number | null | undefined): number {
  if (val == null) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'string' && val.includes(':')) {
    const [h, m] = val.split(':');
    return (parseInt(h, 10) || 0) + (parseInt(m, 10) || 0) / 60;
  }
  const parsed = parseFloat(val);
  return isNaN(parsed) ? 0 : parsed;
}

/** Shared ChartTooltip with an "hrs" unit on every value and an optional label prefix. */
function hoursTooltip(labelPrefix = '') {
  return (props: { active?: boolean; label?: string | number; payload?: ReadonlyArray<{ name?: string | number; value?: string | number | ReadonlyArray<string | number>; color?: string; payload?: { fill?: string } }> }) => (
    <ChartTooltip
      active={props.active}
      label={props.label !== undefined ? `${labelPrefix}${props.label}` : undefined}
      payload={props.payload?.map((e) => ({ ...e, value: `${typeof e.value === 'number' ? e.value : 0} hrs` }))}
    />
  );
}

export default function AttendanceDashboard() {
  const currentDate = new Date();
  const todayISO = currentDate.toISOString().split('T')[0];
  const currentMonthName = MONTH_NAMES[currentDate.getMonth()];
  const currentYear = currentDate.getFullYear();

  // Widget 1 (Attendance Analytic) Controls
  const [analyticPeriod, setAnalyticPeriod] = useState<'Day' | 'Week' | 'Month'>('Day');
  const [analyticDate, setAnalyticDate] = useState<string>(todayISO);

  // Widget 2 (Department Overtime Chart) Controls
  const [overtimePeriod, setOvertimePeriod] = useState<'Day' | 'Week' | 'Month'>('Day');
  const [overtimeDate, setOvertimeDate] = useState<string>(todayISO);

  // Widget 3 (Hours Chart) Month Filter
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthName);
  const [selectedYear, _setSelectedYear] = useState<number>(currentYear);

  // 1. Fetch active employees
  const { data: employeesResponse, isLoading: employeesLoading } = useEmployees({ page_size: 200, status: 'active' });
  const employees: Employee[] = useMemo(() => employeesResponse?.results || [], [employeesResponse]);

  // 2. Fetch departments
  const { data: departmentsData } = useQuery<{ results?: { id: string; name: string }[] } | { id: string; name: string }[]>({
    queryKey: ['departments-list'],
    queryFn: async () => {
      try {
        const res = await api.get(DEPARTMENTS.LIST);
        return res.data;
      } catch {
        return [];
      }
    },
  });

  const departmentsList = useMemo(() => {
    if (Array.isArray(departmentsData)) return departmentsData;
    return departmentsData?.results || [];
  }, [departmentsData]);

  // 3. Fetch selected day's attendance logs for top snapshot KPIs
  const { data: attendanceResponse, isLoading: attendanceLoading } = useQuery<
    { results?: AttendanceRecord[]; count?: number } | AttendanceRecord[]
  >({
    queryKey: ['attendance', 'dashboard', 'day', analyticDate],
    queryFn: async () => {
      try {
        const res = await api.get(ATTENDANCE.LIST, { params: { date: analyticDate, page_size: 200 } });
        return res.data;
      } catch {
        return [];
      }
    },
  });

  const attendanceRecords: AttendanceRecord[] = useMemo(() => {
    if (Array.isArray(attendanceResponse)) return attendanceResponse;
    return attendanceResponse?.results || [];
  }, [attendanceResponse]);

  // 3b. Fetch period attendance logs for Attendance Analytic chart (Day / Week / Month)
  const analyticRange = useMemo(() => getPeriodRange(analyticPeriod, analyticDate), [analyticPeriod, analyticDate]);
  const { data: periodAttendanceResponse } = useQuery<
    { results?: AttendanceRecord[]; count?: number } | AttendanceRecord[]
  >({
    queryKey: ['attendance', 'dashboard', 'period', analyticRange.from, analyticRange.to],
    queryFn: async () => {
      try {
        const res = await api.get(ATTENDANCE.LIST, {
          params: { from_date: analyticRange.from, to_date: analyticRange.to, page_size: 500 },
        });
        return res.data;
      } catch {
        return [];
      }
    },
    enabled: analyticPeriod !== 'Day',
  });

  const analyticAttendanceRecords: AttendanceRecord[] = useMemo(() => {
    if (analyticPeriod === 'Day') return attendanceRecords;
    if (Array.isArray(periodAttendanceResponse)) return periodAttendanceResponse;
    return periodAttendanceResponse?.results || [];
  }, [analyticPeriod, attendanceRecords, periodAttendanceResponse]);

  // 4. Fetch approved leaves covering analyticDate
  const { data: leavesResponse } = useQuery<{ results?: LeaveRecord[] } | LeaveRecord[]>({
    queryKey: ['leaves', 'dashboard', 'active-today', analyticDate],
    queryFn: async () => {
      try {
        const res = await api.get(LEAVES.APPLICATIONS, { params: { status: 'approved', page_size: 200 } });
        return res.data;
      } catch {
        return [];
      }
    },
  });

  const approvedLeaves: LeaveRecord[] = useMemo(() => {
    if (Array.isArray(leavesResponse)) return leavesResponse;
    return leavesResponse?.results || [];
  }, [leavesResponse]);

  // 4b. Fetch approved overtime slips for Department Overtime Chart
  const overtimeRange = useMemo(() => getPeriodRange(overtimePeriod, overtimeDate), [overtimePeriod, overtimeDate]);
  const { data: overtimeSlipsResponse } = useQuery<{ results?: OvertimeSlipRecord[] } | OvertimeSlipRecord[]>({
    queryKey: ['overtime', 'dashboard', overtimeRange.from, overtimeRange.to],
    queryFn: async () => {
      try {
        const res = await api.get(OVERTIME.SLIPS, {
          params: {
            status: 'approved',
            date_from: overtimeRange.from,
            date_to: overtimeRange.to,
            page_size: 200,
          },
        });
        return res.data;
      } catch {
        return [];
      }
    },
  });

  const overtimeSlips: OvertimeSlipRecord[] = useMemo(() => {
    if (Array.isArray(overtimeSlipsResponse)) return overtimeSlipsResponse;
    return overtimeSlipsResponse?.results || [];
  }, [overtimeSlipsResponse]);

  // 5. Fetch hour accounts & month attendance for Hours Chart
  const { data: hourAccounts = [] } = useHourAccounts({
    month: selectedMonth,
    year: selectedYear,
  });

  const selectedMonthNum = MONTH_NAMES.indexOf(selectedMonth) + 1;
  const selectedMonthParam = `${selectedYear}-${String(Math.max(1, selectedMonthNum)).padStart(2, '0')}`;
  const { data: monthAttendanceResponse } = useQuery<
    { results?: AttendanceRecord[] } | AttendanceRecord[]
  >({
    queryKey: ['attendance', 'dashboard', 'month-hours', selectedMonthParam],
    queryFn: async () => {
      try {
        const res = await api.get(ATTENDANCE.LIST, { params: { month: selectedMonthParam, page_size: 500 } });
        return res.data;
      } catch {
        return [];
      }
    },
    enabled: hourAccounts.length === 0,
  });

  const monthAttendanceRecords: AttendanceRecord[] = useMemo(() => {
    if (Array.isArray(monthAttendanceResponse)) return monthAttendanceResponse;
    return monthAttendanceResponse?.results || [];
  }, [monthAttendanceResponse]);

  // ─── Top Cards Metric Calculations ─────────────────────────────────────────
  const totalEmployeesCount = employeesResponse?.count ?? employees.length;

  // Present employees: those with attendance records marked present/half_day or with check_in
  const presentRecords = useMemo(() => {
    return attendanceRecords.filter(
      (r) => ['present', 'half_day'].includes((r.status || '').toLowerCase()) || Boolean(r.check_in),
    );
  }, [attendanceRecords]);

  // Late employees
  const lateRecords = useMemo(() => {
    return attendanceRecords.filter((r) => Boolean(r.is_late));
  }, [attendanceRecords]);

  // On Time employees = Present and not late
  const onTimeCount = useMemo(
    () => presentRecords.filter((r) => !r.is_late).length,
    [presentRecords],
  );
  const lateCount = lateRecords.length;

  // On Leave employees: active approved leave covering analyticDate
  const onLeaveCount = useMemo(() => {
    const onLeaveSet = new Set<string>();
    approvedLeaves.forEach((leave) => {
      if (leave.from_date <= analyticDate && leave.to_date >= analyticDate) {
        const empId = typeof leave.employee === 'object' ? leave.employee?.id : leave.employee;
        if (empId) onLeaveSet.add(String(empId));
      }
    });
    return onLeaveSet.size;
  }, [approvedLeaves, analyticDate]);

  // Today's Attendances percentage
  const attendancePercentage = totalEmployeesCount > 0
    ? ((presentRecords.length / totalEmployeesCount) * 100).toFixed(2)
    : null;

  // ─── Organization Departments ─────────────────────────────────────────────
  const activeDepartments = useMemo(() => {
    const deptSet = new Set<string>();
    departmentsList.forEach((d) => {
      if (d?.name?.trim()) deptSet.add(d.name.trim());
    });
    employees.forEach((emp) => {
      if (emp.department?.name?.trim()) deptSet.add(emp.department.name.trim());
    });
    return Array.from(deptSet);
  }, [departmentsList, employees]);

  // Map each employee to department
  const employeeDeptMap = useMemo(() => {
    const map = new Map<string, string>();
    employees.forEach((emp) => {
      const deptName = emp.department?.name?.trim() || 'Unassigned';
      map.set(emp.id, deptName);
    });
    return map;
  }, [employees]);

  const analyticChartData = useMemo(() => {
    const onTimeDeptCounts: Record<string, number> = {};
    const lateComeDeptCounts: Record<string, number> = {};
    const earlyOutDeptCounts: Record<string, number> = {};

    const depts = activeDepartments.length > 0 ? activeDepartments : ['General'];
    depts.forEach((dept) => {
      onTimeDeptCounts[dept] = 0;
      lateComeDeptCounts[dept] = 0;
      earlyOutDeptCounts[dept] = 0;
    });

    analyticAttendanceRecords.forEach((r) => {
      const dept = employeeDeptMap.get(r.employee) || depts[0];
      if (!(dept in onTimeDeptCounts)) {
        onTimeDeptCounts[dept] = 0;
        lateComeDeptCounts[dept] = 0;
        earlyOutDeptCounts[dept] = 0;
      }
      if (r.is_late) {
        lateComeDeptCounts[dept] += 1;
      } else if (r.check_in || ['present', 'half_day'].includes((r.status || '').toLowerCase())) {
        onTimeDeptCounts[dept] += 1;
      }

      if (r.is_early_out) {
        earlyOutDeptCounts[dept] += 1;
      }
    });

    return [
      { category: 'On Time', ...onTimeDeptCounts },
      { category: 'Late Come', ...lateComeDeptCounts },
      { category: 'Early Out', ...earlyOutDeptCounts },
    ];
  }, [activeDepartments, analyticAttendanceRecords, employeeDeptMap]);

  // ─── Widget 2: Department Overtime Chart Data ──────────────────────────────
  const overtimeChartData = useMemo(() => {
    const deptOvertimeMap: Record<string, number> = {};
    let totalOtFound = 0;

    activeDepartments.forEach((dept) => {
      deptOvertimeMap[dept] = 0;
    });

    // Primary source: approved OvertimeSlip records within overtimeRange
    overtimeSlips.forEach((slip) => {
      const otHours = parseHoursToNumber(slip.hours);
      if (otHours > 0) {
        const dept = employeeDeptMap.get(slip.employee) || activeDepartments[0] || 'General';
        deptOvertimeMap[dept] = (deptOvertimeMap[dept] || 0) + otHours;
        totalOtFound += otHours;
      }
    });

    // Secondary source for Monthly view: HourAccount overtime field
    if (totalOtFound === 0 && overtimePeriod === 'Month' && hourAccounts.length > 0) {
      hourAccounts.forEach((acc) => {
        const otHours = parseHoursToNumber(acc.overtime);
        if (otHours > 0) {
          const dept = acc.department_name || activeDepartments[0] || 'General';
          deptOvertimeMap[dept] = (deptOvertimeMap[dept] || 0) + otHours;
          totalOtFound += otHours;
        }
      });
    }

    const dataPoints = Object.entries(deptOvertimeMap).map(([dept, hours]) => ({
      department: dept,
      shortName: dept.length > 18 ? dept.slice(0, 16) + '...' : dept,
      overtimeHours: Math.round(hours * 10) / 10,
    }));

    return {
      hasValidatedOvertime: totalOtFound > 0,
      dataPoints,
    };
  }, [activeDepartments, overtimeSlips, overtimePeriod, employeeDeptMap, hourAccounts]);

  // ─── Widget 3: Hours Chart by Department ───────────────────────────────────
  const hoursChartData = useMemo(() => {
    const deptHoursMap: Record<string, { worked: number; pending: number }> = {};

    activeDepartments.forEach((name) => {
      deptHoursMap[name] = { worked: 0, pending: 0 };
    });

    if (hourAccounts.length > 0) {
      hourAccounts.forEach((acc) => {
        const dept = (acc.department_name && acc.department_name !== '—' ? acc.department_name : null) || 'Unassigned';
        if (!deptHoursMap[dept]) deptHoursMap[dept] = { worked: 0, pending: 0 };
        deptHoursMap[dept].worked += parseHoursToNumber(acc.worked_hours);
        deptHoursMap[dept].pending += parseHoursToNumber(acc.pending_hours);
      });
    } else if (monthAttendanceRecords.length > 0) {
      monthAttendanceRecords.forEach((rec) => {
        const hrs = parseHoursToNumber(rec.working_hours);
        if (hrs > 0) {
          const dept = employeeDeptMap.get(rec.employee) || 'Unassigned';
          if (!deptHoursMap[dept]) deptHoursMap[dept] = { worked: 0, pending: 0 };
          deptHoursMap[dept].worked += hrs;
        }
      });
    }

    return Object.entries(deptHoursMap)
      .filter(([, totals]) => totals.worked > 0 || totals.pending > 0)
      .map(([name, totals]) => ({
        name,
        workedHours: Math.round(totals.worked * 10) / 10,
        pendingHours: Math.round(totals.pending * 10) / 10,
      }));
  }, [activeDepartments, hourAccounts, monthAttendanceRecords, employeeDeptMap]);

  const isLoading = employeesLoading || attendanceLoading;
  const theme = getChartTheme();
  const deptColors = theme.colors;

  const periodOptions = (
    <>
      <option value="Day">Day</option>
      <option value="Week">Week</option>
      <option value="Month">Month</option>
    </>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Attendance Dashboard"
        subtitle="Workforce attendance tracking, punctuality metrics, and daily working hours overview."
        actions={
          <>
            <ButtonLink to="/attendance/hour-account" variant="outlined" color="inherit" startIcon={<Iconify icon="attendance" />}>
              Hour Account
            </ButtonLink>
            <ButtonLink to="/attendance/work-records" startIcon={<Iconify icon="attendanceRegister" />}>
              Work Records
            </ButtonLink>
          </>
        }
      />
      <div className="space-y-6">
        {/* Top metric cards */}
        <DashboardSectionHeading title="Attendance snapshot" description="Today’s attendance, punctuality, and leave totals." icon="attendance" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Today's Attendance" value={attendancePercentage === null ? '—' : `${attendancePercentage}%`} icon="attendance" isLoading={isLoading} caption={`${presentRecords.length} of ${totalEmployeesCount} active employees`} />
          <StatCard title="On Time" value={onTimeCount} icon="success" isLoading={isLoading} />
          <StatCard title="Late Come" value={lateCount} icon="overtime" isLoading={isLoading} />
          <StatCard title="On Leave" value={onLeaveCount} icon="leaves" isLoading={isLoading} />
        </div>

        <DashboardSectionHeading title="Workforce attendance analytics" description="Compare attendance patterns, overtime, and working hours." icon="chart" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Attendance Analytic */}
          <ChartCard
            title="Attendance Analytic"
            height={380}
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Select
                  selectSize="small"
                  aria-label="Attendance analytic period"
                  className="w-24"
                  value={analyticPeriod}
                  onChange={(e) => setAnalyticPeriod(e.target.value as 'Day' | 'Week' | 'Month')}
                >
                  {periodOptions}
                </Select>
                <Input
                  type="date"
                  inputSize="small"
                  aria-label="Attendance analytic date"
                  className="!w-36"
                  value={analyticDate}
                  onChange={(e) => setAnalyticDate(e.target.value)}
                />
              </div>
              <div className="min-h-0 flex-1">
            <div className="flex h-full flex-col">
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-secondary">
                {activeDepartments.map((deptName, idx) => (
                  <div key={deptName} className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: deptColors[idx % deptColors.length] }}
                    />
                    <span className="max-w-[150px] truncate" title={deptName}>
                      {deptName}
                    </span>
                  </div>
                ))}
              </div>
              <div className="min-h-0 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analyticChartData} barGap={2} barCategoryGap="25%">
                    <CartesianGrid {...theme.grid} />
                    <XAxis dataKey="category" tick={theme.tick} {...AXIS_PROPS} />
                    <YAxis allowDecimals={false} tick={theme.tick} {...AXIS_PROPS} />
                    <Tooltip content={<ChartTooltip />} cursor={theme.cursor} />
                    {activeDepartments.map((deptName, idx) => (
                      <Bar
                        key={deptName}
                        dataKey={deptName}
                        name={deptName}
                        fill={deptColors[idx % deptColors.length]}
                        radius={[4, 4, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
              </div>
            </div>
          </ChartCard>

          {/* Department Overtime Chart */}
          <ChartCard
            title="Department Overtime Chart"
            height={380}
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Select
                  selectSize="small"
                  aria-label="Overtime period"
                  className="w-24"
                  value={overtimePeriod}
                  onChange={(e) => setOvertimePeriod(e.target.value as 'Day' | 'Week' | 'Month')}
                >
                  {periodOptions}
                </Select>
                <Input
                  type="date"
                  inputSize="small"
                  aria-label="Overtime date"
                  className="!w-36"
                  value={overtimeDate}
                  onChange={(e) => setOvertimeDate(e.target.value)}
                />
              </div>
              <div className="min-h-0 flex-1">
            {overtimeChartData.hasValidatedOvertime ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overtimeChartData.dataPoints} margin={{ bottom: 40 }}>
                  <CartesianGrid {...theme.grid} />
                  <XAxis
                    dataKey="shortName"
                    interval={0}
                    angle={-45}
                    textAnchor="end"
                    tick={theme.tick}
                    height={40}
                    {...AXIS_PROPS}
                  />
                  <YAxis allowDecimals={false} tick={theme.tick} {...AXIS_PROPS} />
                  <Tooltip content={hoursTooltip()} cursor={theme.cursor} />
                  <Bar dataKey="overtimeHours" name="Overtime" fill="rgb(var(--warning-main))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-center text-sm text-ink-disabled">No validated overtimes were found</p>
              </div>
            )}
              </div>
            </div>
          </ChartCard>

          {/* Hours Chart */}
          <ChartCard
            title="Hours Chart"
            height={380}
            action={
              <Select
                selectSize="small"
                aria-label="Hours chart month"
                className="w-32"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {MONTH_NAMES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            }
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-center justify-end gap-4 text-xs text-ink-secondary">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-error-main" />
                  <span className="font-medium">Pending Hours</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-info-main" />
                  <span className="font-medium">Worked Hours</span>
                </div>
              </div>
              <div className="min-h-0 w-full flex-1">
                {hoursChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-center text-sm text-ink-disabled">
                    No hours recorded for {selectedMonth} {selectedYear}.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hoursChartData} barSize={46}>
                      <CartesianGrid {...theme.grid} />
                      <XAxis dataKey="name" interval={0} tick={theme.tick} {...AXIS_PROPS} />
                      <YAxis domain={[0, 'auto']} tick={theme.tick} {...AXIS_PROPS} />
                      <Tooltip content={hoursTooltip('Department: ')} cursor={theme.cursor} />
                      {/* STACKED BARS: pendingHours at bottom, workedHours on top */}
                      <Bar dataKey="pendingHours" name="Pending Hours" stackId="hours" fill="rgb(var(--error-main))" />
                      <Bar dataKey="workedHours" name="Worked Hours" stackId="hours" fill="rgb(var(--info-main))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </ChartCard>
        </div>
      </div>
    </PageContainer>
  );
}
