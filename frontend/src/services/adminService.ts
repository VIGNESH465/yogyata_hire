import { apiClient } from './api';
import type {
  AccountStatus,
  AdminRecruiterItem,
  AdminSummaryResponse,
  AdminUserResponse,
  BackendUserRole,
  PaginatedResponse,
  RecruiterApprovalStatus,
  RecruiterDecisionResponse,
} from '../types/api';

export const adminService = {
  getSummary: () => apiClient.get<AdminSummaryResponse>('/admin/summary'),

  listPendingRecruiters: () =>
    apiClient.get<AdminRecruiterItem[]>('/admin/recruiters/pending'),

  listRecruiters: (params?: {
    approval_status?: RecruiterApprovalStatus;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<AdminRecruiterItem>>('/admin/recruiters', { params }),

  approveRecruiter: (userId: string, review_note?: string) =>
    apiClient.patch<RecruiterDecisionResponse>(`/admin/recruiters/${userId}/approve`, {
      review_note: review_note?.trim() || undefined,
    }),

  rejectRecruiter: (userId: string, review_note?: string) =>
    apiClient.patch<RecruiterDecisionResponse>(`/admin/recruiters/${userId}/reject`, {
      review_note: review_note?.trim() || undefined,
    }),

  listUsers: (params?: {
    role?: BackendUserRole;
    account_status?: AccountStatus;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<AdminUserResponse>>('/admin/users', { params }),

  updateUserStatus: (userId: string, account_status: AccountStatus) =>
    apiClient.patch<AdminUserResponse>(`/admin/users/${userId}/status`, { account_status }),
};
