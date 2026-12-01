/**
 * Filter controls for the Employee Directory: status, department, employment type dropdowns.
 */

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { EmploymentStatus, EmploymentType } from '@/types/employee';
import { Iconify } from '@/components/Iconify';

interface FilterOption {
  value: string;
  label: string;
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
  widthClass,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  widthClass: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${widthClass}`}>
      <button
        type="button"
        className="flex h-9 w-full items-center gap-1.5 rounded-md border border-divider bg-white px-2 text-left text-xs text-ink-primary hover:bg-surface-neutral focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-main"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selectedOption.label}`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}
      >
        <span className="shrink-0 font-medium">{label}:</span>
        <span className="min-w-0 flex-1 truncate">{selectedOption.label}</span>
        <Iconify icon="chevron-down" width={14} className={`shrink-0 text-ink-disabled transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={`${label} options`}
          className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full min-w-max overflow-y-auto rounded-lg border border-divider bg-white p-1 shadow-z4"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-4 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-primary-lighter ${option.value === value ? 'bg-primary-lighter font-medium text-primary-darker' : 'text-ink-primary'}`}
            >
              <span>{option.label}</span>
              {option.value === value && <Iconify icon="check" width={14} className="text-primary-main" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface EmployeeFiltersProps {
  status: EmploymentStatus | '';
  department: string;
  employmentType: EmploymentType | '';
  onStatusChange: (value: EmploymentStatus | '') => void;
  onDepartmentChange: (value: string) => void;
  onEmploymentTypeChange: (value: EmploymentType | '') => void;
  departments: { id: string; name: string }[];
}

export function EmployeeFilters({
  status,
  department,
  employmentType,
  onStatusChange,
  onDepartmentChange,
  onEmploymentTypeChange,
  departments,
}: EmployeeFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterDropdown
        label="Status"
        value={status}
        widthClass="w-[136px]"
        onChange={(value) => onStatusChange(value as EmploymentStatus | '')}
        options={[
          { value: '', label: 'All' },
          { value: 'active', label: 'Active' },
          { value: 'on_notice', label: 'On Notice' },
          { value: 'terminated', label: 'Terminated' },
          { value: 'retired', label: 'Retired' },
        ]}
      />
      <FilterDropdown
        label="Department"
        value={department}
        widthClass="w-[164px]"
        onChange={onDepartmentChange}
        options={[
          { value: '', label: 'All' },
          ...departments.map((dept) => ({ value: dept.id, label: dept.name })),
        ]}
      />
      <FilterDropdown
        label="Types"
        value={employmentType}
        widthClass="w-[128px]"
        onChange={(value) => onEmploymentTypeChange(value as EmploymentType | '')}
        options={[
          { value: '', label: 'All' },
          { value: 'permanent', label: 'Permanent' },
          { value: 'contract', label: 'Contract' },
          { value: 'intern', label: 'Intern' },
          { value: 'probation', label: 'Probation' },
          { value: 'freelance', label: 'Freelance' },
        ]}
      />
    </div>
  );
}
