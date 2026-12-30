import { apiClient } from './api';
import type {
  AIProcessingStatus,
  CandidateScreeningResponse,
  PaginatedResponse,
  ResumeScreeningResponse,
  ScreeningConfigStatusResponse,
} from '../types/api';

export const screeningService = {
  getProviderStatus: () => apiClient.get<ScreeningConfigStatusResponse>('/screening/status'),

  runScreening: (applicationId: string) =>
    apiClient.post<ResumeScreeningResponse>(`/screening/applications/${applicationId}/run`),

  listApplicationScreenings: (
    applicationId: string,
    params?: { status?: AIProcessingStatus; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<ResumeScreeningResponse>>(
      `/screening/applications/${applicationId}`,
      { params },
    ),

  listJobScreenings: (
    jobId: string,
    params?: { status?: AIProcessingStatus; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<ResumeScreeningResponse>>(`/screening/jobs/${jobId}`, {
      params,
    }),

  getMyApplicationScreenings: (applicationId: string, params?: { page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<CandidateScreeningResponse>>(
      `/screening/my-applications/${applicationId}`,
      { params },
    ),
};
