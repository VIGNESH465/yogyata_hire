export type BackendUserRole = 'candidate' | 'recruiter' | 'admin';
export type AccountStatus = 'active' | 'inactive' | 'suspended';
export type RecruiterApprovalStatus = 'pending' | 'approved' | 'rejected';
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'internship' | 'freelance';
export type JobStatusApi = 'draft' | 'published' | 'closed' | 'archived';
export type ApplicationStatusApi =
  | 'applied'
  | 'screening'
  | 'shortlisted'
  | 'assessment'
  | 'project_evaluation'
  | 'selected'
  | 'rejected'
  | 'withdrawn';
export type SkillProficiency = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type ExtractionStatus = 'completed' | 'partial' | 'failed';
export type AIProcessingStatus = 'completed' | 'failed';
export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'short_answer';
export type AssessmentAssignmentStatus = 'assigned' | 'in_progress' | 'submitted' | 'evaluated' | 'expired';
export type ProjectAssignmentStatus = 'assigned' | 'submitted' | 'evaluated' | 'late';
export type ProjectSubmissionStatus = 'submitted' | 'evaluated' | 'rejected_archive';
export type ProjectEvaluationSource = 'ai' | 'manual';
export type InterviewDifficulty = 'entry' | 'intermediate' | 'senior';
export type InterviewStatus = 'assigned' | 'in_progress' | 'completed';
export type HiringDecisionType = 'shortlist' | 'move_to_assessment' | 'move_to_project' | 'select' | 'reject' | 'hold';
export type OfferStatusApi = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired' | 'withdrawn';
export type OnboardingStatusApi = 'pending' | 'in_progress' | 'completed';
export type OnboardingTaskStatusApi = 'pending' | 'in_progress' | 'completed';

