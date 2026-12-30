import { apiClient, clearAuthTokens, getRefreshToken, setAuthTokens } from './api';
import type {
  MessageResponse,
  RegisterRequest,
  TokenResponse,
  UserResponse,
} from '../types/api';

export const authService = {
  async login(email: string, password: string): Promise<TokenResponse> {
    const data = await apiClient.post<TokenResponse>(
      '/auth/login',
      { email: email.trim().toLowerCase(), password },
      { skipAuth: true, skipRefresh: true },
    );
    setAuthTokens(data.access_token, data.refresh_token);
    return data;
  },

  register(payload: RegisterRequest): Promise<UserResponse> {
    return apiClient.post<UserResponse>('/auth/register', payload, {
      skipAuth: true,
      skipRefresh: true,
    });
  },

  getMe(): Promise<UserResponse> {
    return apiClient.get<UserResponse>('/auth/me');
  },

  async logout(): Promise<void> {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post<MessageResponse>(
          '/auth/logout',
          { refresh_token: refreshToken },
          { skipRefresh: true },
        );
      }
    } catch {
      // Clear local tokens even if token is already expired or server unreachable
    } finally {
      clearAuthTokens();
    }
  },

  changePassword(current_password: string, new_password: string): Promise<MessageResponse> {
    return apiClient.post<MessageResponse>('/auth/change-password', {
      current_password,
      new_password,
    });
  },
};
