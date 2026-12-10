/**
 * Employee Directory page with search, filters, and a paginated employee table.
 */

import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEmployees } from '@/hooks/useEmployees';
import { useDefaultPaginationSize } from '@/hooks/useHRSettings';
import { HRMSTable } from '@/components/DataTable/HRMSTable';
import { EmployeeFilters } from './components/EmployeeFilters';
import { TableSkeleton, ErrorState } from '@/components/Skeleton';
import { EmptyState } from '@/components/EmptyState';
import { CreateButton } from '@/components/ActionButton';
import { BulkActions } from '@/components/BulkActions';
import type { EmploymentStatus, EmploymentType } from '@/types/employee';
import api from '@/lib/api';
import { ExpandableSearch } from '@/components/ui/ExpandableSearch';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/DataTable';
import { formatDate } from '@/utils/formatters';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';
import { Button } from '@/components/ui/Button';
import { Iconify } from '@/components/Iconify';
import { Can } from '@/components/Can';
import { ImportFromCRMModal } from './components/ImportFromCRMModal';


const statusStyles: Record<string, string> = {
  active: 'bg-success-lighter text-success-dark',
  on_notice: 'bg-warning-lighter text-warning-dark',
  terminated: 'bg-error-lighter text-error-dark',
  retired: 'bg-surface-neutral text-ink-primary',
};

const statusLabels: Record<string, string> = {
  active: 'Active',
  on_notice: 'On Notice',
  terminated: 'Terminated',
  retired: 'Retired',
};

const employmentTypeLabels: Record<string, string> = {
  permanent: 'Permanent',
  contract: 'Contract',
  intern: 'Intern',
  probation: 'Probation',
  freelance: 'Freelance',
};

