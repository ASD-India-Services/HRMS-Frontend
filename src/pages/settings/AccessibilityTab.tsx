import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@platform/auth-sdk';
import {
  CheckIcon,
  LoaderIcon,
  AlertCircleIcon,
  MapPinIcon,
  ShieldCheckIcon,
  ChevronDownIcon,
} from './SettingsIcons';
import { useHRSettings, useUpdateHRSettings } from '@/hooks/useHRSettings';
import api from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Button, IconButton, Switch } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Iconify } from '@/components/Iconify';

export interface CategoryFilters {
  employee?: string;
  department?: string;
  employee_type?: string;
  tags?: string;
  permissions?: string;
  job_position?: string;
  work_type?: string;
  job_role?: string;
  shift?: string;
  exclude_employees?: string;
}

export interface AccessibilityFeatureItem {
  id: string;
  label: string;
  restrict_all: boolean;
  filters: CategoryFilters;
}

const DEFAULT_FEATURES: AccessibilityFeatureItem[] = [
  {
    id: 'default_employee_detailed_view',
    label: 'Default Employee Detailed View',
    restrict_all: true,
    filters: {},
  },
  {
    id: 'can_view_gender_chart',
    label: 'Can view Gender Chart',
    restrict_all: true,
    filters: {},
  },
  {
    id: 'can_view_department_chart',
    label: 'Can view Department Chart',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_employees_chart',
    label: 'Can view Employees Chart',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_birthdays',
    label: 'Can view Birthdays',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_anniversaries',
    label: 'Can view Work Anniversaries',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_leave_chart',
    label: 'Can view Leave Chart',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_attendance_chart',
    label: 'Can view Attendance Overview',
    restrict_all: false,
    filters: {},
  },
  {
    id: 'can_view_org_chart',
    label: 'Can view Organization Chart',
    restrict_all: false,
    filters: {},
  },
];

// Reusable toggle switch with primary blue active state
function SwitchToggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Switch checked={checked} disabled={disabled} onClick={() => onChange(!checked)} />
  );
}

const DEFAULT_DEPARTMENT_OPTIONS = [
  'IT',
  'IT Support',
  'Human Resources',
  'Finance',
  'Operations',
  'Marketing',
  'Sales',
];

const DEFAULT_DESIGNATION_OPTIONS = [
  'Software Engineer',
  'HR',
  'Senior Developer',
  'Project Manager',
  'QA Specialist',
  'Accountant',
];

const DEFAULT_SHIFT_OPTIONS = [
  { name: 'General Shift', label: 'General Shift (09:00 - 18:00)' },
  { name: 'Morning Shift', label: 'Morning Shift (06:00 - 15:00)' },
  { name: 'Afternoon Shift', label: 'Afternoon Shift (14:00 - 23:00)' },
  { name: 'Night Shift', label: 'Night Shift (22:00 - 07:00)' },
  { name: 'Flexible', label: 'Flexible Shift' },
];

const DEFAULT_JOB_ROLE_OPTIONS = [
  'Entry Level',
  'Junior',
  'Associate',
  'Mid-Level',
  'Senior',
  'Lead',
  'Manager',
];

const DEFAULT_TAG_OPTIONS = [
  'Core Team',
  'Field Operations',
  'HQ',
  'Remote',
  'Contractor',
];

const DEFAULT_EMPLOYEE_TYPE_OPTIONS = [
  'Permanent',
  'Contract',
  'Probationary',
  'Internship',
  'Part-Time',
  'Freelance',
];

const DEFAULT_WORK_TYPE_OPTIONS = [
  'Full-Time',
  'Part-Time',
  'On-site',
  'Remote',
  'Hybrid',
];

const DEFAULT_PERMISSION_OPTIONS = [
  'Standard User',
  'Department Approver',
  'Manager View',
  'Administrator',
];

const ACCESSIBILITY_SELECT_CLASS =
  'bg-surface-paper text-ink-primary [&>option]:bg-surface-paper [&>option]:text-ink-primary';

