/**
 * Shift Schedule — weekly calendar view showing the current user's shift assignments.
 * Allows navigating between weeks and shows assignments mapped to each day.
 * Requirements: 27.5
 */

import { useState, useMemo } from 'react';
import { useShiftAssignments, useMyShiftSchedules } from '@/hooks/useShifts';
import { useCompanyLeaves } from '@/hooks/useCompanyLeaves';
import { ShiftCard } from './components/ShiftCard';
import type { ShiftAssignment, ShiftScheduleRecord, ShiftType } from '@/types/shift';
import type { CompanyLeave } from '@/hooks/useCompanyLeaves';
import { Card } from '@/components/ui/Card';
import { WeekNavigator } from './components/WeekNavigator';
import {
  DAY_LABELS,
  extractCompanyLeaves,
  getPythonWeekday,
  getWeekDays,
  getWeekStart,
  isCompanyLeaveDate,
  toDateString,
} from './components/dateUtils';
import { formatDate, formatTime } from '@/utils/formatters';

function buildFallbackShiftType(schedule: ShiftScheduleRecord): ShiftType | null {
  return schedule.shift_type_detail ?? null;
}

/** Find active HR schedules matching a specific day (employee-specific first). */
function matchSchedulesForDay(date: Date, schedules: ShiftScheduleRecord[]): ShiftScheduleRecord[] {
  const dateStr = toDateString(date);
  const weekday = getPythonWeekday(date);
  const matching = schedules.filter((s) => {
    if (!s.is_active) return false;
    if (s.start_date > dateStr || s.end_date < dateStr) return false;
    const repeat = s.repeat_on ?? [];
    return repeat.length === 0 || repeat.includes(weekday);
  });
  const personal = matching.filter((s) => !!s.employee);
  return personal.length > 0 ? personal : matching;
}

/** Resolve ShiftTypes for a calendar day, skipping Company Leave dates. */
function resolveShiftCardsForDay(
  date: Date,
  assignments: ShiftAssignment[],
  schedules: ShiftScheduleRecord[],
  companyLeaves: CompanyLeave[],
): { key: string; shiftType: ShiftType }[] {
  if (isCompanyLeaveDate(date, companyLeaves)) {
    return [];
  }
  const dateStr = toDateString(date);
  const dayAssignments = assignments.filter((a) => a.start_date <= dateStr && a.end_date >= dateStr);
  if (dayAssignments.length > 0) {
    return dayAssignments.map((a) => ({ key: a.id, shiftType: a.shift_type }));
  }
  const derived: { key: string; shiftType: ShiftType }[] = [];
  for (const s of matchSchedulesForDay(date, schedules)) {
    const detail = buildFallbackShiftType(s);
    if (detail) {
      derived.push({ key: `sched-${s.id}`, shiftType: detail });
    }
  }
  return derived;
}

