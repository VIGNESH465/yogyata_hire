import { apiClient } from './api';
import type {
  AchievementItem,
  CandidateFullProfileResponse,
  CandidateProjectItem,
  EducationItem,
  ExperienceItem,
  MessageResponse,
  RecruiterFullProfileResponse,
  ResumeResponse,
  SkillItem,
  SkillProficiency,
} from '../types/api';

export const profileService = {
  getCandidateProfile: () =>
    apiClient.get<CandidateFullProfileResponse>('/profiles/candidate/me'),

  updateCandidateProfile: (payload: {
    full_name?: string;
    headline?: string;
    phone?: string;
    location?: string;
    bio?: string;
    linkedin_url?: string;
    github_url?: string;
    portfolio_url?: string;
  }) => apiClient.patch<CandidateFullProfileResponse>('/profiles/candidate/me', payload),

  addEducation: (payload: {
    institution: string;
    degree: string;
    field_of_study?: string;
    start_date?: string;
    end_date?: string;
    is_current?: boolean;
    grade?: string;
    description?: string;
  }) => apiClient.post<EducationItem>('/profiles/candidate/me/educations', payload),

  deleteEducation: (id: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/educations/${id}`),

  addSkill: (payload: {
    name: string;
    proficiency: SkillProficiency;
    years_of_experience?: number;
  }) => apiClient.post<SkillItem>('/profiles/candidate/me/skills', payload),

  deleteSkill: (id: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/skills/${id}`),

  addExperience: (payload: {
    company_name: string;
    job_title: string;
    location?: string;
    start_date: string;
    end_date?: string;
    is_current?: boolean;
    description?: string;
  }) => apiClient.post<ExperienceItem>('/profiles/candidate/me/experiences', payload),

  deleteExperience: (id: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/experiences/${id}`),

  addProject: (payload: {
    title: string;
    description?: string;
    tech_stack?: string[];
    project_url?: string;
    repo_url?: string;
    start_date?: string;
    end_date?: string;
  }) => apiClient.post<CandidateProjectItem>('/profiles/candidate/me/projects', payload),

  deleteProject: (id: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/projects/${id}`),

  addAchievement: (payload: {
    title: string;
    issuer?: string;
    achieved_date?: string;
    description?: string;
  }) => apiClient.post<AchievementItem>('/profiles/candidate/me/achievements', payload),

  deleteAchievement: (id: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/achievements/${id}`),

  listResumes: () => apiClient.get<ResumeResponse[]>('/profiles/candidate/me/resumes'),

  uploadResume: (file: File, setPrimary = true) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('set_primary', String(setPrimary));
    return apiClient.upload<ResumeResponse>('/profiles/candidate/me/resumes', fd);
  },

  setPrimaryResume: (resumeId: string) =>
    apiClient.patch<ResumeResponse>(`/profiles/candidate/me/resumes/${resumeId}/primary`),

  deleteResume: (resumeId: string) =>
    apiClient.delete<MessageResponse>(`/profiles/candidate/me/resumes/${resumeId}`),

  downloadResume: (resumeId: string, filename = 'resume.pdf') =>
    apiClient.download(`/profiles/resumes/${resumeId}/download`, filename),

  getRecruiterProfile: () =>
    apiClient.get<RecruiterFullProfileResponse>('/profiles/recruiter/me'),

  updateRecruiterProfile: (payload: {
    full_name?: string;
    company_name?: string;
    job_title?: string;
    phone?: string;
    company_description?: string;
    industry?: string;
    company_website?: string;
    company_size?: string;
    company_location?: string;
    contact_email?: string;
    contact_phone?: string;
  }) => apiClient.patch<RecruiterFullProfileResponse>('/profiles/recruiter/me', payload),
};
