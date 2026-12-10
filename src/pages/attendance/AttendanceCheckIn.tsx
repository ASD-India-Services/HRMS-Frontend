import { useRef, useState } from 'react';
import { useAttendanceToday } from '@/hooks/useAttendance';
import type { AttendanceRecord } from '@/hooks/useAttendance';
import { CheckInButton } from './components/CheckInButton';
import { ErrorState } from '@/components/Skeleton';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Iconify } from '@/components/Iconify';
import { formatTime } from '@/utils/formatters';

function formatHours(value: number | string | null | undefined) {
  if (typeof value === 'string' && value.includes(':')) {
    const [hoursPart, minutesPart] = value.split(':').map(Number);
    const hours = hoursPart || 0;
    const minutes = minutesPart || 0;
    return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
  }
  const hours = Number(value ?? 0);
  if (!Number.isFinite(hours)) return '00h 00m';
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  return `${String(wholeHours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
}

function getLocalDateISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function AttendanceIllustration() {
  return (
    <svg viewBox="0 0 440 230" className="h-full max-h-56 w-full" role="img" aria-label="Person working at a laptop">
      <circle cx="294" cy="61" r="48" fill="#fff" fillOpacity=".72" stroke="#C7D7C6" strokeWidth="5" />
      <path d="M294 30v32l20 13" fill="none" stroke="#285C48" strokeWidth="5" strokeLinecap="round" />
      <circle cx="294" cy="61" r="4" fill="#285C48" />
      <path d="M178 203c18-52 53-79 112-79s100 31 122 79" fill="#EAEFED" />
      <path d="M235 202c6-46 26-70 61-70 39 0 61 27 65 70" fill="#285C48" />
      <path d="M276 141c-3-24 9-42 29-44 21-2 39 13 41 36l-4 30-68 3z" fill="#0D121F" />
      <ellipse cx="306" cy="115" rx="25" ry="31" fill="#D2DFD1" />
      <path d="M282 111c1-23 14-38 35-35 18 2 29 15 29 33-9-2-17-9-20-19-9 12-24 18-44 21z" fill="#0D121F" />
      <circle cx="298" cy="115" r="2" fill="#0D121F" />
      <circle cx="316" cy="115" r="2" fill="#0D121F" />
      <path d="M300 128c5 4 10 4 15 0" fill="none" stroke="#285C48" strokeWidth="2" strokeLinecap="round" />
      <path d="M202 174h112l33 28H167z" fill="#A9B7A8" />
      <path d="M210 169h99l7 5H203z" fill="#C7D7C6" />
      <path d="M167 202h180" stroke="#285C48" strokeWidth="8" strokeLinecap="round" />
      <path d="M390 181h27l-5 22h-18z" fill="#A9B7A8" />
      <path d="M402 181c-21-11-14-28-4-22 2-17 17-14 13 0 14-8 20 6 2 17" fill="#285C48" />
      <circle cx="373" cy="102" r="5" fill="#C7D7C6" />
      <circle cx="414" cy="123" r="7" fill="#C7D7C6" />
    </svg>
  );
}

function MetricCard({ label, value, icon }: {
  label: string;
  value: string;
  icon: 'arrow-right' | 'logout' | 'attendance' | 'geoLocations';
}) {
  return (
    <Card className="flex min-h-[112px] items-center gap-4 border border-divider/20 p-4 shadow-z1 sm:p-5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#5CE65C]/15 text-[#5CE65C]">
        <Iconify icon={icon} width={24} className="text-[#5CE65C]" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-ink-secondary sm:text-sm">{label}</p>
        <p className="mt-1 truncate text-lg font-semibold text-ink-primary sm:text-xl">{value}</p>
      </div>
    </Card>
  );
}

function ActivityRow({ label, detail, state, active = false }: {
  label: string;
  detail: string;
  state: 'Complete' | 'Pending' | 'In progress';
  active?: boolean;
}) {
  const stateClass = state === 'Complete'
    ? 'bg-[#5CE65C]/15 text-primary-dark'
    : 'bg-surface-neutral text-ink-secondary';
  const markerClass = state === 'Complete'
    ? 'border-[#5CE65C] bg-[#5CE65C]/15 text-primary-dark'
    : active
      ? 'border-secondary-dark bg-secondary-lighter text-primary-dark'
      : 'border-divider bg-white text-ink-disabled';
  return (
    <div className="flex items-center gap-4 border-t border-divider/50 py-4 first:border-t-0 sm:gap-6">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${markerClass}`}>
        {state === 'Complete' ? <Iconify icon="check" width={16} /> : active ? <Iconify icon="attendance" width={16} /> : <span className="h-2 w-2 rounded-full bg-current" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-primary sm:text-base">{label}</p>
        <p className="mt-0.5 truncate text-sm text-ink-secondary">{detail}</p>
      </div>
      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium sm:text-sm ${stateClass}`}>{state}</span>
    </div>
  );
}

function AttendanceActivity({ record }: { record: AttendanceRecord | null | undefined }) {
  const sessions = record?.sessions ?? [];
  const firstCheckIn = record?.check_in ?? sessions[0]?.check_in_time ?? null;
  const lastCheckOut = record?.check_out ?? [...sessions].reverse().find((session) => session.check_out_time)?.check_out_time ?? null;
  const isCheckedIn = record?.is_currently_punched_in ?? (!!firstCheckIn && !lastCheckOut);

  return (
    <Card className="border border-divider/20 p-5 shadow-z1 sm:p-7">
      <div className="mb-2 flex items-center gap-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#5CE65C]" />
        <h2 className="text-lg font-semibold text-ink-primary sm:text-xl">Today&apos;s Activity</h2>
      </div>
      <div className="pl-1 sm:pl-2">
        <ActivityRow label="Check-in" detail={firstCheckIn ? formatTime(firstCheckIn) : 'Not recorded yet'} state={firstCheckIn ? 'Complete' : 'Pending'} />
        <ActivityRow
          label="Check-out"
          detail={lastCheckOut ? formatTime(lastCheckOut) : isCheckedIn ? 'Your work session is in progress' : 'Available after check-in'}
          state={lastCheckOut ? 'Complete' : isCheckedIn ? 'In progress' : 'Pending'}
          active={isCheckedIn && !lastCheckOut}
        />
      </div>
      {sessions.length > 1 && (
        <div className="mt-2 border-t border-divider/50 pt-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-secondary">Additional sessions</p>
          <div className="space-y-2">
            {sessions.slice(1).map((session, index) => (
              <div key={session.id || index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-neutral px-3 py-2 text-sm">
                <span className="font-medium text-ink-primary">{formatTime(session.check_in_time)} – {session.check_out_time ? formatTime(session.check_out_time) : 'In progress'}</span>
                <span className="text-ink-secondary">{session.duration_hours == null ? 'Tracking' : formatHours(session.duration_hours)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export function AttendanceCheckIn() {
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateISO());
  const dateInputRef = useRef<HTMLInputElement>(null);
  const { data: record, isLoading, error, refetch } = useAttendanceToday(selectedDate);
  const todayISO = getLocalDateISO();
  const isToday = selectedDate === todayISO;
  const isCheckedIn = record?.is_currently_punched_in ?? (!!record?.check_in && !record?.check_out);
  const hasCheckedOut = Boolean(record?.check_out || record?.sessions?.some((session) => session.check_out_time));
  const selectedDateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${selectedDate}T00:00:00`));
  const firstCheckIn = record?.check_in ?? record?.sessions?.[0]?.check_in_time ?? null;
  const lastCheckOut = record?.check_out ?? [...(record?.sessions ?? [])].reverse().find((session) => session.check_out_time)?.check_out_time ?? null;

  return (
    <PageContainer className="space-y-6">
      <PageHeader title="Attendance" />

      <div className="flex flex-col items-end gap-1.5">
        <span className="text-xs font-medium text-ink-secondary">View attendance for</span>
        <input
          ref={dateInputRef}
          type="date"
          aria-label="Choose attendance date"
          value={selectedDate}
          max={todayISO}
          onChange={(event) => event.target.value && setSelectedDate(event.target.value)}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => {
            const input = dateInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
            if (!input) return;
            if (input.showPicker) input.showPicker();
            else input.click();
          }}
          aria-label={`Choose attendance date, currently ${selectedDateLabel}`}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-divider/50 bg-surface-paper px-4 text-sm font-medium text-ink-primary shadow-z1 transition-colors hover:border-primary-main focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-main"
        >
          <Iconify icon="leaves" width={19} className="text-primary-main" />
          <span>{selectedDateLabel}</span>
          <Iconify icon="chevron-down" width={16} className="ml-1 text-ink-secondary" />
        </button>
      </div>

      {isLoading ? (
        <div className="h-56 animate-pulse rounded-2xl bg-[#5CE65C]/15" />
      ) : error ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <section aria-label="Attendance action" className="relative overflow-hidden rounded-2xl border border-[#5CE65C]/20 bg-gradient-to-r from-[#5CE65C]/10 via-[#5CE65C]/[0.04] to-[#5CE65C]/15 p-5 shadow-z1 sm:p-8 lg:min-h-[230px]">
          <div className="relative grid min-h-[185px] items-center gap-6 lg:grid-cols-[128px_minmax(0,1fr)_1px_minmax(280px,0.9fr)]">
            <div className="hidden h-32 w-32 items-center justify-center rounded-full bg-[#5CE65C]/15 text-primary-main sm:flex">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-z1">
                <Iconify icon="leaves" width={42} />
              </div>
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#5CE65C]/15 px-3 py-1 text-xs font-semibold text-primary-dark sm:text-sm">
                <span className={`h-2 w-2 rounded-full bg-[#5CE65C] ${isCheckedIn ? 'animate-pulse' : ''}`} />
                {!isToday ? 'Past attendance' : isCheckedIn ? 'Checked In' : hasCheckedOut ? 'Checked Out' : 'Not Checked In Yet'}
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                {!isToday ? 'Attendance for this date' : isCheckedIn ? 'Your workday is in progress' : hasCheckedOut ? 'Ready for another session?' : 'Start your workday!'}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary sm:text-base">
                {!isToday ? 'Review the check-in, check-out, and hours recorded for this day.' : isCheckedIn ? 'Check out when you are done for the day.' : 'Check in to record your attendance for today.'}
              </p>
              <div className="mt-5">
                {isToday ? (
                  <CheckInButton record={record} layout="hero" />
                ) : (
                  <p className="text-sm font-medium text-ink-secondary">Check-in and checkout are available for today only.</p>
                )}
              </div>
            </div>
            <div className="hidden h-32 w-px bg-divider/50 lg:block" />
            <div className="hidden h-48 items-end justify-center opacity-75 lg:flex"><AttendanceIllustration /></div>
          </div>
        </section>
      )}

      <section aria-label="Attendance summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="First Check-in" value={firstCheckIn ? formatTime(firstCheckIn) : '—'} icon="arrow-right" />
        <MetricCard label="Last Check-out" value={lastCheckOut ? formatTime(lastCheckOut) : '—'} icon="logout" />
        <MetricCard label="Total Working Hours" value={formatHours(record?.working_hours)} icon="attendance" />
        <MetricCard label="Location" value={record?.is_outside_geofence ? 'Outside area' : firstCheckIn ? 'Captured' : 'Not available'} icon="geoLocations" />
      </section>

      {!isLoading && !error && <AttendanceActivity record={record} />}
    </PageContainer>
  );
}
