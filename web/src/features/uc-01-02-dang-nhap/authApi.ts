import { request } from '../../lib/client';
import { mapUser, type BackendAuthUserDto } from '../../lib/mappers';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../../lib/types';

interface BackendAuthResponse {
  accessToken: string;
  expiresAt: string;
  user: BackendAuthUserDto;
}

export const authApi = {
  register: async (body: RegisterRequest): Promise<AuthResponse> => {
    const res = await request<BackendAuthResponse>('/auth/register', {
      method: 'POST',
      json: {
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        password: body.password,
      },
    });
    return {
      accessToken: res.accessToken,
      expiresAtUtc: res.expiresAt,
      user: mapUser(res.user),
    };
  },

  login: async (body: LoginRequest): Promise<AuthResponse> => {
    const res = await request<BackendAuthResponse>('/auth/login', {
      method: 'POST',
      json: {
        identifier: body.username,
        password: body.password,
      },
    });
    return {
      accessToken: res.accessToken,
      expiresAtUtc: res.expiresAt,
      user: mapUser(res.user),
    };
  },

  me: async () => mapUser(await request<BackendAuthUserDto>('/auth/me')),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      json: { email },
    }),

  resetPassword: (email: string, otp: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      json: { email, otp, newPassword },
    }),
};
