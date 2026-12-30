import { apiClient } from './api';
import type {
  CriterionScoreResult,
  EvaluationCriterion,
  MessageResponse,
  PaginatedResponse,
  ProjectAssignmentResponse,
  ProjectAssignmentStatus,
  ProjectCandidateAssignmentResponse,
  ProjectEvaluationResponse,
  ProjectSubmissionResponse,
} from '../types/api';

export const projectService = {
  // Recruiter
  autoGenerate: (payload: {
    job_id: string;
    job_title?: string;
    difficulty?: 'entry' | 'intermediate' | 'senior';
    assign_to_shortlisted?: boolean;
  }) =>
    apiClient.post<{
      project: ProjectAssignmentResponse;
      provider: string;
      model_name: string;
      assigned_count: number;
    }>('/projects/auto-generate', payload),

  create: (payload: {
    job_id: string;
    title: string;
    description: string;
    requirements?: string;
    evaluation_criteria?: EvaluationCriterion[];
    deadline?: string;
    max_file_size_mb?: number;
    is_published?: boolean;
  }) => apiClient.post<ProjectAssignmentResponse>('/projects', payload),

  listRecruiter: (params?: {
    job_id?: string;
    is_published?: boolean;
    page?: number;
    page_size?: number;
  }) =>
    apiClient.get<PaginatedResponse<ProjectAssignmentResponse>>('/projects/manage', { params }),

  update: (
    projectId: string,
    payload: {
      title?: string;
      description?: string;
      requirements?: string;
      evaluation_criteria?: EvaluationCriterion[];
      deadline?: string;
      max_file_size_mb?: number;
      is_published?: boolean;
    },
  ) => apiClient.patch<ProjectAssignmentResponse>(`/projects/manage/${projectId}`, payload),

  remove: (projectId: string) => apiClient.delete<MessageResponse>(`/projects/manage/${projectId}`),

  assign: (projectId: string, application_id: string, deadline?: string) =>
    apiClient.post<ProjectCandidateAssignmentResponse>(`/projects/manage/${projectId}/assign`, {
      application_id,
      deadline: deadline || undefined,
    }),

  listSubmissions: (
    projectId: string,
    params?: { status?: ProjectAssignmentStatus; page?: number; page_size?: number },
  ) =>
    apiClient.get<PaginatedResponse<ProjectCandidateAssignmentResponse>>(
      `/projects/manage/${projectId}/submissions`,
      { params },
    ),

  downloadSubmission: (submissionId: string, filename = 'project.zip') =>
    apiClient.download(`/projects/submissions/${submissionId}/download`, filename),

  runAIEvaluation: (submissionId: string) =>
    apiClient.post<ProjectEvaluationResponse>(`/projects/submissions/${submissionId}/evaluate`),

  createManualEvaluation: (
    submissionId: string,
    payload: {
      overall_score: number;
      criteria_scores: CriterionScoreResult[];
      strengths: string[];
      weaknesses: string[];
      recommendations: string[];
      summary: string;
    },
  ) =>
    apiClient.post<ProjectEvaluationResponse>(
      `/projects/submissions/${submissionId}/evaluations/manual`,
      payload,
    ),

  listEvaluations: (submissionId: string, params?: { page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<ProjectEvaluationResponse>>(
      `/projects/submissions/${submissionId}/evaluations`,
      { params },
    ),

  // Candidate
  listMyAssignments: (params?: {
    status?: ProjectAssignmentStatus;
    page?: number;
    page_size?: number;
  }) =>
    apiClient.get<PaginatedResponse<ProjectCandidateAssignmentResponse>>(
      '/projects/my-assignments',
      { params },
    ),

  submit: (
    candidateAssignmentId: string,
    payload: { file?: File; notes?: string; repo_url?: string },
  ) => {
    const fd = new FormData();
    if (payload.file) fd.append('file', payload.file);
    if (payload.notes?.trim()) fd.append('notes', payload.notes.trim());
    if (payload.repo_url?.trim()) fd.append('repo_url', payload.repo_url.trim());
    return apiClient.upload<ProjectSubmissionResponse>(
      `/projects/my-assignments/${candidateAssignmentId}/submit`,
      fd,
    );
  },
};
