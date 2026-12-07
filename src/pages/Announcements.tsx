import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@platform/auth-sdk';
import api from '@/lib/api';
import { DEPARTMENTS, EMPLOYEES } from '@/lib/endpoints';
import { useHrmsPermissionsContext } from '@/contexts/HrmsPermissionsContext';
import { useHRSettings } from '@/hooks/useHRSettings';
import {
  useAnnouncements,
  useAnnouncementComments,
  useAnnouncementViewers,
  useCreateAnnouncement,
  useCreateAnnouncementComment,
  useDeleteAnnouncement,
  useDeleteAnnouncementComment,
  useMarkAnnouncementViewed,
  useUpdateAnnouncement,
} from '@/hooks/useAnnouncements';
import type { Announcement, AnnouncementComment } from '@/types/announcements';
import { RichTextEditor } from '@/components/RichTextEditor';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Button, ButtonLink, IconButton, Switch } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { SegmentedControl } from '@/components/ui/SegmentedControl/SegmentedControl';
import { Card } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { StateView } from '@/components/ui/StateView';
import { Iconify } from '@/components/Iconify';
import { formatDate, formatDateTime } from '@/utils/formatters';

interface DepartmentOption {
  id: string;
  name: string;
}

interface EmployeeOption {
  id: string;
  first_name: string;
  last_name: string;
  employee_id: string;
  department_name?: string;
}

function addDaysToTodayISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + Math.max(1, days || 30));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function Announcements() {
  const { showToast } = useToast();
  const { id: authUserId } = useUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const permissionsCtx = useHrmsPermissionsContext();
  const hasPermission = permissionsCtx?.hasPermission ?? (() => false);
  const roleName = (permissionsCtx?.roleName ?? '').toLowerCase();
  const isOrgAdmin = roleName === 'org_admin' || roleName === 'admin' || roleName === 'superadmin';

  const canCreate = isOrgAdmin || hasPermission('announcements.create');
  const canEdit = isOrgAdmin || hasPermission('announcements.edit');
  const canDelete = isOrgAdmin || hasPermission('announcements.delete');
  const canManage = canCreate || canEdit || canDelete;

  // HR Settings announcement configuration
  const { data: hrSettings } = useHRSettings();
  const defaultExpireDays = hrSettings?.announcement_expire_days ?? 30;
  const announcementConfig = hrSettings?.announcement_settings ?? {};
  const hideExpiredInEmployeeView = announcementConfig.hide_expired_announcements ?? true;
  const globalDisableComments = announcementConfig.disable_comments ?? false;
  const allowAttachments = announcementConfig.allow_attachments ?? true;

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('active');
  const [audienceFilter, setAudienceFilter] = useState<string>('');

  const effectiveStatusFilter = useMemo(() => {
    if (!canManage && hideExpiredInEmployeeView) {
      return 'active' as const;
    }
    return statusFilter;
  }, [canManage, hideExpiredInEmployeeView, statusFilter]);

  const { data, isLoading, isError, error } = useAnnouncements({
    search: searchTerm || undefined,
    status: effectiveStatusFilter,
    audience_type:
      audienceFilter === 'all' || audienceFilter === 'targeted' ? audienceFilter : undefined,
    page_size: 50,
  });

  const announcements = useMemo(() => data?.results ?? [], [data]);

  const createMutation = useCreateAnnouncement();
  const updateMutation = useUpdateAnnouncement();
  const deleteMutation = useDeleteAnnouncement();
  const markViewedMutation = useMarkAnnouncementViewed();
  const createCommentMutation = useCreateAnnouncementComment();
  const deleteCommentMutation = useDeleteAnnouncementComment();

  // Fetch departments & employees when create/edit is available
  const { data: departmentsList = [] } = useQuery<DepartmentOption[]>({
    queryKey: ['announcement-departments-options'],
    queryFn: async () => {
      const res = await api.get(DEPARTMENTS.LIST, { params: { page_size: 200 } });
      const raw = res.data;
      return Array.isArray(raw) ? raw : Array.isArray(raw?.results) ? raw.results : [];
    },
    enabled: canCreate || canEdit,
    staleTime: 5 * 60 * 1000,
  });

  const { data: employeesList = [] } = useQuery<EmployeeOption[]>({
    queryKey: ['announcement-employees-options'],
    queryFn: async () => {
      const res = await api.get(EMPLOYEES.LIST, { params: { page_size: 300, status: 'active' } });
      const raw = res.data;
      return Array.isArray(raw) ? raw : Array.isArray(raw?.results) ? raw.results : [];
    },
    enabled: canCreate || canEdit,
    staleTime: 5 * 60 * 1000,
  });

  // Create / Edit Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Announcement | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formExpireDate, setFormExpireDate] = useState(() => addDaysToTodayISO(30));
  const [formIsPinned, setFormIsPinned] = useState(false);
  const [formDisableComments, setFormDisableComments] = useState(false);
  const [formSendNotification, setFormSendNotification] = useState(true);
  const [formAudienceType, setFormAudienceType] = useState<'all' | 'targeted'>('all');
  const [formDepartments, setFormDepartments] = useState<string[]>([]);
  const [formEmployees, setFormEmployees] = useState<string[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // View Modal state
  const [viewingItem, setViewingItem] = useState<Announcement | null>(null);
  const [showViewersList, setShowViewersList] = useState(false);
  const [newComment, setNewComment] = useState('');

  // Delete Confirm state
  const [deletingItem, setDeletingItem] = useState<Announcement | null>(null);

  // Viewers & Comments queries for active viewing modal
  const { data: viewers = [], isLoading: viewersLoading } = useAnnouncementViewers(
    viewingItem?.id ?? null,
    !!viewingItem && showViewersList,
  );
  const { data: comments = [], isLoading: commentsLoading } = useAnnouncementComments(
    viewingItem?.id ?? null,
    !!viewingItem,
  );

  // Support deep link /announcements?view=<id>
  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId && announcements.length > 0 && !viewingItem) {
      const matched = announcements.find((a) => a.id === viewId);
      if (matched) {
        handleOpenView(matched);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, announcements]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employeesList;
    return employeesList.filter(
      (e) =>
        `${e.first_name} ${e.last_name}`.toLowerCase().includes(q) ||
        (e.employee_id || '').toLowerCase().includes(q),
    );
  }, [employeesList, empSearch]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormDescription('');
    setFormExpireDate(addDaysToTodayISO(defaultExpireDays));
    setFormIsPinned(false);
    setFormDisableComments(globalDisableComments);
    setFormSendNotification(true);
    setFormAudienceType('all');
    setFormDepartments([]);
    setFormEmployees([]);
    setEmpSearch('');
    setFormFile(null);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: Announcement, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingItem(item);
    setFormTitle(item.title);
    setFormDescription(item.description);
    setFormExpireDate(item.expire_date || addDaysToTodayISO(defaultExpireDays));
    setFormIsPinned(item.is_pinned);
    setFormDisableComments(item.disable_comments);
    setFormSendNotification(item.send_notification);
    setFormAudienceType(item.audience_type);
    setFormDepartments(item.departments || []);
    setFormEmployees(item.employees || []);
    setEmpSearch('');
    setFormFile(null);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenView = (item: Announcement) => {
    setViewingItem(item);
    setShowViewersList(false);
    setNewComment('');
    if (!item.has_viewed) {
      markViewedMutation.mutate(item.id);
    }
  };

  const handleCloseView = () => {
    setViewingItem(null);
    if (searchParams.has('view')) {
      searchParams.delete('view');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const toggleSelection = (id: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Title is required.');
      return;
    }
    const plainDesc = formDescription.replace(/<[^>]*>/g, '').trim();
    if (!plainDesc && !formDescription.trim()) {
      setFormError('Description is required.');
      return;
    }
    if (
      formAudienceType === 'targeted' &&
      formDepartments.length === 0 &&
      formEmployees.length === 0
    ) {
      setFormError('Select at least one department or employee for a targeted announcement.');
      return;
    }
    setFormError(null);

    const payload = {
      title: formTitle.trim(),
      description: formDescription.trim(),
      expire_date: formExpireDate || addDaysToTodayISO(defaultExpireDays),
      is_pinned: formIsPinned,
      disable_comments: formDisableComments,
      send_notification: formSendNotification,
      audience_type: formAudienceType,
      departments: formAudienceType === 'targeted' ? formDepartments : [],
      employees: formAudienceType === 'targeted' ? formEmployees : [],
      attachment: formFile,
    };

    try {
      if (editingItem) {
        await updateMutation.mutateAsync({ id: editingItem.id, payload });
        showToast('Announcement updated successfully.', 'success');
      } else {
        await createMutation.mutateAsync(payload);
        showToast('Announcement published successfully.', 'success');
      }
      setIsFormOpen(false);
    } catch (err: unknown) {
      const msg =
        (err as any)?.response?.data?.detail ||
        (err instanceof Error ? err.message : 'Failed to save announcement.');
      setFormError(msg);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    try {
      await deleteMutation.mutateAsync(deletingItem.id);
      showToast('Announcement deleted.', 'success');
      if (viewingItem?.id === deletingItem.id) {
        handleCloseView();
      }
      setDeletingItem(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete announcement.', 'error');
    }
  };

  const handleTogglePin = async (item: Announcement, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        payload: { is_pinned: !item.is_pinned },
      });
      showToast(item.is_pinned ? 'Announcement unpinned.' : 'Announcement pinned.', 'success');
    } catch {
      showToast('Failed to update pin status.', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingItem || !newComment.trim()) return;
    try {
      await createCommentMutation.mutateAsync({
        id: viewingItem.id,
        comment: newComment.trim(),
      });
      setNewComment('');
    } catch (err: unknown) {
      const msg =
        (err as any)?.response?.data?.detail ||
        (err instanceof Error ? err.message : 'Failed to post comment.');
      showToast(msg, 'error');
    }
  };

  const canDeleteComment = (c: AnnouncementComment): boolean => {
    if (canDelete || canEdit) return true;
    return !!(authUserId && c.author_user_id && c.author_user_id === authUserId);
  };

  const statusSegmentItems = canManage
    ? ([
      { value: 'active', label: 'Active' },
      { value: 'all', label: 'All' },
      { value: 'expired', label: 'Expired' },
    ] as const)
    : ([{ value: 'active', label: 'Active' }] as const);

  return (
    <PageContainer>
      <PageHeader
        title="Announcements"
        subtitle="Company-wide notices, updates, and targeted organizational announcements."
        breadcrumb={
          <span className="inline-flex items-center gap-1.5">
            <span>More</span>
            <Iconify icon="chevron-right" width={14} />
            <span className="font-medium text-ink-primary">Announcements</span>
          </span>
        }
        actions={
          canCreate ? (
            <Button startIcon={<Iconify icon="plus" />} onClick={handleOpenCreate}>
              Create Announcement
            </Button>
          ) : undefined
        }
      />

      {/* Search & Filter Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <SegmentedControl
              items={statusSegmentItems}
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              aria-label="Filter announcements by status"
            />
          )}

          {canManage && (
            <Select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className="w-44"
              aria-label="Filter by audience"
            >
              <option value="">All Audiences</option>
              <option value="all">All Employees</option>
              <option value="targeted">Targeted Groups</option>
            </Select>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search announcements..."
          />
          {searchTerm && (
            <IconButton
              icon="close"
              size="small"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2"
            />
          )}
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary-main border-t-transparent" />
          <span className="ml-3 text-sm text-ink-secondary">Loading announcements...</span>
        </div>
      )}

      {/* Error State */}
      {isError && (
        <div className="rounded-xl border border-error-light bg-error-lighter p-4 text-xs text-error-dark">
          Failed to load announcements. {error instanceof Error ? error.message : 'Please try again.'}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && announcements.length === 0 && (
        <Card>
          <StateView
            icon="announcements"
            title="No announcements found"
            description={
              searchTerm
                ? 'No announcements match your search query. Try adjusting your filters.'
                : 'Published company updates, notices, and important reminders will appear here.'
            }
            action={
              canCreate && (
                <Button startIcon={<Iconify icon="plus" />} onClick={handleOpenCreate}>
                  Create Announcement
                </Button>
              )
            }
          />
        </Card>
      )}

      {/* Announcements Grid */}
      {!isLoading && !isError && announcements.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {announcements.map((item) => (
            <Card
              key={item.id}
              onClick={() => handleOpenView(item)}
              className={`cursor-pointer p-5 transition hover:shadow-md flex flex-col justify-between ${item.is_pinned ? 'border-primary-main/60 ring-1 ring-primary-main/15' : ''
                } ${item.is_expired ? 'opacity-80' : ''}`}
            >
              <div>
                {/* Top badges + action icons */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-divider">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      {item.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary-lighter px-2 py-0.5 text-[11px] font-semibold text-primary-dark">
                          Pinned
                        </span>
                      )}
                      {item.is_expired ? (
                        <span className="inline-flex items-center rounded-full bg-error-lighter px-2 py-0.5 text-[11px] font-semibold text-error-dark">
                          Expired
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-success-lighter px-2 py-0.5 text-[11px] font-semibold text-success-dark">
                          Active
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-full bg-surface-neutral px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                        {item.audience_type === 'all'
                          ? 'All Employees'
                          : `${item.departments_details.length} Depts · ${item.employees_details.length} Staff`}
                      </span>
                      {!item.has_viewed && !item.is_expired && (
                        <span className="inline-flex h-2 w-2 rounded-full bg-info-main" title="Unread" />
                      )}
                    </div>
                    <h3
                      className="text-base font-bold text-ink-primary line-clamp-2"
                      title={item.title}
                    >
                      {item.title}
                    </h3>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      {canEdit && (
                        <IconButton
                          icon="star"
                          size="small"
                          color={item.is_pinned ? 'primary' : 'inherit'}
                          onClick={(e) => handleTogglePin(item, e)}
                          aria-label={item.is_pinned ? 'Unpin Announcement' : 'Pin Announcement'}
                          title={item.is_pinned ? 'Unpin' : 'Pin to top'}
                        />
                      )}
                      {canEdit && (
                        <IconButton
                          icon="pencil"
                          size="small"
                          onClick={(e) => handleOpenEdit(item, e)}
                          aria-label="Edit Announcement"
                        />
                      )}
                      {canDelete && (
                        <IconButton
                          icon="trash"
                          size="small"
                          color="error"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingItem(item);
                          }}
                          aria-label="Delete Announcement"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Body Preview */}
                <div
                  className="mt-3 h-28 overflow-hidden text-xs text-ink-secondary leading-relaxed prose prose-xs max-w-none"
                  dangerouslySetInnerHTML={{ __html: item.description || '' }}
                />
              </div>

              {/* Card Footer */}
              <div className="mt-4 pt-3 border-t border-divider flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                <div className="flex flex-col">
                  <span className="font-medium text-ink-primary">{item.created_by_name}</span>
                  <span className="text-[11px]">
                    Expires: {item.expire_date ? formatDate(item.expire_date) : 'Never'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {item.attachment && (
                    <span className="inline-flex items-center gap-1 text-primary-main" title="Has attachment">
                      <Iconify icon="download" width={14} />
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1" title="Views">
                    <Iconify icon="eye" width={14} />
                    {item.views_count}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Comments">
                    <Iconify icon="feedback" width={14} />
                    {item.comments_count}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ─── MODAL 1: Create / Edit Announcement ───────────────────────────── */}
      {isFormOpen && (
        <Modal
          open
          onClose={() => setIsFormOpen(false)}
          labelledBy="announcement-form-title"
          size="lg"
          closeOnEscape={false}
          closeOnOverlayClick={false}
        >
          <div className="p-6 sm:p-7 min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-divider">
              <h3 id="announcement-form-title" className="text-lg font-bold text-ink-primary">
                {editingItem ? 'Edit Announcement' : 'New Announcement'}
              </h3>
              <IconButton
                icon="close"
                size="small"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close"
              />
            </div>

            {formError && (
              <div className="mt-3 rounded-md border border-error-light bg-error-lighter p-2.5 text-xs text-error-dark">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitForm} className="mt-4 space-y-4">
              {/* Title */}
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-primary">
                  Title <span className="text-error-main">*</span>
                </label>
                <Input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Enter announcement headline..."
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-primary">
                  Message <span className="text-error-main">*</span>
                </label>
                <RichTextEditor
                  value={formDescription}
                  onChange={setFormDescription}
                  placeholder="Write announcement details..."
                  minHeight="180px"
                />
              </div>

              {/* Expire Date + Audience Type */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-ink-primary">
                    Expiration Date
                  </label>
                  <Input
                    type="date"
                    value={formExpireDate}
                    onChange={(e) => setFormExpireDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-ink-primary">
                    Target Audience
                  </label>
                  <Select
                    value={formAudienceType}
                    onChange={(e) =>
                      setFormAudienceType(e.target.value as 'all' | 'targeted')
                    }
                  >
                    <option value="all">All Employees</option>
                    <option value="targeted">Specific Departments / Employees</option>
                  </Select>
                </div>
              </div>

              {/* Targeted Audience Selectors */}
              {formAudienceType === 'targeted' && (
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-divider bg-surface-neutral/40 p-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                      Departments ({formDepartments.length} selected)
                    </label>
                    <div className="max-h-40 overflow-y-auto rounded border border-divider bg-surface-paper p-2 space-y-1">
                      {departmentsList.length === 0 ? (
                        <p className="text-xs text-ink-disabled">No departments found</p>
                      ) : (
                        departmentsList.map((dept) => (
                          <label
                            key={dept.id}
                            className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer rounded px-1.5 py-1 hover:bg-surface-neutral"
                          >
                            <input
                              type="checkbox"
                              checked={formDepartments.includes(dept.id)}
                              onChange={() =>
                                toggleSelection(dept.id, formDepartments, setFormDepartments)
                              }
                              className="h-3.5 w-3.5 rounded border-divider text-primary-main"
                            />
                            <span className="truncate">{dept.name}</span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                      Employees ({formEmployees.length} selected)
                    </label>
                    <Input
                      type="text"
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      placeholder="Filter employees..."
                      inputSize="small"
                      className="mb-1.5"
                    />
                    <div className="max-h-32 overflow-y-auto rounded border border-divider bg-surface-paper p-2 space-y-1">
                      {filteredEmployees.length === 0 ? (
                        <p className="text-xs text-ink-disabled">No matching employees</p>
                      ) : (
                        filteredEmployees.map((emp) => (
                          <label
                            key={emp.id}
                            className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer rounded px-1.5 py-1 hover:bg-surface-neutral"
                          >
                            <input
                              type="checkbox"
                              checked={formEmployees.includes(emp.id)}
                              onChange={() =>
                                toggleSelection(emp.id, formEmployees, setFormEmployees)
                              }
                              className="h-3.5 w-3.5 rounded border-divider text-primary-main"
                            />
                            <span className="truncate">
                              {emp.first_name} {emp.last_name} ({emp.employee_id})
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Toggles */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-divider p-3.5 sm:grid-cols-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-primary">Pin to Top</span>
                  <Switch
                    checked={formIsPinned}
                    onClick={() => setFormIsPinned((v) => !v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-primary">
                    Disable Comments
                    {globalDisableComments && (
                      <span className="block text-[10px] text-warning-dark">Disabled in Settings</span>
                    )}
                  </span>
                  <Switch
                    checked={formDisableComments || globalDisableComments}
                    disabled={globalDisableComments}
                    onClick={() => setFormDisableComments((v) => !v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-primary">Notify Staff</span>
                  <Switch
                    checked={formSendNotification}
                    onClick={() => setFormSendNotification((v) => !v)}
                  />
                </div>
              </div>

              {/* Attachment */}
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-primary">
                  Attachment
                </label>
                {allowAttachments ? (
                  <>
                    <input
                      type="file"
                      onChange={(e) => setFormFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-ink-secondary file:mr-3 file:rounded-md file:border file:border-divider file:bg-surface-paper file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink-primary hover:file:bg-surface-neutral cursor-pointer"
                    />
                    {editingItem?.attachment && !formFile && (
                      <p className="mt-1 text-xs text-primary-main">
                        Current attachment:{' '}
                        <a
                          href={editingItem.attachment}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {editingItem.attachment_name || 'View File'}
                        </a>
                      </p>
                    )}
                  </>
                ) : (
                  <p className="rounded-md bg-surface-neutral px-3 py-2 text-xs text-ink-secondary">
                    Attachments are currently disabled in HR Settings.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-divider">
                <Button
                  type="button"
                  variant="outlined"
                  color="inherit"
                  onClick={() => setIsFormOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingItem
                      ? 'Update Announcement'
                      : 'Publish Announcement'}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {/* ─── MODAL 2: View Announcement Details + Comments + Viewers ───────── */}
      {viewingItem && (
        <Modal
          open
          onClose={handleCloseView}
          labelledBy="announcement-view-title"
          size="lg"
        >
          <div className="p-6 sm:p-7 min-h-0 flex-1 overflow-y-auto space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-divider">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {viewingItem.is_pinned && (
                    <span className="inline-flex items-center rounded-full bg-primary-lighter px-2.5 py-0.5 text-xs font-semibold text-primary-dark">
                      Pinned
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${viewingItem.is_expired
                      ? 'bg-error-lighter text-error-dark'
                      : 'bg-success-lighter text-success-dark'
                      }`}
                  >
                    {viewingItem.is_expired ? 'Expired' : 'Active'}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-surface-neutral px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                    {viewingItem.audience_type_display}
                  </span>
                </div>
                <h2 id="announcement-view-title" className="text-xl font-bold text-ink-primary">
                  {viewingItem.title}
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Published by <span className="font-semibold text-ink-primary">{viewingItem.created_by_name}</span>{' '}
                  on {formatDateTime(viewingItem.created_at)} · Expires{' '}
                  <span className="font-semibold text-ink-primary">
                    {viewingItem.expire_date ? formatDate(viewingItem.expire_date) : 'Never'}
                  </span>
                </p>
              </div>
              <IconButton icon="close" size="small" onClick={handleCloseView} aria-label="Close" />
            </div>

            {/* Targeted Details */}
            {viewingItem.audience_type === 'targeted' && (
              <div className="flex flex-wrap gap-2 text-xs">
                {viewingItem.departments_details.map((d) => (
                  <span
                    key={d.id}
                    className="rounded-md bg-primary-lighter/50 px-2 py-0.5 font-medium text-primary-dark"
                  >
                    Dept: {d.name}
                  </span>
                ))}
                {viewingItem.employees_details.map((e) => (
                  <span
                    key={e.id}
                    className="rounded-md bg-surface-neutral px-2 py-0.5 font-medium text-ink-primary"
                  >
                    {e.full_name}
                  </span>
                ))}
              </div>
            )}

            {/* Body */}
            <div
              className="prose prose-sm max-w-none rounded-lg border border-divider bg-surface-neutral/50 p-5 text-ink-primary leading-relaxed"
              dangerouslySetInnerHTML={{ __html: viewingItem.description || '' }}
            />

            {/* Attachment */}
            {viewingItem.attachment && (
              <div className="flex items-center justify-between rounded-lg border border-primary-light bg-primary-lighter/40 p-3.5">
                <div className="flex items-center gap-2.5 text-xs font-medium text-primary-darker">
                  <Iconify icon="download" width={20} className="text-primary-main" />
                  <span>{viewingItem.attachment_name || 'Announcement Attachment'}</span>
                </div>
                <ButtonLink
                  size="small"
                  href={viewingItem.attachment}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Download
                </ButtonLink>
              </div>
            )}

            {/* Views bar */}
            <div className="rounded-lg border border-divider p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                  <Iconify icon="eye" width={16} />
                  Viewed by {viewingItem.views_count} employee(s)
                </span>
                <Button
                  variant="text"
                  size="small"
                  onClick={() => setShowViewersList((v) => !v)}
                >
                  {showViewersList ? 'Hide Viewers' : 'Show Viewers'}
                </Button>
              </div>

              {showViewersList && (
                <div className="mt-3 max-h-36 overflow-y-auto border-t border-divider pt-2 space-y-1.5">
                  {viewersLoading ? (
                    <p className="text-xs text-ink-secondary">Loading viewers...</p>
                  ) : viewers.length === 0 ? (
                    <p className="text-xs text-ink-disabled">No employee views recorded yet.</p>
                  ) : (
                    viewers.map((v) => (
                      <div key={v.id} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-primary">
                          {v.employee_name}{' '}
                          <span className="text-ink-secondary">
                            ({v.employee_code}
                            {v.department_name ? ` · ${v.department_name}` : ''})
                          </span>
                        </span>
                        <span className="text-[11px] text-ink-disabled">
                          {formatDateTime(v.viewed_at)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Comments Section */}
            <div className="space-y-3 border-t border-divider pt-4">
              <h4 className="text-sm font-semibold text-ink-primary">
                Comments ({comments.length})
              </h4>

              {viewingItem.comments_effectively_disabled ? (
                <div className="rounded-lg bg-surface-neutral px-3.5 py-2.5 text-xs text-ink-secondary">
                  {globalDisableComments
                    ? 'Comments are globally disabled in HR Settings.'
                    : 'Comments are disabled for this announcement.'}
                </div>
              ) : (
                <form onSubmit={handleAddComment} className="space-y-2">
                  <Textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Write a comment or acknowledgment..."
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="small"
                      disabled={!newComment.trim() || createCommentMutation.isPending}
                    >
                      {createCommentMutation.isPending ? 'Posting...' : 'Post Comment'}
                    </Button>
                  </div>
                </form>
              )}

              {commentsLoading ? (
                <p className="text-xs text-ink-secondary">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-ink-disabled">No comments yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-divider bg-surface-paper p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-ink-primary">
                            {c.employee_name}
                          </span>
                          {c.employee_code && (
                            <span className="ml-1.5 text-ink-disabled">({c.employee_code})</span>
                          )}
                          <span className="ml-2 text-[11px] text-ink-disabled">
                            {formatDateTime(c.created_at)}
                          </span>
                        </div>
                        {canDeleteComment(c) && (
                          <IconButton
                            icon="trash"
                            size="small"
                            color="error"
                            onClick={() =>
                              deleteCommentMutation.mutate({
                                announcementId: viewingItem.id,
                                commentId: c.id,
                              })
                            }
                            aria-label="Delete comment"
                          />
                        )}
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-ink-primary">{c.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outlined" color="inherit" size="small" onClick={handleCloseView}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── MODAL 3: Delete Confirmation ──────────────────────────────────── */}
      {deletingItem && (
        <Modal
          open
          onClose={() => setDeletingItem(null)}
          labelledBy="announcement-delete-title"
          size="sm"
        >
          <div className="p-6">
            <h3 id="announcement-delete-title" className="text-base font-bold text-ink-primary">
              Delete Announcement
            </h3>
            <p className="mt-2 text-xs text-ink-secondary">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-ink-primary">{deletingItem.title}</span>? This
              action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                onClick={() => setDeletingItem(null)}
              >
                Cancel
              </Button>
              <Button
                color="error"
                size="small"
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </PageContainer>
  );
}