export function EmployeeDirectory() {
  const { canAccessFeature } = useHrmsPermissionsContext();
  const canViewDetailed = canAccessFeature('default_employee_detailed_view');
  const defaultPageSize = useDefaultPaginationSize();
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<EmploymentStatus | ''>('');
  const [department, setDepartment] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType | ''>('');
  const [page, setPage] = useState(1);

  // Fetch departments from API for filter dropdown
  const { data: departmentsData } = useQuery<{ id: string; name: string }[]>({
    queryKey: ['departments', 'filter-options'],
    queryFn: () =>
      api.get('/api/v1/departments/').then((r) => {
        const data = r.data;
        return Array.isArray(data) ? data : data.results ?? [];
      }),
    staleTime: 5 * 60 * 1000,
  });
  const departments = departmentsData ?? [];
  const [importCrmOpen, setImportCrmOpen] = useState(false);

  // Debounce search input
  const debounceTimeout = useMemo(() => {
    let timer: ReturnType<typeof setTimeout>;
    return (value: string) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setDebouncedSearch(value);
        setPage(1);
      }, 300);
    };
  }, []);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    debounceTimeout(value);
  };

  const navigate = useNavigate();

  const { data, isLoading, isError, error, isFetching, refetch } = useEmployees({
    search: debouncedSearch || undefined,
    status: status || undefined,
    department: department || undefined,
    employment_type: employmentType || undefined,
    page,
    page_size: pageSize,
  });

  const handleStatusChange = (value: EmploymentStatus | '') => {
    setStatus(value);
    setPage(1);
  };

  const handleDepartmentChange = (value: string) => {
    setDepartment(value);
    setPage(1);
  };

  const handleEmploymentTypeChange = (value: EmploymentType | '') => {
    setEmploymentType(value);
    setPage(1);
  };

  return (
    <PageContainer>
      <ImportFromCRMModal
        open={importCrmOpen}
        onClose={() => setImportCrmOpen(false)}
        departments={departments}
      />
      <PageHeader
        title="Employee Directory"
        subtitle="Browse and search employees across your organization"
        actions={
          <>
            <BulkActions
              exportEndpoint="/api/v1/employees/export/"
              importEndpoint="/api/v1/employees/import/"
              csvHeaders="employee_id,first_name,last_name,email,phone,department,designation,employment_type,date_of_joining,status"
              exportFilename="employees_export.csv"
              exportPermission="employees.view"
              importPermission="employees.create"
              onImportSuccess={() => queryClient.invalidateQueries({ queryKey: ['employees'] })}
              templateActionSlot
            />
            <Can permissions={['employees.create']}>
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon="user" width={18} />}
                onClick={() => setImportCrmOpen(true)}
              >
                Import from CRM
              </Button>
            </Can>
            <CreateButton
              label="Add Employee"
              onClick={() => navigate('/employees/new')}
              permission="employees.create"
            />
            <div data-template-action-slot="true" className="flex items-center" />
          </>
        }
      />

      {/* Search and Filters */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <EmployeeFilters
          status={status}
          department={department}
          employmentType={employmentType}
          onStatusChange={handleStatusChange}
          onDepartmentChange={handleDepartmentChange}
          onEmploymentTypeChange={handleEmploymentTypeChange}
          departments={departments}
        />
        <div className="flex items-center gap-2">
          <ExpandableSearch
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search employees..."
            aria-label="Search employees"
          />
          <div data-table-action-slot="true" className="flex shrink-0 items-center gap-2" />
        </div>
      </div>

      {/* Results count */}
      {data && (
        <p className="mb-4 text-sm text-ink-secondary">
          {data.count} employee{data.count !== 1 ? 's' : ''} found
          {isFetching && <span className="ml-2 text-primary-main">Updating...</span>}
        </p>
      )}

      {/* Loading State */}
      {isLoading && <TableSkeleton columns={9} rows={6} />}

      {/* Error State */}
      {isError && <ErrorState onRetry={refetch} />}

      {/* Empty State */}
      {data && data.results.length === 0 && (
        <Card>
          <EmptyState
            module="employees"
            ctaPermission="employees.create"
            onCtaClick={() => navigate('/employees/new')}
          />
        </Card>
      )}

      {/* Employee Table */}
      {data && data.results.length > 0 && (
        <Card className="overflow-x-auto">
          <HRMSTable className="min-w-full divide-y divide-divider">
            <thead className="bg-surface-neutral">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Employee</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Employee ID</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Department</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Designation</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Employment Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Branch</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Date Joined</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-ink-secondary">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-ink-secondary">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider bg-surface-paper">
              {data.results.map((employee) => {
                const employeeName = employee.full_name || `${employee.first_name} ${employee.last_name}`.trim();
                const branchName = (employee as typeof employee & { branch_name?: string }).branch_name;
                return (
                  <tr key={employee.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink-primary">
                      {canViewDetailed ? (
                        <Link to={`/employees/${employee.id}`} className="hover:text-primary-main">
                          {employeeName || '—'}
                        </Link>
                      ) : (
                        <span>{employeeName || '—'}</span>
                      )}
                      {employee.email && <p className="mt-0.5 text-xs font-normal text-ink-secondary">{employee.email}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{employee.employee_id || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{employee.department?.name || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{employee.designation?.title || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{employmentTypeLabels[employee.employment_type] || employee.employment_type || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{branchName || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-ink-primary">{employee.date_of_joining ? formatDate(employee.date_of_joining) : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[employee.status] || 'bg-surface-neutral text-ink-primary'}`}>
                        {statusLabels[employee.status] || employee.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                      {canViewDetailed ? (
                        <Link to={`/employees/${employee.id}`} className="font-medium text-primary-main hover:text-primary-dark">View</Link>
                      ) : (
                        <span className="text-xs text-ink-disabled">Restricted</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </HRMSTable>
        </Card>
      )}

      {/* Pagination */}
      {data && data.count > 0 && (
        <div className="mt-6">
          <Pagination
            page={page}
            pageSize={pageSize}
            totalCount={data.count}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}
    </PageContainer>
  );
}
