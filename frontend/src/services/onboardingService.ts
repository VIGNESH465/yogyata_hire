import { apiClient } from './api';
import type {
  MessageResponse,
  OnboardingRecordResponse,
  OnboardingStatusApi,
  OnboardingTaskResponse,
  OnboardingTaskStatusApi,
  PaginatedResponse,
} from '../types/api';

export const onboardingService = {
  createForOffer: (offerId: string) =>
    apiClient.post<OnboardingRecordResponse>(`/onboarding/offers/${offerId}`),

  listRecruiter: (params?: { status?: OnboardingStatusApi; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<OnboardingRecordResponse>>('/onboarding/manage', { params }),

  listMyOnboardings: (params?: {
    status?: OnboardingStatusApi;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<OnboardingRecordResponse>>('/onboarding/me', { params }),

  getRecord: (onboardingId: string) =>
    apiClient.get<OnboardingRecordResponse>(`/onboarding/${onboardingId}`),

  addTask: (
    onboardingId: string,
    payload: {
      title: string;
      description?: string;
      category?: string;
      is_required?: boolean;
      due_date?: string;
      order_index?: number;
    },
  ) => apiClient.post<OnboardingTaskResponse>(`/onboarding/${onboardingId}/tasks`, payload),

  updateTaskRecruiter: (
    onboardingId: string,
    taskId: string,
    payload: {
      title?: string;
      description?: string;
      category?: string;
      is_required?: boolean;
      due_date?: string;
      order_index?: number;
      status?: OnboardingTaskStatusApi;
    },
  ) =>
    apiClient.patch<OnboardingTaskResponse>(
      `/onboarding/${onboardingId}/tasks/${taskId}`,
      payload,
    ),

  deleteTask: (onboardingId: string, taskId: string) =>
    apiClient.delete<MessageResponse>(`/onboarding/${onboardingId}/tasks/${taskId}`),

  updateTaskCandidate: (
    onboardingId: string,
    taskId: string,
    payload: { status: OnboardingTaskStatusApi; candidate_notes?: string },
  ) =>
    apiClient.patch<OnboardingTaskResponse>(
      `/onboarding/${onboardingId}/tasks/${taskId}/status`,
      payload,
    ),
};