export interface MessageResponse {
  message: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// --- Auth ---
export interface CandidateProfileSummaryApi {
  id: string;
  headline: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecruiterProfileSummaryApi {
  id: string;
  company_name: string;
  job_title: string | null;
  phone: string | null;
  approval_status: RecruiterApprovalStatus;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserResponse {
  id: string;
  email: string;
  full_name: string;
  role: BackendUserRole;
  account_status: AccountStatus;
  approval_status: RecruiterApprovalStatus | null;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  candidate_profile: CandidateProfileSummaryApi | null;
  recruiter_profile: RecruiterProfileSummaryApi | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserResponse;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  role: 'candidate' | 'recruiter';
  headline?: string;
  location?: string;
  bio?: string;
  phone?: string;
  company_name?: string;
  job_title?: string;
}

// --- Admin ---
export interface AdminSummaryResponse {
  total_users: number;
  candidates_count: number;
  recruiters_count: number;
  admins_count: number;
  active_users_count: number;
  suspended_users_count: number;
  pending_recruiters_count: number;
  approved_recruiters_count: number;
  rejected_recruiters_count: number;
  total_jobs_count: number;
  published_jobs_count: number;
  total_applications_count: number;
}

export interface AdminRecruiterItem {
  user_id: string;
  email: string;
  full_name: string;
  account_status: AccountStatus;
  company_name: string;
  job_title: string | null;
  phone: string | null;
  approval_status: RecruiterApprovalStatus;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export interface RecruiterDecisionResponse {
  user_id: string;
  email: string;
  full_name: string;
  company_name: string;
  approval_status: RecruiterApprovalStatus;
  reviewed_by_user_id: string | null;
  reviewed_at: string | null;
  review_note: string | null;
}

export interface AdminUserResponse {
  id: string;
  email: string;
  full_name: string;
  role: BackendUserRole;
  account_status: AccountStatus;
  approval_status: RecruiterApprovalStatus | null;
  company_name: string | null;
  last_login_at: string | null;
  created_at: string;
}

// --- Profiles & Resumes ---
export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field_of_study: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  grade: string | null;
  description: string | null;
}

export interface SkillItem {
  id: string;
  name: string;
  proficiency: SkillProficiency;
  years_of_experience: number | null;
}

export interface ExperienceItem {
  id: string;
  company_name: string;
  job_title: string;
  location: string | null;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
}

export interface CandidateProjectItem {
  id: string;
  title: string;
  description: string | null;
  tech_stack: string[];
  project_url: string | null;
  repo_url: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface AchievementItem {
  id: string;
  title: string;
  issuer: string | null;
  achieved_date: string | null;
  description: string | null;
}

export interface ResumeResponse {
  id: string;
  original_filename: string;
  content_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  is_primary: boolean;
  extraction_status: ExtractionStatus;
  created_at: string;
  updated_at: string;
}

export interface CandidateFullProfileResponse {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  headline: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  educations: EducationItem[];
  skills: SkillItem[];
  experiences: ExperienceItem[];
  projects: CandidateProjectItem[];
  achievements: AchievementItem[];
  resumes: ResumeResponse[];
  created_at: string;
  updated_at: string;
}

export interface RecruiterFullProfileResponse {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  company_name: string;
  job_title: string | null;
  phone: string | null;
  company_description: string | null;
  industry: string | null;
  company_website: string | null;
  company_size: string | null;
  company_location: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  approval_status: RecruiterApprovalStatus;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

// --- Jobs ---
export interface JobResponse {
  id: string;
  recruiter_user_id: string;
  recruiter_profile_id: string;
  company_name: string | null;
  company_location: string | null;
  company_industry: string | null;
  title: string;
  description: string;
  responsibilities: string | null;
  requirements: string | null;
  location: string;
  is_remote: boolean;
  employment_type: EmploymentType;
  experience_min_years: number | null;
  experience_max_years: number | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  required_skills: string[];
  preferred_skills: string[];
  education_requirement: string | null;
  openings_count: number;
  application_deadline: string | null;
  status: JobStatusApi;
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobCreateRequest {
  title: string;
  description: string;
  responsibilities?: string;
  requirements?: string;
  location: string;
  is_remote?: boolean;
  employment_type: EmploymentType;
  experience_min_years?: number;
  experience_max_years?: number;
  salary_min?: number;
  salary_max?: number;
  salary_currency?: string;
  required_skills?: string[];
  preferred_skills?: string[];
  education_requirement?: string;
  openings_count?: number;
  application_deadline?: string;
  publish_immediately?: boolean;
}

// --- Applications ---
export interface ApplicationStatusHistoryItem {
  id: string;
  from_status: string | null;
  to_status: string;
  changed_by_user_id: string | null;
  note: string | null;
  created_at: string;
}

export interface ApplicationResponse {
  id: string;
  job_id: string;
  job_title: string | null;
  company_name: string | null;
  candidate_user_id: string;
  candidate_name: string | null;
  candidate_email: string | null;
  resume_id: string | null;
  cover_letter: string | null;
  status: ApplicationStatusApi;
  applied_at: string;
  withdrawn_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationDetailResponse extends ApplicationResponse {
  status_history: ApplicationStatusHistoryItem[];
}

// --- Screening ---
export interface ScreeningConfigStatusResponse {
  provider: string;
  configured: boolean;
  provider_type: string;
  message: string;
}

export interface ResumeScreeningResponse {
  id: string;
  application_id: string;
  job_id: string;
  candidate_user_id: string;
  resume_id: string | null;
  triggered_by_user_id: string | null;
  provider: string;
  model_name: string | null;
  status: AIProcessingStatus;
  overall_score: number | null;
  skills_score: number | null;
  experience_score: number | null;
  education_score: number | null;
  matching_skills: string[];
  missing_skills: string[];
  extracted_data: Record<string, unknown>;
  score_breakdown: Record<string, unknown>;
  recommendation_summary: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface CandidateScreeningResponse {
  id: string;
  application_id: string;
  job_id: string;
  status: AIProcessingStatus;
  matching_skills: string[];
  missing_skills: string[];
  data_completeness: string | null;
  missing_information_notes: string[];
  recommendation_summary: string | null;
  created_at: string;
}

// --- Assessments ---
export interface QuestionRecruiterResponse {
  id: string;
  assessment_id: string;
  question_type: QuestionType;
  prompt: string;
  options: string[] | null;
  correct_answers: string[] | null;
  points: number;
  order_index: number;
  explanation: string | null;
}

export interface QuestionCandidateResponse {
  id: string;
  assessment_id: string;
  question_type: QuestionType;
  prompt: string;
  options: string[] | null;
  points: number;
  order_index: number;
}

export interface AssessmentRecruiterResponse {
  id: string;
  job_id: string;
  created_by_user_id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  duration_minutes: number | null;
  passing_score: number;
  deadline: string | null;
  is_published: boolean;
  questions: QuestionRecruiterResponse[];
  created_at: string;
  updated_at: string;
}

export interface AnswerRecruiterResponse {
  id: string;
  question_id: string;
  selected_options: string[] | null;
  text_answer: string | null;
  is_correct: boolean | null;
  points_awarded: number | null;
  grader_feedback: string | null;
}

export interface AnswerCandidateResponse {
  id: string;
  question_id: string;
  selected_options: string[] | null;
  text_answer: string | null;
  points_awarded: number | null;
  grader_feedback: string | null;
}

export interface AssignmentCandidateResponse {
  id: string;
  assessment_id: string;
  application_id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  duration_minutes: number | null;
  passing_score: number;
  status: AssessmentAssignmentStatus;
  deadline: string | null;
  started_at: string | null;
  submitted_at: string | null;
  evaluated_at: string | null;
  total_score: number | null;
  max_score: number | null;
  percentage: number | null;
  passed: boolean | null;
  questions: QuestionCandidateResponse[];
  answers: AnswerCandidateResponse[];
}

export interface AssignmentRecruiterResponse {
  id: string;
  assessment_id: string;
  assessment_title: string;
  application_id: string;
  candidate_user_id: string;
  candidate_name: string | null;
  candidate_email: string | null;
  status: AssessmentAssignmentStatus;
  deadline: string | null;
  started_at: string | null;
  submitted_at: string | null;
  evaluated_at: string | null;
  auto_score: number | null;
  manual_score: number | null;
  total_score: number | null;
  max_score: number | null;
  percentage: number | null;
  passed: boolean | null;
  answers: AnswerRecruiterResponse[];
  created_at: string;
  updated_at: string;
}

// --- Projects ---
export interface EvaluationCriterion {
  criterion: string;
  description?: string | null;
  max_points: number;
}

export interface ProjectAssignmentResponse {
  id: string;
  job_id: string;
  created_by_user_id: string;
  title: string;
  description: string;
  requirements: string | null;
  evaluation_criteria: EvaluationCriterion[];
  deadline: string | null;
  max_file_size_mb: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectSubmissionResponse {
  id: string;
  candidate_assignment_id: string;
  candidate_user_id: string;
  original_filename: string | null;
  content_type: string | null;
  file_size_bytes: number | null;
  sha256_hash: string | null;
  notes: string | null;
  repo_url: string | null;
  archive_manifest: Record<string, unknown>;
  status: ProjectSubmissionStatus;
  submitted_at: string;
  created_at: string;
  updated_at: string;
}

export interface CriterionScoreResult {
  criterion: string;
  score: number;
  max_points: number;
  reasoning: string;
}

export interface ProjectEvaluationResponse {
  id: string;
  submission_id: string;
  triggered_by_user_id: string | null;
  evaluator_user_id: string | null;
  evaluation_source: ProjectEvaluationSource;
  provider: string;
  model_name: string | null;
  status: AIProcessingStatus;
  overall_score: number | null;
  criteria_scores: CriterionScoreResult[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  summary: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectCandidateAssignmentResponse {
  id: string;
  project_id: string;
  project_title: string;
  project_description: string;
  project_requirements: string | null;
  project_is_published: boolean;
  evaluation_criteria: EvaluationCriterion[];
  max_file_size_mb: number;
  application_id: string;
  candidate_user_id: string;
  candidate_name: string | null;
  deadline: string | null;
  status: ProjectAssignmentStatus;
  submissions: ProjectSubmissionResponse[];
  created_at: string;
  updated_at: string;
}

// --- Interviews ---
export interface InterviewQuestionCandidateResponse {
  id: string;
  order_index: number;
  category: string;
  question_text: string;
  candidate_answer: string | null;
  answered_at: string | null;
  feedback: string | null;
}

export interface InterviewQuestionRecruiterResponse extends InterviewQuestionCandidateResponse {
  expected_concepts: string[];
  score: number | null;
  criteria_scores: Record<string, number>;
}

export interface InterviewCandidateResponse {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string | null;
  company_name: string | null;
  difficulty: InterviewDifficulty;
  focus_areas: string[];
  question_count: number;
  duration_minutes: number;
  status: InterviewStatus;
  provider: string;
  candidate_feedback: string | null;
  started_at: string | null;
  completed_at: string | null;
  questions: InterviewQuestionCandidateResponse[];
  created_at: string;
  updated_at: string;
}

export interface InterviewRecruiterResponse {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string | null;
  company_name: string | null;
  candidate_user_id: string;
  candidate_name: string | null;
  candidate_email: string | null;
  difficulty: InterviewDifficulty;
  focus_areas: string[];
  question_count: number;
  duration_minutes: number;
  status: InterviewStatus;
  provider: string;
  model_name: string | null;
  overall_score: number | null;
  relevance_score: number | null;
  technical_score: number | null;
  explanation_score: number | null;
  problem_solving_score: number | null;
  communication_score: number | null;
  summary: string | null;
  candidate_feedback: string | null;
  recruiter_notes: string | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  questions: InterviewQuestionRecruiterResponse[];
  created_at: string;
  updated_at: string;
}

// --- Hiring Decisions ---
export interface HiringDecisionResponse {
  id: string;
  application_id: string;
  decided_by_user_id: string | null;
  decision: HiringDecisionType;
  previous_application_status: string | null;
  new_application_status: string | null;
  reason: string | null;
  feedback: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface HiringDecisionCandidateResponse {
  id: string;
  application_id: string;
  decision: HiringDecisionType;
  previous_application_status: string | null;
  new_application_status: string | null;
  feedback: string | null;
  created_at: string;
  updated_at: string;
}

export interface CandidateReviewPacketResponse {
  application_id: string;
  job_id: string;
  job_title: string;
  candidate_user_id: string;
  candidate_name: string;
  candidate_email: string;
  application_status: ApplicationStatusApi;
  resume_id: string | null;
  cover_letter: string | null;
  applied_at: string;
  candidate_profile: {
    headline: string | null;
    location: string | null;
    bio: string | null;
    linkedin_url: string | null;
    github_url: string | null;
    portfolio_url: string | null;
    skills: { name: string; proficiency: SkillProficiency; years_of_experience: number | null }[];
    projects: { title: string; description: string | null; tech_stack: string[]; project_url: string | null; repo_url: string | null }[];
  } | null;
  status_history: ApplicationStatusHistoryItem[];
  screenings: ResumeScreeningResponse[];
  assessments: AssignmentRecruiterResponse[];
  assessment_summaries: {
    id: string;
    assessment_id: string;
    assessment_title: string;
    status: AssessmentAssignmentStatus;
    total_score: number | null;
    max_score: number | null;
    percentage: number | null;
    passed: boolean | null;
    submitted_at: string | null;
    evaluated_at: string | null;
  }[];
  project_evaluations: ProjectEvaluationResponse[];
  latest_offer: {
    id: string;
    job_title: string;
    status: OfferStatusApi;
    compensation_amount: number;
    compensation_currency: string;
    compensation_period: string;
    employment_type: EmploymentType;
    start_date: string;
    expires_at: string;
    sent_at: string | null;
    responded_at: string | null;
    created_at: string;
  } | null;
  decisions: HiringDecisionResponse[];
}

export interface PipelineSummaryResponse {
  job_id: string;
  job_title: string;
  total_applications: number;
  applications_by_status: Record<string, number>;
  total_decisions: number;
  decisions_by_type: Record<string, number>;
}

// --- Offers ---
export interface OfferHistoryItem {
  id: string;
  from_status: string | null;
  to_status: string;
  changed_by_user_id: string | null;
  note: string | null;
  created_at: string;
}

export interface OfferResponse {
  id: string;
  application_id: string;
  job_id: string;
  company_name: string | null;
  candidate_user_id: string;
  candidate_name: string | null;
  job_title: string;
  compensation_amount: number;
  compensation_currency: string;
  compensation_period: string;
  bonus_details: string | null;
  employment_type: EmploymentType;
  work_location: string | null;
  start_date: string;
  expires_at: string;
  terms: string | null;
  status: OfferStatusApi;
  sent_at: string | null;
  responded_at: string | null;
  withdrawn_at: string | null;
  candidate_note: string | null;
  history: OfferHistoryItem[];
  created_at: string;
  updated_at: string;
}

// --- Onboarding ---
export interface OnboardingTaskResponse {
  id: string;
  onboarding_id: string;
  title: string;
  description: string | null;
  category: string | null;
  is_required: boolean;
  due_date: string | null;
  order_index: number;
  status: OnboardingTaskStatusApi;
  candidate_notes: string | null;
  completed_at: string | null;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
}

export interface OnboardingRecordResponse {
  id: string;
  offer_id: string;
  application_id: string;
  candidate_user_id: string;
  candidate_name: string | null;
  recruiter_user_id: string | null;
  status: OnboardingStatusApi;
  start_date: string | null;
  completed_at: string | null;
  total_tasks: number;
  completed_tasks: number;
  progress_percentage: number;
  required_tasks: number;
  completed_required_tasks: number;
  required_progress_percentage: number;
  tasks: OnboardingTaskResponse[];
  created_at: string;
  updated_at: string;
}

// --- Notifications ---
export interface NotificationResponse {
  id: string;
  recipient_user_id: string;
  event_type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UnreadCountResponse {
  unread_count: number;
}
