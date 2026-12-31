import { apiClient } from './api';
import type {
  PipelineATSCheckResponse,
  PipelineCandidateResponse,
  PipelineRecruiterDecisionPayload,
  PipelineRecruiterResponse,
  PipelineTabSwitchResponse,
} from '../types/pipeline';

export const pipelineService = {
  checkResumeATS(payload: { resume_id?: string; job_id?: string }): Promise<PipelineATSCheckResponse> {
    return apiClient.post<PipelineATSCheckResponse>('/pipeline/ats-check', payload);
  },

  getCandidatePipeline(applicationId: string): Promise<PipelineCandidateResponse> {
    return apiClient.get<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}`);
  },

  rescreenApplication(applicationId: string): Promise<PipelineCandidateResponse> {
    return apiClient.post<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}/rescreen`);
  },

  startAssessment(applicationId: string): Promise<PipelineCandidateResponse> {
    return apiClient.post<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}/assessment/start`);
  },

  submitAssessment(
    applicationId: string,
    answers: { question_id: string; selected_answer: string }[],
    autoSubmittedReason?: string,
  ): Promise<PipelineCandidateResponse> {
    return apiClient.post<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}/assessment/submit`, {
      answers,
      auto_submitted_reason: autoSubmittedReason,
    });
  },

  startDebugRound(applicationId: string): Promise<PipelineCandidateResponse> {
    return apiClient.post<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}/debug/start`);
  },

  submitDebugRound(
    applicationId: string,
    code: string,
    autoSubmittedReason?: string,
  ): Promise<PipelineCandidateResponse> {
    return apiClient.post<PipelineCandidateResponse>(`/pipeline/applications/${applicationId}/debug/submit`, {
      code,
      auto_submitted_reason: autoSubmittedReason,
    });
  },

  reportTabSwitch(applicationId: string, stage: 'assessment' | 'debug'): Promise<PipelineTabSwitchResponse> {
    return apiClient.post<PipelineTabSwitchResponse>(`/pipeline/applications/${applicationId}/tab-switch`, { stage });
  },

  listRecruiterPipelines(): Promise<PipelineRecruiterResponse[]> {
    return apiClient.get<PipelineRecruiterResponse[]>('/pipeline/recruiter/summary');
  },

  getRecruiterPipeline(applicationId: string): Promise<PipelineRecruiterResponse | null> {
    return apiClient.get<PipelineRecruiterResponse | null>(`/pipeline/recruiter/applications/${applicationId}`);
  },

  decideCandidate(
    applicationId: string,
    payload: PipelineRecruiterDecisionPayload,
  ): Promise<PipelineRecruiterResponse> {
    return apiClient.post<PipelineRecruiterResponse>(
      `/pipeline/recruiter/applications/${applicationId}/decision`,
      payload,
    );
  },
};