export function ShiftSchedule() {
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStart(new Date()));

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekStartStr = toDateString(weekStart);
  const weekEndStr = toDateString(weekDays[6]);

  // Fetch assignments for the current user overlapping this week
  const { data, isLoading, isError, error } = useShiftAssignments({
    mine: 'true',
    from_date: weekStartStr,
    to_date: weekEndStr,
    page_size: 50,
  });

  // Also fetch active HR shift schedules targeting the employee or their department
  const { data: scheduleData, isLoading: isSchedulesLoading } = useMyShiftSchedules();
  const { data: companyLeavesData } = useCompanyLeaves({ page_size: 200 });

  // A 403 means the user isn't permitted to view their own schedule. The parent
  // page already hides this tab in that case, so render a quiet message rather
  // than a scary "failed to load" error during any brief permission refresh.
  const isForbidden =
    (error as { response?: { status?: number } } | null)?.response?.status === 403;

  const assignments = useMemo(() => data?.results ?? [], [data]);
  const mySchedules = useMemo(() => scheduleData?.results ?? [], [scheduleData]);
  const companyLeaves = useMemo(() => extractCompanyLeaves(companyLeavesData), [companyLeavesData]);

  const activeWeekShiftTypes = useMemo(() => {
    const map = new Map<string, ShiftType>();
    for (const date of weekDays) {
      for (const entry of resolveShiftCardsForDay(date, assignments, mySchedules, companyLeaves)) {
        if (!map.has(entry.shiftType.id)) {
          map.set(entry.shiftType.id, entry.shiftType);
        }
      }
    }
    return Array.from(map.values());
  }, [assignments, mySchedules, companyLeaves, weekDays]);

  function navigateWeek(direction: -1 | 1) {
    setWeekStart((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + direction * 7);
      return next;
    });
  }

  function goToCurrentWeek() {
    setWeekStart(getWeekStart(new Date()));
  }

  const today = toDateString(new Date());

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink-primary">My Shift Schedule</h2>
          <p className="text-sm text-ink-secondary">
            {formatDate(weekStart)} – {formatDate(weekDays[6])}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <WeekNavigator
            onPrevious={() => navigateWeek(-1)}
            onToday={goToCurrentWeek}
            onNext={() => navigateWeek(1)}
          />
        </div>
      </div>

      {/* Weekly Calendar Grid */}
      <div className="mt-6 overflow-x-auto">
        {isLoading && isSchedulesLoading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-3 border-primary-main border-t-transparent" />
          </div>
        ) : isForbidden ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">
            You don&apos;t have permission to view your shift schedule.
          </Card>
        ) : isError && mySchedules.length === 0 ? (
          <div className="rounded-card bg-error-lighter p-4 text-center text-sm text-error-dark">
            Failed to load shift schedule. Please try again later.
          </div>
        ) : (
          <div className="grid min-w-[640px] grid-cols-7 gap-1">
            {/* Day headers */}
            {weekDays.map((date, i) => {
              const dateStr = toDateString(date);
              const isToday = dateStr === today;
              return (
                <div
                  key={dateStr}
                  className={`rounded-t-lg border-b-2 px-2 py-2 text-center text-xs font-medium ${
                    isToday
                      ? 'border-primary-main bg-primary-lighter text-primary-dark'
                      : 'border-divider text-ink-secondary'
                  }`}
                >
                  <div>{DAY_LABELS[i]}</div>
                  <div className={`text-lg font-semibold ${isToday ? 'text-primary-dark' : 'text-ink-primary'}`}>
                    {date.getDate()}
                  </div>
                </div>
              );
            })}

            {/* Shift cells */}
            {weekDays.map((date) => {
              const dateStr = toDateString(date);
              const isCompanyLeave = isCompanyLeaveDate(date, companyLeaves);
              const dayShiftCards = resolveShiftCardsForDay(
                date,
                assignments,
                mySchedules,
                companyLeaves,
              );
              const isToday = dateStr === today;

              return (
                <div
                  key={`cell-${dateStr}`}
                  className={`min-h-[100px] rounded-b-lg p-1.5 ${
                    isToday ? 'bg-primary-lighter/30' : 'bg-surface-neutral'
                  }`}
                >
                  {dayShiftCards.length === 0 ? (
                    <p className="mt-6 text-center text-xs text-ink-disabled">
                      {isCompanyLeave ? 'Company Leave' : 'No shift'}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {dayShiftCards.map((entry) => (
                        <ShiftCard
                          key={entry.key}
                          shiftType={entry.shiftType}
                          compact
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Shift legend */}
      {activeWeekShiftTypes.length > 0 && (
        <Card className="mt-6 p-6">
          <h3 className="text-lg font-semibold text-ink-primary">Active Shifts This Week</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeWeekShiftTypes.map((shiftType) => (
              <ShiftCard key={shiftType.id} shiftType={shiftType} />
            ))}
          </div>
        </Card>
      )}

      {/* HR Recurring Shift Schedules */}
      {mySchedules.length > 0 && (
        <Card className="mt-6 p-6">
          <h3 className="text-lg font-semibold text-ink-primary">HR Shift Schedules</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {mySchedules.map((sched) => {
              const detail = sched.shift_type_detail;
              const repeatText =
                sched.repeat_on && sched.repeat_on.length > 0
                  ? sched.repeat_on.map((d) => DAY_LABELS[d]).filter(Boolean).join(', ')
                  : 'All days';
              const targetLabel = sched.employee_name
                ? `Assigned to ${sched.employee_name}`
                : sched.department_name
                  ? `Department: ${sched.department_name}`
                  : 'Assigned Schedule';

              return (
                <div
                  key={sched.id}
                  className="rounded-lg border border-divider bg-surface-neutral/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-ink-primary">{sched.name}</h4>
                      <p className="text-xs font-medium text-primary-main">
                        {sched.shift_type_name}
                        {detail
                          ? ` (${formatTime(detail.start_time)} – ${formatTime(detail.end_time)})`
                          : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary-lighter px-2.5 py-0.5 text-[11px] font-medium text-primary-dark">
                      {targetLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
                    <span>
                      Period: {formatDate(sched.start_date)} – {formatDate(sched.end_date)}
                    </span>
                    <span>
                      Days: {repeatText}
                      {companyLeaves.length > 0 ? ' (excl. Company Leaves)' : ''}
                    </span>
                    {sched.geofence_location_name && (
                      <span>Location: {sched.geofence_location_name}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
