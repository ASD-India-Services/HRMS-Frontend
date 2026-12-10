export interface AnnouncementSettingsConfig {
  disable_comments?: boolean;
  hide_expired_announcements?: boolean;
  show_on_dashboard?: boolean;
  allow_attachments?: boolean;
}

export interface AnnouncementDepartmentMini {
  id: string;
  name: string;
}

export interface AnnouncementEmployeeMini {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  employee_id: string;
  email: string;
  department_name?: string;
  profile_picture?: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  expire_date: string | null;
  is_expired: boolean;
  is_pinned: boolean;
  disable_comments: boolean;
  comments_effectively_disabled: boolean;
  send_notification: boolean;
  audience_type: 'all' | 'targeted';
  audience_type_display: string;
  departments: string[];
  departments_details: AnnouncementDepartmentMini[];
  employees: string[];
  employees_details: AnnouncementEmployeeMini[];
  attachment: string | null;
  attachment_name: string | null;
  created_by: string | null;
  created_by_user_id: string | null;
  created_by_name: string;
  views_count: number;
  comments_count: number;
  has_viewed: boolean;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementComment {
  id: string;
  announcement: string;
  employee: string | null;
  employee_name: string;
  employee_code: string;
  employee_avatar: string | null;
  author_name: string;
  author_user_id: string | null;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementViewer {
  id: string;
  employee: string;
  employee_name: string;
  employee_code: string;
  department_name: string;
  viewed_at: string;
}

export interface CreateAnnouncementPayload {
  title: string;
  description: string;
  expire_date?: string | null;
  is_pinned?: boolean;
  disable_comments?: boolean;
  send_notification?: boolean;
  audience_type?: 'all' | 'targeted';
  departments?: string[];
  employees?: string[];
  attachment?: File | null;
}

export type UpdateAnnouncementPayload = Partial<CreateAnnouncementPayload>;

export interface AnnouncementQueryParams {
  search?: string;
  status?: 'active' | 'expired' | 'all';
  audience_type?: 'all' | 'targeted';
  pinned?: boolean;
  page?: number;
  page_size?: number;
}
