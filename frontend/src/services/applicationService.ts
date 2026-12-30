import { apiClient } from './api';
import type {
  ApplicationDetailResponse,
  ApplicationResponse,
  ApplicationStatusApi,
  PaginatedResponse,
} from '../types/api';

export const applicationService = {
  apply: (payload: { job_id: string; resume_id?: string; cover_letter?: string }) =>
    apiClient.post<ApplicationDetailResponse>('/applications', payload),

  listMyApplications: (params?: {
    status?: ApplicationStatusApi;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<ApplicationResponse>>('/applications/me', { params }),

  listJobApplicants: (
    jobId: string,
    params?: {
      status?: ApplicationStatusApi;
      screened_only?: boolean;
      page?: number;
      page_size?: number;
    },
  ) =>
    apiClient.get<PaginatedResponse<ApplicationResponse>>(
      `/applications/jobs/${jobId}/applicants`,
      { params },
    ),

  updateResume: (applicationId: string, resume_id: string) =>
    apiClient.patch<ApplicationDetailResponse>(`/applications/${applicationId}/resume`, {
      resume_id,
    }),

  getApplication: (applicationId: string) =>
    apiClient.get<ApplicationDetailResponse>(`/applications/${applicationId}`),

  withdraw: (applicationId: string, note?: string) =>
    apiClient.post<ApplicationDetailResponse>(`/applications/${applicationId}/withdraw`, {
      note: note?.trim() || undefined,
    }),

  updateStatus: (applicationId: string, status: ApplicationStatusApi, note?: string) =>
    apiClient.patch<ApplicationDetailResponse>(`/applications/${applicationId}/status`, {
      status,
      note: note?.trim() || undefined,
    }),
};
