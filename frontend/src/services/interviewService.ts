import { apiClient } from './api';
import type {
  InterviewCandidateResponse,
  InterviewDifficulty,
  InterviewRecruiterResponse,
  InterviewStatus,
  PaginatedResponse,
} from '../types/api';

export const interviewService = {
  // Recruiter / Admin
  create: (payload: {
    application_id: string;
    difficulty: InterviewDifficulty;
    focus_areas: string[];
    question_count: number;
    duration_minutes: number;
  }) => apiClient.post<InterviewRecruiterResponse>('/interviews', payload),

  listRecruiter: (params?: {
    job_id?: string;
    application_id?: string;
    status?: InterviewStatus;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<InterviewRecruiterResponse>>('/interviews/manage', { params }),

  getRecruiter: (sessionId: string) =>
    apiClient.get<InterviewRecruiterResponse>(`/interviews/manage/${sessionId}`),

  updateNotes: (sessionId: string, recruiter_notes: string) =>
    apiClient.patch<InterviewRecruiterResponse>(`/interviews/manage/${sessionId}/notes`, {
      recruiter_notes,
    }),

  // Candidate
  listMySessions: (params?: { status?: InterviewStatus; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<InterviewCandidateResponse>>('/interviews/my-sessions', {
      params,
    }),

  getMySession: (sessionId: string) =>
    apiClient.get<InterviewCandidateResponse>(`/interviews/my-sessions/${sessionId}`),

  startSession: (sessionId: string) =>
    apiClient.post<InterviewCandidateResponse>(`/interviews/my-sessions/${sessionId}/start`),

  submitAnswer: (sessionId: string, question_id: string, answer: string) =>
    apiClient.post<InterviewCandidateResponse>(`/interviews/my-sessions/${sessionId}/answers`, {
      question_id,
      answer,
    }),

  completeSession: (sessionId: string) =>
    apiClient.post<InterviewCandidateResponse>(`/interviews/my-sessions/${sessionId}/complete`),
};
