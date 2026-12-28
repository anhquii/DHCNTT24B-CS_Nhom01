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

  logout: () => request<void>('/auth/logout', { method: 'POST' }),
};
