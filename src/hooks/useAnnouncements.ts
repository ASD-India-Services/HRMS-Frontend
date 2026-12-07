import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import api from '@/lib/api';
import { ANNOUNCEMENTS } from '@/lib/endpoints';
import type {
  Announcement,
  AnnouncementComment,
  AnnouncementQueryParams,
  AnnouncementViewer,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from '@/types/announcements';

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

function buildAnnouncementFormData(payload: Partial<CreateAnnouncementPayload>): FormData {
  const formData = new FormData();
  if (payload.title !== undefined) formData.append('title', payload.title);
  if (payload.description !== undefined) formData.append('description', payload.description);
  if (payload.expire_date !== undefined && payload.expire_date !== null && payload.expire_date !== '') {
    formData.append('expire_date', payload.expire_date);
  }
  if (payload.is_pinned !== undefined) {
    formData.append('is_pinned', String(payload.is_pinned));
  }
  if (payload.disable_comments !== undefined) {
    formData.append('disable_comments', String(payload.disable_comments));
  }
  if (payload.send_notification !== undefined) {
    formData.append('send_notification', String(payload.send_notification));
  }
  if (payload.audience_type !== undefined) {
    formData.append('audience_type', payload.audience_type);
  }
  if (payload.departments !== undefined) {
    formData.append('departments', JSON.stringify(payload.departments));
  }
  if (payload.employees !== undefined) {
    formData.append('employees', JSON.stringify(payload.employees));
  }
  if (payload.attachment) {
    formData.append('attachment', payload.attachment);
  }
  return formData;
}

export function useAnnouncements(params?: AnnouncementQueryParams) {
  return useQuery({
    queryKey: ['announcements', params],
    queryFn: async () => {
      const cleanParams: Record<string, string | number | boolean> = {};
      if (params?.search) cleanParams.search = params.search;
      if (params?.status) cleanParams.status = params.status;
      if (params?.audience_type) cleanParams.audience_type = params.audience_type;
      if (params?.pinned !== undefined) cleanParams.pinned = String(params.pinned);
      if (params?.page) cleanParams.page = params.page;
      if (params?.page_size) cleanParams.page_size = params.page_size;

      const res = await api.get<PaginatedResponse<Announcement> | Announcement[]>(ANNOUNCEMENTS.LIST, {
        params: cleanParams,
      });
      if (Array.isArray(res.data)) {
        return { results: res.data, count: res.data.length };
      }
      const data = res.data as PaginatedResponse<Announcement>;
      return {
        results: Array.isArray(data?.results) ? data.results : [],
        count: data?.count ?? 0,
        next: data?.next ?? null,
        previous: data?.previous ?? null,
      };
    },
    placeholderData: keepPreviousData,
  });
}

export function useAnnouncement(id: string | null) {
  return useQuery({
    queryKey: ['announcement', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await api.get<Announcement>(ANNOUNCEMENTS.DETAIL(id));
      return res.data;
    },
    enabled: !!id,
  });
}

export function useAnnouncementViewers(id: string | null, enabled = false) {
  return useQuery({
    queryKey: ['announcement-viewers', id],
    queryFn: async () => {
      if (!id) return [];
      const res = await api.get<AnnouncementViewer[]>(ANNOUNCEMENTS.VIEWERS(id));
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: !!id && enabled,
  });
}

export function useAnnouncementComments(id: string | null, enabled = false) {
  return useQuery({
    queryKey: ['announcement-comments', id],
    queryFn: async () => {
      if (!id) return [];
      const res = await api.get<AnnouncementComment[]>(ANNOUNCEMENTS.COMMENTS(id));
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: !!id && enabled,
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAnnouncementPayload) => {
      const formData = buildAnnouncementFormData(payload);
      const res = await api.post<Announcement>(ANNOUNCEMENTS.CREATE, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: UpdateAnnouncementPayload }) => {
      const formData = buildAnnouncementFormData(payload);
      const res = await api.patch<Announcement>(ANNOUNCEMENTS.UPDATE(id), formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['announcement', variables.id] });
    },
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(ANNOUNCEMENTS.DELETE(id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
  });
}

export function useMarkAnnouncementViewed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post<{ viewed: boolean; views_count: number }>(
        ANNOUNCEMENTS.MARK_VIEWED(id),
      );
      return res.data;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['announcement-viewers', id] });
    },
  });
}

export function useCreateAnnouncementComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment: string }) => {
      const res = await api.post<AnnouncementComment>(ANNOUNCEMENTS.COMMENTS(id), { comment });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['announcement-comments', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
  });
}

export function useDeleteAnnouncementComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ announcementId, commentId }: { announcementId: string; commentId: string }) => {
      await api.delete(ANNOUNCEMENTS.DELETE_COMMENT(announcementId, commentId));
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['announcement-comments', variables.announcementId] });
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
  });
}
