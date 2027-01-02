import { apiClient } from './api';
import type {
  MessageResponse,
  NotificationResponse,
  PaginatedResponse,
  UnreadCountResponse,
} from '../types/api';

export const NOTIFICATIONS_UPDATED_EVENT = 'yogyata:notifications-updated';

function emitNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export const notificationService = {
  list: (params?: { is_read?: boolean; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<NotificationResponse>>('/notifications', { params }),

  getUnreadCount: () => apiClient.get<UnreadCountResponse>('/notifications/unread-count'),

  markRead: async (notificationId: string) => {
    const res = await apiClient.patch<NotificationResponse>(`/notifications/${notificationId}/read`);
    emitNotificationsUpdated();
    return res;
  },

  markAllRead: async () => {
    const res = await apiClient.post<MessageResponse>('/notifications/read-all');
    emitNotificationsUpdated();
    return res;
  },

  remove: async (notificationId: string) => {
    const res = await apiClient.delete<MessageResponse>(`/notifications/${notificationId}`);
    emitNotificationsUpdated();
    return res;
  },
};
