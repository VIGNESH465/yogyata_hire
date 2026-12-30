import { apiClient } from './api';
import type {
  EmploymentType,
  JobCreateRequest,
  JobResponse,
  JobStatusApi,
  MessageResponse,
  PaginatedResponse,
} from '../types/api';

export const jobService = {
  listPublicJobs: (params?: {
    search?: string;
    location?: string;
    is_remote?: boolean;
    skill?: string;
    employment_type?: EmploymentType;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<JobResponse>>('/jobs', { params, skipAuth: true }),

  listMyJobs: (params?: { status?: JobStatusApi; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<JobResponse>>('/jobs/mine', { params }),

  getJob: (jobId: string) => apiClient.get<JobResponse>(`/jobs/${jobId}`),

  createJob: (payload: JobCreateRequest) => apiClient.post<JobResponse>('/jobs', payload),

  updateJob: (jobId: string, payload: Partial<Omit<JobCreateRequest, 'publish_immediately'>>) =>
    apiClient.patch<JobResponse>(`/jobs/${jobId}`, payload),

  publishJob: (jobId: string) => apiClient.post<JobResponse>(`/jobs/${jobId}/publish`),

  closeJob: (jobId: string) => apiClient.post<JobResponse>(`/jobs/${jobId}/close`),

  archiveJob: (jobId: string) => apiClient.post<JobResponse>(`/jobs/${jobId}/archive`),

  deleteJob: (jobId: string) => apiClient.delete<MessageResponse>(`/jobs/${jobId}`),
};
