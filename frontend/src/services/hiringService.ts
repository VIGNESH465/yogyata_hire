import { apiClient } from './api';
import type {
  CandidateReviewPacketResponse,
  HiringDecisionCandidateResponse,
  HiringDecisionResponse,
  HiringDecisionType,
  PaginatedResponse,
  PipelineSummaryResponse,
} from '../types/api';

export const hiringService = {
  getReviewPacket: (applicationId: string) =>
    apiClient.get<CandidateReviewPacketResponse>(`/hiring/applications/${applicationId}/review`),

  recordDecision: (
    applicationId: string,
    payload: {
      decision: HiringDecisionType;
      reason?: string;
      feedback?: string;
      internal_notes?: string;
    },
  ) =>
    apiClient.post<HiringDecisionResponse>(
      `/hiring/applications/${applicationId}/decisions`,
      payload,
    ),

  listApplicationDecisions: (
    applicationId: string,
    params?: { decision?: HiringDecisionType; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<HiringDecisionResponse>>(
      `/hiring/applications/${applicationId}/decisions`,
      { params },
    ),

  listJobDecisions: (
    jobId: string,
    params?: { decision?: HiringDecisionType; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<HiringDecisionResponse>>(`/hiring/jobs/${jobId}/decisions`, {
      params,
    }),

  getPipelineSummary: (jobId: string) =>
    apiClient.get<PipelineSummaryResponse>(`/hiring/jobs/${jobId}/pipeline-summary`),

  listMyApplicationDecisions: (
    applicationId: string,
    params?: { page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<HiringDecisionCandidateResponse>>(
      `/hiring/my-applications/${applicationId}/decisions`,
      { params },
    ),
};