function extractListData(payload: any): any[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

function readLocalOptionNames(storageKey: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: any) => (typeof item === 'string' ? item : item?.name || item?.title || ''))
      .map((v: string) => v.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function AccessibilityTab() {
  const { isAuthenticated } = useAuth();
  const { data: settings, isLoading, isError, error } = useHRSettings();
  const updateMutation = useUpdateHRSettings();

  // Features list
  const [features, setFeatures] = useState<AccessibilityFeatureItem[]>(DEFAULT_FEATURES);

  // Expanded items
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    default_employee_detailed_view: true,
    can_view_gender_chart: false,
  });

  // Active Actions dropdown ID
  const [activeActionsId, setActiveActionsId] = useState<string | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  // Clear filter confirmation modal state
  const [clearFilterTarget, setClearFilterTarget] = useState<AccessibilityFeatureItem | null>(null);
  const [clearFilterSaving, setClearFilterSaving] = useState(false);

  // Per-feature saving status
  const [savingFeatureId, setSavingFeatureId] = useState<string | null>(null);
  const [savedFeatureId, setSavedFeatureId] = useState<string | null>(null);

  // Notification message
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Mobile Location Check Interval
  const [intervalMinutes, setIntervalMinutes] = useState<number>(30);
  const [savingLocation, setSavingLocation] = useState(false);
  const [savedLocation, setSavedLocation] = useState(false);

  // Fetch live dropdown options using React Query gated on authentication
  const { data: employeeOptions = [], isLoading: employeesLoading } = useQuery<
    { id: string; name: string }[]
  >({
    queryKey: ['accessibility-employee-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/api/v1/employees/', { params: { page_size: 500 } });
      return extractListData(res.data)
        .filter((e: any) => e?.id)
        .map((e: any) => {
          const fullName =
            [e.first_name, e.last_name].filter(Boolean).join(' ').trim() ||
            e.full_name ||
            e.email ||
            String(e.id);
          const empCode = e.employee_id || String(e.id).slice(0, 6);
          return {
            id: String(e.id),
            name: `${fullName} (${empCode})`,
          };
        });
    },
  });

  const { data: fetchedDepartments = [] } = useQuery<string[]>({
    queryKey: ['accessibility-department-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/api/v1/departments/', { params: { page_size: 500 } });
      return extractListData(res.data)
        .map((d: any) => String(d?.name || '').trim())
        .filter(Boolean);
    },
  });

  const { data: fetchedDesignations = [] } = useQuery<string[]>({
    queryKey: ['accessibility-designation-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/api/v1/designations/', { params: { page_size: 500 } });
      return extractListData(res.data)
        .map((d: any) => String(d?.name || d?.title || '').trim())
        .filter(Boolean);
    },
  });

  const { data: fetchedShifts = [] } = useQuery<{ name: string; label: string }[]>({
    queryKey: ['accessibility-shift-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/api/v1/shifts/types/', { params: { page_size: 500 } });
      return extractListData(res.data)
        .filter((s: any) => Boolean(s?.name))
        .map((s: any) => ({
          name: String(s.name).trim(),
          label:
            s.start_time && s.end_time
              ? `${s.name} (${String(s.start_time).slice(0, 5)} - ${String(s.end_time).slice(0, 5)})`
              : String(s.name).trim(),
        }));
    },
  });

  const { data: fetchedGrades = [] } = useQuery<string[]>({
    queryKey: ['accessibility-grade-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/api/v1/employee-grades/', { params: { page_size: 500 } });
      return extractListData(res.data)
        .map((g: any) => String(g?.name || '').trim())
        .filter(Boolean);
    },
  });

  const { data: fetchedEmploymentTypes = [] } = useQuery<string[]>({
    queryKey: ['accessibility-employment-type-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        const res = await api.get('/api/v1/employment-types/', { params: { page_size: 500 } });
        return extractListData(res.data)
          .map((t: any) => String(t?.name || '').trim())
          .filter(Boolean);
      } catch {
        return [];
      }
    },
  });

  const { data: fetchedRoleNames = [] } = useQuery<string[]>({
    queryKey: ['accessibility-role-options'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        const res = await api.get('/api/v1/roles/', { params: { page_size: 500 } });
        return extractListData(res.data)
          .map((r: any) => String(r?.name || '').trim())
          .filter(Boolean);
      } catch {
        return [];
      }
    },
  });

  const departmentOptions =
    fetchedDepartments.length > 0 ? fetchedDepartments : DEFAULT_DEPARTMENT_OPTIONS;
  const designationOptions =
    fetchedDesignations.length > 0 ? fetchedDesignations : DEFAULT_DESIGNATION_OPTIONS;
  const shiftOptions = fetchedShifts.length > 0 ? fetchedShifts : DEFAULT_SHIFT_OPTIONS;
  const jobRoleOptions = fetchedGrades.length > 0 ? fetchedGrades : DEFAULT_JOB_ROLE_OPTIONS;

  const tagOptions = useMemo(() => {
    if (Array.isArray(settings?.history_tags) && settings.history_tags.length > 0) {
      const configured = settings.history_tags
        .map((tag: any) => (typeof tag === 'string' ? tag : tag?.title || tag?.name || ''))
        .map((v: string) => v.trim())
        .filter(Boolean);
      if (configured.length > 0) return Array.from(new Set(configured));
    }
    return DEFAULT_TAG_OPTIONS;
  }, [settings?.history_tags]);

  const employeeTypeOptions = useMemo(() => {
    const localTypes = readLocalOptionNames('hrms_employee_types_settings');
    return Array.from(
      new Set([...fetchedEmploymentTypes, ...localTypes, ...DEFAULT_EMPLOYEE_TYPE_OPTIONS])
    );
  }, [fetchedEmploymentTypes]);

  const workTypeOptions = useMemo(() => {
    const localWorkTypes = readLocalOptionNames('hrms_work_types');
    return Array.from(new Set([...localWorkTypes, ...DEFAULT_WORK_TYPE_OPTIONS]));
  }, []);

  const permissionOptions = useMemo(() => {
    return Array.from(new Set([...DEFAULT_PERMISSION_OPTIONS, ...fetchedRoleNames]));
  }, [fetchedRoleNames]);

  // Sync state from server settings
  useEffect(() => {
    if (settings) {
      if (settings.location_check_interval_minutes !== undefined) {
        setIntervalMinutes(settings.location_check_interval_minutes);
      }

      if (settings.accessibility_restrictions && typeof settings.accessibility_restrictions === 'object') {
        const serverMap = settings.accessibility_restrictions;
        setFeatures((prev) =>
          prev.map((f) => {
            if (serverMap[f.id] !== undefined) {
              const serverEntry = serverMap[f.id];
              return {
                ...f,
                restrict_all: typeof serverEntry === 'boolean' ? serverEntry : !!serverEntry.restrict_all,
                filters: (serverEntry && serverEntry.filters) ? { ...serverEntry.filters } : {},
              };
            }
            return f;
          })
        );
      }
    }
  }, [settings]);

  // Close actions menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActiveActionsId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Toggle expand / collapse row
  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Toggle Restrict All switch
  const handleToggleRestrictAll = async (id: string) => {
    const nextFeatures = features.map((f) =>
      f.id === id ? { ...f, restrict_all: !f.restrict_all } : f
    );
    setFeatures(nextFeatures);
    await persistFeatures(nextFeatures);
  };

  // Update a single filter field for an item
  const handleFilterFieldChange = (
    featureId: string,
    field: keyof CategoryFilters,
    value: string
  ) => {
    setFeatures((prev) =>
      prev.map((f) =>
        f.id === featureId
          ? {
            ...f,
            filters: {
              ...f.filters,
              [field]: value,
            },
          }
          : f
      )
    );
  };

  // Save changes for a feature
  const handleSaveFeature = async (featureId: string) => {
    setSavingFeatureId(featureId);
    setSavedFeatureId(null);
    try {
      await persistFeatures(features);
      setSavedFeatureId(featureId);
      setTimeout(() => setSavedFeatureId(null), 3000);
    } finally {
      setSavingFeatureId(null);
    }
  };

  // Persist all features into settings.accessibility_restrictions
  const persistFeatures = async (updatedList: AccessibilityFeatureItem[]) => {
    const payloadMap: Record<string, any> = {};
    updatedList.forEach((f) => {
      const cleanedFilters: CategoryFilters = {};
      Object.entries(f.filters || {}).forEach(([key, val]) => {
        if (typeof val === 'string' && val.trim()) {
          cleanedFilters[key as keyof CategoryFilters] = val;
        }
      });
      payloadMap[f.id] = {
        label: f.label,
        restrict_all: f.restrict_all,
        filters: cleanedFilters,
      };
    });

    await updateMutation.mutateAsync({
      accessibility_restrictions: payloadMap,
    });
  };

  // Open Clear Filter Confirmation
  const handleOpenClearFilter = (feature: AccessibilityFeatureItem) => {
    setActiveActionsId(null);
    setClearFilterTarget(feature);
  };

  // Confirm and Clear Filter
  const handleConfirmClearFilter = async () => {
    if (!clearFilterTarget) return;
    setClearFilterSaving(true);
    try {
      const nextFeatures = features.map((f) =>
        f.id === clearFilterTarget.id
          ? {
            ...f,
            filters: {},
          }
          : f
      );
      setFeatures(nextFeatures);
      await persistFeatures(nextFeatures);
      setBannerNotice(`Filters cleared successfully for '${clearFilterTarget.label}'.`);
      setTimeout(() => setBannerNotice(null), 4000);
    } finally {
      setClearFilterSaving(false);
      setClearFilterTarget(null);
    }
  };

  // Mobile Location Check Interval save
  const handleSaveLocation = async () => {
    setSavingLocation(true);
    setSavedLocation(false);
    try {
      await updateMutation.mutateAsync({
        location_check_interval_minutes: Number(intervalMinutes) || 30,
      });
      setSavedLocation(true);
      setTimeout(() => setSavedLocation(false), 3000);
    } finally {
      setSavingLocation(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoaderIcon className="h-8 w-8 text-primary-main" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-error-light bg-error-lighter p-6 text-center">
        <AlertCircleIcon className="mx-auto h-8 w-8 text-error-main" />
        <p className="mt-2 text-sm text-error-dark">
          Failed to load accessibility settings: {(error as Error)?.message}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Toast Notice */}
      {bannerNotice && (
        <div className="rounded-xl border border-success-light bg-success-lighter px-4 py-3 text-sm text-success-dark flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckIcon className="h-4 w-4 text-success-main" />
            <span>{bannerNotice}</span>
          </div>
          <IconButton icon="close" size="small" color="success" aria-label="Dismiss" onClick={() => setBannerNotice(null)} />
        </div>
      )}

      {/* ─── Main Restriction Accordion List ─────────────────────────────── */}
      <div className="rounded-2xl border border-divider bg-surface-paper shadow-xs divide-y divide-divider">
        {features.map((item) => {
          const isExpanded = !!expandedIds[item.id];
          const isMenuOpen = activeActionsId === item.id;
          const filters = item.filters || {};

          return (
            <div key={item.id} className="transition-colors hover:bg-surface-neutral/30">
              {/* Row Header matching screenshot: — Default Employee View [Actions ▼] */}
              <div className="flex items-center justify-between px-6 py-4">
                <Button
                  variant="text"
                  color="inherit"
                  onClick={() => toggleExpand(item.id)}
                  startIcon={<Iconify icon={isExpanded ? 'minus' : 'plus'} />}
                  className="!h-auto flex-1 !justify-start !px-0 !text-sm !font-semibold"
                >
                  {item.label}
                </Button>

                {/* Right Actions Dropdown */}
                <div className="relative">
                  <Button variant="outlined" color="inherit" size="small"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveActionsId(isMenuOpen ? null : item.id);
                    }}
                  >
                    <span>Actions</span>
                    <ChevronDownIcon className="h-3.5 w-3.5 text-ink-secondary" />
                  </Button>

                  {/* Actions Dropdown Menu containing "Clear Filter" */}
                  {isMenuOpen && (
                    <div
                      ref={actionsMenuRef}
                      className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-divider bg-surface-paper py-1 shadow-lg ring-1 ring-grey-900/5 animate-in fade-in zoom-in-95 duration-100"
                    >
                      {/* Clear Filter option with confirmation */}
                      <Button variant="text" color="error" size="small" onClick={() => handleOpenClearFilter(item)} className="!w-full !justify-start !rounded-none">
                        Clear Filter
                      </Button>

                      <div className="my-1 border-t border-divider" />

                      <Button
                        variant="text"
                        color="inherit"
                        size="small"
                        onClick={() => {
                          setActiveActionsId(null);
                          handleToggleRestrictAll(item.id);
                        }}
                        className="!w-full !justify-start !rounded-none"
                      >
                        {item.restrict_all ? 'Allow All' : 'Restrict All'}
                      </Button>

                      <Button
                        variant="text"
                        color="inherit"
                        size="small"
                        onClick={() => {
                          setActiveActionsId(null);
                          toggleExpand(item.id);
                        }}
                        className="!w-full !justify-start !rounded-none"
                      >
                        {isExpanded ? 'Collapse' : 'Expand'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Expanded Body Content */}
              {isExpanded && (
                <div className="border-t border-divider bg-surface-paper px-6 py-5 pl-14 space-y-6">
                  {/* Restrict All Switch */}
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-ink-primary">
                      Restrict All
                    </label>
                    <div>
                      <SwitchToggle
                        checked={item.restrict_all}
                        onChange={() => handleToggleRestrictAll(item.id)}
                      />
                    </div>
                  </div>

                  {/* When Restrict All is OFF, render the filter form matching the screenshot */}
                  {!item.restrict_all && (
                    <div className="space-y-6 animate-in fade-in duration-150">
                      {/* Light-blue Banner matching the screenshot */}
                      <div className="rounded-xl border border-info-light bg-info-lighter/70 p-4 text-xs text-info-darker leading-relaxed shadow-2xs">
                        <p className="font-medium text-info-darker">
                          Only those normal users/employees with any category mentioned in the form can access the <strong>'{item.label}'</strong> feature
                        </p>
                        <p className="mt-1 text-info-dark">
                          If skip all the category fields in the form, then all normal users/employees can access the feature
                        </p>
                      </div>

                      {/* 2-Column Form Fields */}
                      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                        {/* ── Left Column ── */}
                        <div className="space-y-5">
                          {/* 1. Employee */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Employee
                            </label>
                            <Select
                              value={filters.employee || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'employee', e.target.value)
                              }
                            >
                              <option value="">
                                {employeesLoading
                                  ? 'Loading employees...'
                                  : employeeOptions.length === 0
                                    ? 'No employees available'
                                    : 'Select Employee'}
                              </option>
                              {employeeOptions.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name}
                                </option>
                              ))}
                              {filters.employee &&
                                !employeeOptions.some((emp) => emp.id === filters.employee) && (
                                  <option value={filters.employee}>{filters.employee}</option>
                                )}
                            </Select>
                          </div>

                          {/* 2. Department */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Department
                            </label>
                            <Select
                              value={filters.department || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'department', e.target.value)
                              }
                            >
                              <option value="">Select Department</option>
                              {departmentOptions.map((dept) => (
                                <option key={dept} value={dept}>
                                  {dept}
                                </option>
                              ))}
                              {filters.department &&
                                !departmentOptions.includes(filters.department) && (
                                  <option value={filters.department}>{filters.department}</option>
                                )}
                            </Select>
                          </div>

                          {/* 3. Employee Type */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Employee Type
                            </label>
                            <Select
                              value={filters.employee_type || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'employee_type', e.target.value)
                              }
                            >
                              <option value="">Select Employee Type</option>
                              {employeeTypeOptions.map((empType) => (
                                <option key={empType} value={empType}>
                                  {empType}
                                </option>
                              ))}
                              {filters.employee_type &&
                                !employeeTypeOptions.includes(filters.employee_type) && (
                                  <option value={filters.employee_type}>
                                    {filters.employee_type}
                                  </option>
                                )}
                            </Select>
                          </div>

                          {/* 4. Tags */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Tags
                            </label>
                            <Select
                              value={filters.tags || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'tags', e.target.value)
                              }
                            >
                              <option value="">Select Tag</option>
                              {tagOptions.map((tag) => (
                                <option key={tag} value={tag}>
                                  {tag}
                                </option>
                              ))}
                              {filters.tags && !tagOptions.includes(filters.tags) && (
                                <option value={filters.tags}>{filters.tags}</option>
                              )}
                            </Select>
                          </div>

                          {/* 5. Permissions */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Permissions
                            </label>
                            <Select
                              value={filters.permissions || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'permissions', e.target.value)
                              }
                            >
                              <option value="">Select Permission</option>
                              {permissionOptions.map((permOpt) => (
                                <option key={permOpt} value={permOpt}>
                                  {permOpt}
                                </option>
                              ))}
                              {filters.permissions &&
                                !permissionOptions.includes(filters.permissions) && (
                                  <option value={filters.permissions}>{filters.permissions}</option>
                                )}
                            </Select>
                          </div>
                        </div>

                        {/* ── Right Column ── */}
                        <div className="space-y-5">
                          {/* 1. Job Position */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Job Position
                            </label>
                            <Select
                              value={filters.job_position || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'job_position', e.target.value)
                              }
                            >
                              <option value="">Select Job Position</option>
                              {designationOptions.map((desig) => (
                                <option key={desig} value={desig}>
                                  {desig}
                                </option>
                              ))}
                              {filters.job_position &&
                                !designationOptions.includes(filters.job_position) && (
                                  <option value={filters.job_position}>
                                    {filters.job_position}
                                  </option>
                                )}
                            </Select>
                          </div>

                          {/* 2. Work Type */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Work Type
                            </label>
                            <Select
                              value={filters.work_type || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'work_type', e.target.value)
                              }
                            >
                              <option value="">Select Work Type</option>
                              {workTypeOptions.map((workOpt) => (
                                <option key={workOpt} value={workOpt}>
                                  {workOpt}
                                </option>
                              ))}
                              {filters.work_type &&
                                !workTypeOptions.includes(filters.work_type) && (
                                  <option value={filters.work_type}>{filters.work_type}</option>
                                )}
                            </Select>
                          </div>

                          {/* 3. Job Role */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Job Role
                            </label>
                            <Select
                              value={filters.job_role || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'job_role', e.target.value)
                              }
                            >
                              <option value="">Select Job Role</option>
                              {jobRoleOptions.map((roleOpt) => (
                                <option key={roleOpt} value={roleOpt}>
                                  {roleOpt}
                                </option>
                              ))}
                              {filters.job_role && !jobRoleOptions.includes(filters.job_role) && (
                                <option value={filters.job_role}>{filters.job_role}</option>
                              )}
                            </Select>
                          </div>

                          {/* 4. Shift */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Shift
                            </label>
                            <Select
                              value={filters.shift || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'shift', e.target.value)
                              }
                            >
                              <option value="">Select Shift</option>
                              {shiftOptions.map((shiftOpt) => (
                                <option key={shiftOpt.name} value={shiftOpt.name}>
                                  {shiftOpt.label}
                                </option>
                              ))}
                              {filters.shift && !shiftOptions.some((s) => s.name === filters.shift) && (
                                <option value={filters.shift}>{filters.shift}</option>
                              )}
                            </Select>
                          </div>

                          {/* 5. Exclude Employees */}
                          <div>
                            <label className="block text-sm font-semibold text-ink-primary mb-1.5">
                              Exclude Employees
                            </label>
                            <Select
                              value={filters.exclude_employees || ''}
                              className={ACCESSIBILITY_SELECT_CLASS}
                              onChange={(e) =>
                                handleFilterFieldChange(item.id, 'exclude_employees', e.target.value)
                              }
                            >
                              <option value="">
                                {employeesLoading
                                  ? 'Loading employees...'
                                  : employeeOptions.length === 0
                                    ? 'No employees available'
                                    : 'Select Excluded Employee'}
                              </option>
                              {employeeOptions.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.name}
                                </option>
                              ))}
                              {filters.exclude_employees &&
                                !employeeOptions.some(
                                  (emp) => emp.id === filters.exclude_employees
                                ) && (
                                  <option value={filters.exclude_employees}>
                                    {filters.exclude_employees}
                                  </option>
                                )}
                            </Select>
                          </div>
                        </div>
                      </div>

                      {/* Save Filter Changes Button */}
                      <div className="pt-2 flex items-center gap-4">
                        <Button
                          type="button"
                          onClick={() => handleSaveFeature(item.id)}
                          disabled={savingFeatureId === item.id}
                        >
                          {savingFeatureId === item.id ? (
                            <>
                              <LoaderIcon className="mr-2 h-4 w-4" /> Saving Changes...
                            </>
                          ) : (
                            'Save Changes'
                          )}
                        </Button>

                        {savedFeatureId === item.id && (
                          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success-main">
                            <CheckIcon className="h-4 w-4" /> Saved successfully
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ─── Clear Filter Confirmation Modal ─────────────────────────────── */}
      {clearFilterTarget && (
        <Modal open onClose={() => setClearFilterTarget(null)} labelledBy="AccessibilityTab-modal-title-1" size="sm" closeOnEscape={false} closeOnOverlayClick={false}>
          <div className="p-6 space-y-4 min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-lighter text-primary-main">
                <AlertCircleIcon className="h-5 w-5" />
              </div>
              <div>
                <h3 id="AccessibilityTab-modal-title-1" className="text-lg font-semibold text-ink-primary">Clear Filter Confirmation</h3>
                <p className="text-xs text-ink-secondary">Reset category permissions</p>
              </div>
            </div>

            <p className="text-sm text-ink-primary leading-relaxed">
              Are you sure you want to clear all accessibility filters for <strong>'{clearFilterTarget.label}'</strong>?
              All selected departments, positions, employee types, and excluded employees will be removed.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-divider">
              <Button variant="outlined" color="inherit" size="small"
                type="button"
                onClick={() => setClearFilterTarget(null)}
                disabled={clearFilterSaving}
              >
                Cancel
              </Button>
              <Button size="small"
                type="button"
                onClick={handleConfirmClearFilter}
                disabled={clearFilterSaving}
              >
                {clearFilterSaving ? (
                  <>
                    <LoaderIcon className="mr-1.5 h-3.5 w-3.5" /> Clearing...
                  </>
                ) : (
                  'Yes, Clear Filter'
                )}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── Secondary Section: Mobile Geofencing Interval ────────────────── */}
      <section className="space-y-4 pt-4 border-t border-divider">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-ink-primary">
            Mobile Geofencing &amp; Location Verification
          </h3>
          <p className="mt-1 text-xs text-ink-secondary">
            Periodic background GPS synchronization frequency for attendance verification on mobile devices.
          </p>
        </div>

        <div className="rounded-2xl border border-divider bg-surface-paper p-6 shadow-xs space-y-6">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <MapPinIcon className="h-4 w-4 text-primary-main" />
              <span>Mobile Location Check Interval</span>
            </label>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Interval at which the employee mobile app verifies ongoing presence inside the designated office coordinates.
            </p>

            <Select
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(parseInt(e.target.value, 10) || 30)}
              className={`mt-2.5 max-w-md ${ACCESSIBILITY_SELECT_CLASS}`}
            >
              <option value={15}>15 Minutes (High Precision &amp; Frequent Verification)</option>
              <option value={30}>30 Minutes (Recommended Standard)</option>
              <option value={45}>45 Minutes (Balanced Performance)</option>
              <option value={60}>60 Minutes (Battery Saver Mode)</option>
            </Select>
          </div>

          <div className="rounded-xl border border-primary-lighter bg-primary-lighter/60 p-4 text-xs text-primary-darker">
            <div className="flex items-center gap-2 font-semibold text-primary-darker">
              <ShieldCheckIcon className="h-4 w-4 text-primary-main" />
              <span>Geofencing Boundary Enforcement</span>
            </div>
            <p className="mt-1 text-primary-dark">
              Branch coordinates, GPS radius, and designated Wi-Fi networks can be managed under <strong>Organization &gt; Branches</strong>.
            </p>
          </div>

          <div className="pt-2 flex items-center gap-4">
            <Button
              type="button"
              onClick={handleSaveLocation}
              disabled={savingLocation}
            >
              {savingLocation ? (
                <>
                  <LoaderIcon className="mr-2 h-4 w-4" /> Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>

            {savedLocation && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success-main">
                <CheckIcon className="h-4 w-4" /> Saved successfully
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
