import { api } from '../../api/client';
import { Role } from '../../auth/AuthContext';

export interface AuthUserProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'suspended';
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUserProfile;
}

export const authApi = {
  signup: (body: { email: string; password: string; name: string; role: 'client' | 'freelancer' }) =>
    api<AuthResponse>('/auth/signup', { method: 'POST', body }),

  login: (body: { email: string; password: string }) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body }),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api<{ accessToken: string; refreshToken: string }>('/auth/change-password', {
      method: 'POST',
      body,
    }),
};
