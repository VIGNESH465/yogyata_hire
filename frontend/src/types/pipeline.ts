export interface PipelineQuestionCandidate {
  id: string;
  category: string;
  source: 'resume' | 'role';
  prompt: string;
  options: string[];
  points: number;
}

export interface PipelineQuestionRecruiter extends PipelineQuestionCandidate {
  correct_answer: string;
  explanation: string | null;
  selected_answer: string | null;
  is_correct: boolean | null;
  points_awarded: number | null;
}

export interface PipelineDebugEvalDetails {
  fixed_issues?: string[];
  remaining_issues?: string[];
  syntax_valid?: boolean;
  syntax_error?: string | null;
  code_quality_notes?: string;
  summary?: string;
}

export interface PipelineCandidateResponse {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  company_name: string | null;
  vacancies_count: number;
  stage: string;
  provider: string;

  // Stage 1: Resume screening (35s timer, 60/100 cutoff)
  screening_started_at: string | null;
  screening_ready_at: string | null;
  screening_seconds_remaining: number;
  resume_score: number | null;
  resume_cutoff: number;
  resume_eligible: boolean | null;
  resume_summary: string | null;
  matching_skills: string[];
  missing_skills: string[];
  resume_highlights: string[];

  // Stage 2: Assessment (25 mins, 80% pass)
  assessment_duration_minutes: number;
  assessment_passing_score: number;
  assessment_started_at: string | null;
  assessment_submitted_at: string | null;
  assessment_seconds_remaining: number | null;
  assessment_score: number | null;
  assessment_passed: boolean | null;
  assessment_tab_switches: number;
  max_tab_switches: number;
  assessment_auto_submitted_reason: string | null;
  assessment_questions: PipelineQuestionCandidate[];
  assessment_question_count: number;

  // Stage 3: Project debugging challenge (50 mins, 85% pass)
  debug_project_title: string | null;
  debug_project_overview: string | null;
  debug_problem_description: string | null;
  debug_language: string | null;
  debug_starter_code: string | null;
  debug_hints: string[];
  debug_candidate_code: string | null;
  debug_duration_minutes: number;
  debug_passing_score: number;
  debug_started_at: string | null;
  debug_submitted_at: string | null;
  debug_seconds_remaining: number | null;
  debug_score: number | null;
  debug_passed: boolean | null;
  debug_feedback: string | null;
  debug_evaluation_details: PipelineDebugEvalDetails;
  debug_tab_switches: number;
  debug_auto_submitted_reason: string | null;

  // Stage 4: Final vacancy-based result
  vacancies_snapshot: number | null;
  final_cutoff_percentage: number | null;
  final_overall_score: number | null;
  final_cleared: boolean | null;
  final_result_message: string | null;
  final_evaluated_at: string | null;

  // Stage 5: HR decision & 24h offer
  recruiter_decision: string | null;
  hr_message: string | null;
  recruiter_decided_at: string | null;
  offer_id: string | null;
  offer_status: string | null;
  offer_expires_at: string | null;

  created_at: string;
  updated_at: string;
}

export interface PipelineRecruiterResponse extends PipelineCandidateResponse {
  candidate_user_id: string;
  candidate_name: string;
  candidate_email: string;
  assessment_questions_full: PipelineQuestionRecruiter[];
  debug_expected_solution: string | null;
}

export interface PipelineTabSwitchResponse {
  stage: 'assessment' | 'debug';
  tab_switches: number;
  max_tab_switches: number;
  auto_submitted: boolean;
  message: string;
  pipeline: PipelineCandidateResponse;
}

export interface PipelineRecruiterDecisionPayload {
  decision: 'select' | 'reject';
  custom_note?: string;
  compensation_amount?: number;
  compensation_currency?: string;
  compensation_period?: string;
  start_date?: string;
  work_location?: string;
}

export interface ATSSectionCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface PipelineATSCheckResponse {
  resume_filename: string | null;
  job_title: string | null;
  ats_score: number;
  word_count: number;
  matched_keywords: string[];
  missing_keywords: string[];
  section_checks: ATSSectionCheck[];
  improvements: string[];
}
