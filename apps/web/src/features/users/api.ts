import { api, request } from '../../api/client';
import { Role } from '../../auth/AuthContext';

export type UserStatus = 'active' | 'suspended';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  bio: string | null;
  skills: string[];
  hourlyRate: number | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  role: Role;
  status: UserStatus;
  bio: string | null;
  skills: string[];
  hourlyRate: number | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AdminUserStats {
  total: number;
  active: number;
  suspended: number;
  byRole: { admin: number; client: number; freelancer: number };
  joinedLast7Days: number;
}

export interface UpdateProfileBody {
  name?: string;
  bio?: string | null;
  skills?: string[];
  hourlyRate?: number | null;
  avatarUrl?: string | null;
}

export const usersApi = {
  getMe: () => api<UserProfile>('/users/me'),

  updateMe: (body: UpdateProfileBody) =>
    api<UserProfile>('/users/me', { method: 'PATCH', body }),

  getById: (id: string) => api<PublicUserProfile>(`/users/${id}`),

  listFreelancers: (params: { page?: number; search?: string; skill?: string } = {}) => {
    const qs = new URLSearchParams({ page: String(params.page ?? 1), limit: '20' });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.skill?.trim()) qs.set('skill', params.skill.trim());
    return request<PublicUserProfile[]>(`/users/freelancers?${qs.toString()}`);
  },

  adminStats: () => api<AdminUserStats>('/users/admin/stats'),

  adminList: (params: { page: number; role?: string; status?: string; search?: string }) => {
    const qs = new URLSearchParams({ page: String(params.page), limit: '20' });
    if (params.role) qs.set('role', params.role);
    if (params.status) qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    return request<UserProfile[]>(`/users/admin/users?${qs.toString()}`);
  },

  adminUpdateRole: (id: string, role: Role) =>
    api<UserProfile>(`/users/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),

  adminUpdateStatus: (id: string, status: UserStatus) =>
    api<UserProfile>(`/users/admin/users/${id}/status`, { method: 'PATCH', body: { status } }),
};
