/**
 * TypeScript types for Shift Management module.
 * Requirements: 27.5
 */

export interface ShiftType {
  id: string;
  name: string;
  start_time: string; // HH:MM:SS
  end_time: string;   // HH:MM:SS
  is_night_shift: boolean;
  grace_period_minutes: number;
}

export interface ShiftAssignment {
  id: string;
  employee: string;
  employee_name: string;
  shift_type: ShiftType;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
}

export interface ShiftAssignmentFilters {
  employee?: string;
  mine?: string;
  date?: string;
  from_date?: string;
  to_date?: string;
  department?: string;
  page?: number;
  page_size?: number;
}

export interface PaginatedShiftAssignmentResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: ShiftAssignment[];
}

export interface ShiftScheduleRecord {
  id: string;
  name: string;
  shift_type: string;
  shift_type_name: string;
  shift_type_detail?: ShiftType;
  employee: string | null;
  employee_name: string | null;
  department: string | null;
  department_name: string | null;
  geofence_location: string | null;
  geofence_location_name: string | null;
  geofence_location_mode: string | null;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  repeat_on: number[];
  is_active: boolean;
}

export interface PaginatedShiftScheduleResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: ShiftScheduleRecord[];
}
