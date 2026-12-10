/** Shared calendar week/date helpers for shift schedule and roster views. */

import type { CompanyLeave } from '@/hooks/useCompanyLeaves';

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const WEEK_KEY_BY_NUM: Record<number, string> = {
  1: 'first_week',
  2: 'second_week',
  3: 'third_week',
  4: 'fourth_week',
  5: 'fifth_week',
};

const WEEKDAY_NAME_BY_JS_DAY = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

/** Extract active CompanyLeave array from either paginated or raw list responses. */
export function extractCompanyLeaves(data: unknown): CompanyLeave[] {
  if (Array.isArray(data)) return data as CompanyLeave[];
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown }).results)) {
    return (data as { results: CompanyLeave[] }).results;
  }
  return [];
}

/** Return True when `date` matches an active CompanyLeave rule (e.g. All Sunday, 2nd/4th Saturday). */
export function isCompanyLeaveDate(date: Date, companyLeaves: CompanyLeave[]): boolean {
  if (!companyLeaves || companyLeaves.length === 0) return false;
  const dayName = WEEKDAY_NAME_BY_JS_DAY[date.getDay()];
  const weekNum = Math.floor((date.getDate() - 1) / 7) + 1;
  const weekKey = WEEK_KEY_BY_NUM[weekNum];

  return companyLeaves.some(
    (cl) =>
      cl.is_active !== false &&
      cl.based_on_week_day.toLowerCase() === dayName &&
      (cl.based_on_week === 'all' || cl.based_on_week === weekKey),
  );
}

/** Get the Monday of the week containing a given date (local time). */
export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Format a local Date as YYYY-MM-DD without UTC timezone shifting. */
export function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Get array of 7 dates starting from the given Monday. */
export function getWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

/** Convert JS weekday (0=Sun..6=Sat) to Python weekday (0=Mon..6=Sun) used by repeat_on. */
export function getPythonWeekday(date: Date): number {
  return (date.getDay() + 6) % 7;
}
