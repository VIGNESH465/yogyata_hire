import { apiClient } from './api';
import type {
  AssessmentAssignmentStatus,
  AssessmentRecruiterResponse,
  AssignmentCandidateResponse,
  AssignmentRecruiterResponse,
  MessageResponse,
  PaginatedResponse,
  QuestionRecruiterResponse,
  QuestionType,
} from '../types/api';

export const assessmentService = {
  // Recruiter
  autoGenerate: (payload: {
    job_id: string;
    job_title?: string;
    difficulty?: 'entry' | 'intermediate' | 'senior';
    question_count?: number;
    duration_minutes?: number;
    passing_score?: number;
    assign_to_shortlisted?: boolean;
  }) =>
    apiClient.post<{
      assessment: AssessmentRecruiterResponse;
      provider: string;
      model_name: string;
      assigned_count: number;
    }>('/assessments/auto-generate', payload),

  create: (payload: {
    job_id: string;
    title: string;
    description?: string;
    instructions?: string;
    duration_minutes?: number;
    passing_score?: number;
    deadline?: string;
    is_published?: boolean;
  }) => apiClient.post<AssessmentRecruiterResponse>('/assessments', payload),

  listRecruiter: (params?: {
    job_id?: string;
    is_published?: boolean;
    page?: number;
    page_size?: number;
  }) =>
    apiClient.get<PaginatedResponse<AssessmentRecruiterResponse>>('/assessments/manage', {
      params,
    }),

  getRecruiter: (assessmentId: string) =>
    apiClient.get<AssessmentRecruiterResponse>(`/assessments/manage/${assessmentId}`),

  update: (
    assessmentId: string,
    payload: {
      title?: string;
      description?: string;
      instructions?: string;
      duration_minutes?: number;
      passing_score?: number;
      deadline?: string;
      is_published?: boolean;
    },
  ) => apiClient.patch<AssessmentRecruiterResponse>(`/assessments/manage/${assessmentId}`, payload),

  remove: (assessmentId: string) =>
    apiClient.delete<MessageResponse>(`/assessments/manage/${assessmentId}`),

  addQuestion: (
    assessmentId: string,
    payload: {
      question_type: QuestionType;
      prompt: string;
      options?: string[];
      correct_answers?: string[];
      points: number;
      order_index: number;
      explanation?: string;
    },
  ) =>
    apiClient.post<QuestionRecruiterResponse>(
      `/assessments/manage/${assessmentId}/questions`,
      payload,
    ),

  deleteQuestion: (assessmentId: string, questionId: string) =>
    apiClient.delete<MessageResponse>(
      `/assessments/manage/${assessmentId}/questions/${questionId}`,
    ),

  assign: (assessmentId: string, application_id: string, deadline?: string) =>
    apiClient.post<AssignmentRecruiterResponse>(`/assessments/manage/${assessmentId}/assign`, {
      application_id,
      deadline: deadline || undefined,
    }),

  listResults: (
    assessmentId: string,
    params?: { status?: AssessmentAssignmentStatus; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<AssignmentRecruiterResponse>>(
      `/assessments/manage/${assessmentId}/results`,
      { params },
    ),

  gradeAssignment: (
    assignmentId: string,
    grades: {
      question_id: string;
      points_awarded: number;
      is_correct?: boolean;
      grader_feedback?: string;
    }[],
  ) =>
    apiClient.patch<AssignmentRecruiterResponse>(
      `/assessments/assignments/${assignmentId}/grade`,
      { grades },
    ),

  // Candidate
  listMyAssignments: (params?: {
    status?: AssessmentAssignmentStatus;
    page?: number;
    page_size?: number;
  }) =>
    apiClient.get<PaginatedResponse<AssignmentCandidateResponse>>('/assessments/my-assignments', {
      params,
    }),

  getMyAssignment: (assignmentId: string) =>
    apiClient.get<AssignmentCandidateResponse>(`/assessments/my-assignments/${assignmentId}`),

  startAssignment: (assignmentId: string) =>
    apiClient.post<AssignmentCandidateResponse>(
      `/assessments/my-assignments/${assignmentId}/start`,
    ),

  submitAssignment: (
    assignmentId: string,
    answers: { question_id: string; selected_options?: string[]; text_answer?: string }[],
  ) =>
    apiClient.post<AssignmentCandidateResponse>(
      `/assessments/my-assignments/${assignmentId}/submit`,
      { answers },
    ),
};
