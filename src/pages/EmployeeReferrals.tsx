import { useMemo, useState } from 'react';
import { createCrudHooks } from '@/hooks/useCrud';
import { DataTable, FilterBar, Pagination, useFilterSync } from '@/components/DataTable';
import { CreateButton, EditButton, DeleteButton } from '@/components/ActionButton';
import { CrudModal } from '@/components/CrudModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import api from '@/lib/api';
import type { ColumnDef, FilterConfig } from '@/types/datatable';
import type { FieldConfig } from '@/components/CrudModal';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { ButtonLink } from '@/components/ui/Button';
import { Iconify } from '@/components/Iconify';

function getSafeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

const ENDPOINT = '/api/v1/recruitment/referrals/';
const crud = createCrudHooks<Record<string, unknown>>({
  queryKey: 'employee-referrals',
  endpoints: { list: ENDPOINT, create: ENDPOINT, detail: (id) => `${ENDPOINT}${id}/`, update: (id) => `${ENDPOINT}${id}/`, delete: (id) => `${ENDPOINT}${id}/` },
});

const columns: ColumnDef<Record<string, unknown>>[] = [
  {
    key: 'referring_employee_name',
    header: 'Referring Employee',
    sortable: true,
    render: (_val, row) =>
      (row.referring_employee_name as string) ||
      (row.referring_employee as string) ||
      '—',
  },
  { key: 'candidate_name', header: 'Candidate', sortable: true },
  {
    key: 'job_opening_title',
    header: 'Job Opening',
    sortable: true,
    render: (_val, row) =>
      (row.job_opening_title as string) ||
      (row.job_opening as string) ||
      '—',
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (val) => {
      const status = String(val || '').toLowerCase();
      const colors: Record<string, string> = {
        pending: 'bg-warning-lighter text-warning-dark',
        in_progress: 'bg-primary-lighter text-primary-dark',
        accepted: 'bg-success-lighter text-success-dark',
        rejected: 'bg-error-lighter text-error-dark',
      };
      const badgeClass = colors[status] || 'bg-surface-neutral text-ink-primary';
      return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${badgeClass}`}>
          {String(val || '').replace('_', ' ')}
        </span>
      );
    },
  },
  {
    key: 'reward_amount',
    header: 'Reward Amount',
    sortable: true,
    render: (val) => (val != null && val !== '' ? `$${val}` : '—'),
  },
  {
    key: 'resume_link',
    header: 'Resume Link',
    sortable: false,
    render: (val) => {
      const safeHref = getSafeExternalUrl(val);
      if (!safeHref) return '—';
      return (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary-main hover:underline"
        >
          View Resume <Iconify icon="external" width={14} />
        </a>
      );
    },
  },
  {
    key: 'pipeline_link',
    header: 'Hiring Pipeline',
    render: () => (
      <ButtonLink
        variant="text"
        size="small"
        href="/recruitment/candidates"
        title="View in Recruitment Candidates Pipeline"
        endIcon={<Iconify icon="arrow-right" />}
      >
        View in Pipeline
      </ButtonLink>
    ),
  },
];

const filters: FilterConfig[] = [
  { key: 'search', label: 'Search...', type: 'search', debounceMs: 300 },
];

const createFields: FieldConfig[] = [
  {
    key: 'referring_employee',
    label: 'Referrer',
    type: 'select',
    required: true,
    optionsEndpoint: '/api/v1/employees/',
    optionsLabelKey: 'full_name',
  },
  { key: 'candidate_name', label: 'Candidate Name', type: 'text', required: true, placeholder: 'Candidate full name' },
  { key: 'candidate_email', label: 'Candidate Email', type: 'text', required: true, placeholder: 'Candidate email address' },
  {
    key: 'job_opening',
    label: 'Job Opening',
    type: 'select',
    required: true,
    optionsEndpoint: '/api/v1/recruitment/job-openings/?status=open',
    optionsLabelKey: 'title',
  },
  {
    key: 'resume_link',
    label: 'Resume Link',
    type: 'url',
    required: true,
    placeholder: 'https://drive.google.com/...',
  },
  { key: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Additional notes' },
];

function extractFieldErrors(err: unknown): Record<string, string> | undefined {
  const data = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (!data || typeof data !== 'object') return undefined;
  const result: Record<string, string> = {};
  Object.entries(data).forEach(([k, v]) => {
    if (Array.isArray(v) && v.length > 0) result[k] = String(v[0]);
    else if (typeof v === 'string') result[k] = v;
  });
  return Object.keys(result).length > 0 ? result : undefined;
}

export default function EmployeeReferrals() {
  const [showCreate, setShowCreate] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string> | undefined>();
  const [editRecord, setEditRecord] = useState<Record<string, unknown> | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string> | undefined>();
  const [editLoading, setEditLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { filterValues, setFilter, clearFilters, page, pageSize, setPage, setPageSize } = useFilterSync({ filters });
  const params = useMemo(() => { const p: Record<string, string | number> = { page, page_size: pageSize }; Object.entries(filterValues).forEach(([k, v]) => { if (v) p[k] = v; }); return p; }, [filterValues, page, pageSize]);
  const queryResult = crud.useList(params);
  const createMutation = crud.useCreate();
  const deleteMutation = crud.useDelete();


  const columnsWithActions: ColumnDef<Record<string, unknown>>[] = [
    ...columns,
    {
      key: 'id',
      header: 'Actions',
      sortable: false,
      render: (_value: unknown, row: Record<string, unknown>) => (
        <div className="flex items-center gap-1">
          <EditButton permission="referrals.edit" label="Edit" size="sm" onClick={() => { setEditErrors(undefined); setEditRecord(row); }} />
          <DeleteButton permission="referrals.delete" label="Delete" size="sm" onClick={() => setDeleteId(row.id as string)} />
        </div>
      ),
    },
  ];

  const handleCreate = (data: Record<string, unknown>) => {
    setCreateErrors(undefined);
    createMutation.mutate(data, {
      onSuccess: () => setShowCreate(false),
      onError: (err) => setCreateErrors(extractFieldErrors(err)),
    });
  };

  const handleEdit = async (data: Record<string, unknown>) => {
    if (!editRecord) return;
    setEditLoading(true);
    setEditErrors(undefined);
    try {
      await api.patch(`/api/v1/recruitment/referrals/${editRecord.id}/`, data);
      setEditRecord(null);
      queryResult.refetch();
    } catch (err) {
      setEditErrors(extractFieldErrors(err));
    } finally {
      setEditLoading(false);
    }
  };


  return (
    <PageContainer>
      <PageHeader title="Employee Referrals" subtitle="Track employee referral submissions" actions={<CreateButton permission="referrals.create" label="Create Referral" onClick={() => { setCreateErrors(undefined); setShowCreate(true); }} />} />
      <FilterBar filters={filters} values={filterValues} onChange={setFilter} onClearAll={clearFilters} />
      <DataTable queryResult={queryResult} columns={columnsWithActions} />
      {queryResult.data && queryResult.data.count > 0 && <Pagination page={page} pageSize={pageSize} totalCount={queryResult.data.count} onPageChange={setPage} onPageSizeChange={setPageSize} />}

      <CrudModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Employee Referral"
        fields={createFields}
        onSubmit={handleCreate}
        isLoading={createMutation.isPending}
        apiErrors={createErrors}
      />

      {/* Edit Modal */}
      <CrudModal
        isOpen={!!editRecord}
        onClose={() => setEditRecord(null)}
        title="Edit"
        fields={createFields}
        initialValues={editRecord ?? undefined}
        onSubmit={handleEdit}
        isLoading={editLoading}
        apiErrors={editErrors}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            deleteMutation.mutate(deleteId, {
              onSuccess: () => setDeleteId(null),
            });
          }
        }}
        title="Delete Record"
        message="Are you sure you want to delete this record? This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
