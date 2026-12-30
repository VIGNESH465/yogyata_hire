import { apiClient } from './api';
import type {
  MessageResponse,
  NotificationResponse,
  PaginatedResponse,
  UnreadCountResponse,
} from '../types/api';

export const notificationService = {
  list: (params?: { is_read?: boolean; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<NotificationResponse>>('/notifications', { params }),

  getUnreadCount: () => apiClient.get<UnreadCountResponse>('/notifications/unread-count'),

  markRead: (notificationId: string) =>
    apiClient.patch<NotificationResponse>(`/notifications/${notificationId}/read`),

  markAllRead: () => apiClient.post<MessageResponse>('/notifications/read-all'),

  remove: (notificationId: string) =>
    apiClient.delete<MessageResponse>(`/notifications/${notificationId}`),
};
