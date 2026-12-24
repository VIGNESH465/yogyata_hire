export type UserRole = 'candidate' | 'recruiter';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  company?: string;
}

export type JobStatus = 'Published' | 'Paused' | 'Draft' | 'Closed';
export type JobType = 'Full-time' | 'Part-time' | 'Internship' | 'Contract';

export interface Job {
  id: string;
  title: string;
  company: string;
  department: string;
  category: string;
  type: JobType;
  location: string;
  workMode: 'Onsite' | 'Hybrid' | 'Remote';
  experience: string;
  salaryRange: string;
  skills: string[];
  deadline: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  status: JobStatus;
  createdAt: string;
  applicantCount?: number;
}

export type ApplicationStage =
  | 'Applied'
  | 'AI Screening'
  | 'Shortlisted'
  | 'Assessment Pending'
  | 'Assessment Completed'
  | 'Interview'
  | 'Selected'
  | 'Rejected'
  | 'Withdrawn';

export const APPLICATION_STAGES: ApplicationStage[] = [
  'Applied',
  'AI Screening',
  'Shortlisted',
  'Assessment Pending',
  'Assessment Completed',
  'Interview',
  'Selected',
];

export interface ScreeningCriterion {
  criterion: string;
  score: number;
  note: string;
}

export interface Application {
  id: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  phone: string;
  location: string;
  education: string;
  skills: string[];
  experience: string;
  resumeName: string;
  appliedAt: string;
  stage: ApplicationStage;
  screeningScore: number;
  screeningSummary: string;
  screeningStatus: 'Pending' | 'Reviewed' | 'Flagged';
  extractedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  screeningBreakdown: ScreeningCriterion[];
  recruiterNote: string;
}

export interface Assessment {
  id: string;
  jobId: string;
  title: string;
  description: string;
  instructions: string[];
  deliverables: string[];
  dueDate: string;
  durationEstimate: string;
  assignedCandidateIds: string[];
  status: 'Active' | 'Closed';
  createdAt: string;
}

export interface ProjectSubmission {
  id: string;
  assessmentId: string;
  applicationId: string;
  candidateName: string;
  fileName: string;
  fileSizeKb: number;
  notes: string;
  submittedAt: string;
  status: 'Waiting for evaluation' | 'Evaluated';
}

export interface EvaluationScore {
  label: string;
  score: number;
  note: string;
}

export interface EvaluationReport {
  id: string;
  submissionId: string;
  assessmentId: string;
  applicationId: string;
  jobId: string;
  title: string;
  candidateName: string;
  overallScore: number;
  summary: string;
  scores: EvaluationScore[];
  strengths: string[];
  improvements: string[];
  technicalFeedback: string;
  recruiterFeedback: string;
  evaluatedAt: string;
}

export interface InterviewQuestion {
  id: string;
  question: string;
  category: string;
  candidateAnswer?: string;
  sampleScore: number;
  insight: string;
}

export interface AIInterview {
  id: string;
  applicationId: string;
  candidateName: string;
  jobId: string;
  jobTitle: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Not Started';
  scheduledDate: string;
  durationMinutes: number;
  focusAreas: string[];
  difficulty: 'Entry' | 'Intermediate' | 'Senior';
  questionCount: number;
  overallScore?: number;
  communicationScore?: number;
  technicalScore?: number;
  problemSolvingScore?: number;
  summary?: string;
  questions: InterviewQuestion[];
}

export type DecisionOutcome = 'Shortlisted' | 'Hold' | 'Selected' | 'Rejected';

export interface HiringDecision {
  id: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  outcome: DecisionOutcome;
  reason: string;
  decidedBy: string;
  decidedAt: string;
}

export type OfferStatus = 'Pending' | 'Accepted' | 'Declined' | 'Withdrawn';

export interface Offer {
  id: string;
  applicationId: string;
  candidateName: string;
  jobId: string;
  jobTitle: string;
  company: string;
  compensation: string;
  joiningDate: string;
  expiresAt: string;
  sentAt: string;
  workMode: string;
  status: OfferStatus;
  notes: string;
}

export type DocStatus = 'Pending' | 'Uploaded' | 'Verified' | 'Needs re-upload';

export interface OnboardingTask {
  id: string;
  title: string;
  category: 'Document' | 'Checklist';
  required: boolean;
  fileName?: string;
  status: DocStatus;
  updatedAt?: string;
}

export interface OnboardingRecord {
  id: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  startDate: string;
  mentor: string;
  tasks: OnboardingTask[];
}

export interface AppNotification {
  id: string;
  role: UserRole;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  category: 'application' | 'assessment' | 'evaluation' | 'offer' | 'onboarding' | 'system';
  to: string;
}

export interface CandidateProfile {
  name: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  education: string;
  college: string;
  graduationYear: string;
  skills: string[];
  experience: string;
  projects: string;
  achievements: string;
  portfolioUrl: string;
  resumeName: string;
  bio: string;
  emailAlerts: boolean;
  assessmentReminders: boolean;
}

export interface RecruiterProfile {
  name: string;
  email: string;
  phone: string;
  roleTitle: string;
  company: string;
  department: string;
  location: string;
  bio: string;
  notifyApplications: boolean;
  notifySubmissions: boolean;
}
