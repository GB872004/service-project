import { api, request } from '../../api/client';

export type ProjectStatus = 'draft' | 'active' | 'completed' | 'cancelled';

export interface Project {
  id: string;
  title: string;
  description: string;
  budget: number;
  deadline: string | null;
  status: ProjectStatus;
  clientId: string;
  freelancerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ProjectStatus | '';
  mine?: boolean;
}

export interface CreateProjectBody {
  title: string;
  description?: string;
  budget: number;
  deadline?: string;
}

export interface UpdateProjectBody {
  title?: string;
  description?: string;
  budget?: number;
  deadline?: string;
  status?: ProjectStatus;
}

export const projectsApi = {
  list(params: ListProjectsParams = {}) {
    const q = new URLSearchParams();
    q.set('page', String(params.page ?? 1));
    q.set('limit', String(params.limit ?? 10));
    if (params.search?.trim()) q.set('search', params.search.trim());
    if (params.status) q.set('status', params.status);
    if (params.mine) q.set('mine', 'true');
    return request<Project[]>(`/projects?${q.toString()}`);
  },
  get: (id: string) => api<Project>(`/projects/${id}`),
  create: (body: CreateProjectBody) => api<Project>('/projects', { method: 'POST', body }),
  update: (id: string, body: UpdateProjectBody) => api<Project>(`/projects/${id}`, { method: 'PATCH', body }),
  assignFreelancer: (id: string, freelancerId: string) =>
    api<Project>(`/projects/${id}/assign-freelancer`, { method: 'PATCH', body: { freelancerId } }),
  remove: (id: string) => api<{ deleted: boolean; id: string }>(`/projects/${id}`, { method: 'DELETE' }),
};
