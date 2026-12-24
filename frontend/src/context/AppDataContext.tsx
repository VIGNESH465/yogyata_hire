import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  AIInterview,
  AppNotification,
  Application,
  ApplicationStage,
  Assessment,
  CandidateProfile,
  DecisionOutcome,
  DocStatus,
  EvaluationReport,
  HiringDecision,
  InterviewQuestion,
  Job,
  JobStatus,
  Offer,
  OfferStatus,
  OnboardingRecord,
  ProjectSubmission,
  RecruiterProfile,
  UserRole,
} from '../types';
import { MOCK_JOBS } from '../data/mockJobs';
import {
  INITIAL_CANDIDATE_PROFILE,
  INITIAL_RECRUITER_PROFILE,
  MOCK_APPLICATIONS,
  MOCK_DECISIONS,
  MOCK_OFFERS,
  MOCK_ONBOARDING,
} from '../data/mockCandidates';
import {
  MOCK_ASSESSMENTS,
  MOCK_EVALUATIONS,
  MOCK_INTERVIEWS,
  MOCK_SUBMISSIONS,
} from '../data/mockAssessments';
import { MOCK_NOTIFICATIONS } from '../data/mockNotifications';

const STORAGE_KEY = 'yogyata_demo_state_v2';

interface PersistedState {
  jobs: Job[];
  applications: Application[];
  savedJobIds: string[];
  assessments: Assessment[];
  submissions: ProjectSubmission[];
  evaluations: EvaluationReport[];
  interviews: AIInterview[];
  decisions: HiringDecision[];
  offers: Offer[];
  onboardingRecords: OnboardingRecord[];
  notifications: AppNotification[];
  candidateProfile: CandidateProfile;
  recruiterProfile: RecruiterProfile;
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        jobs: parsed.jobs ?? MOCK_JOBS,
        applications: parsed.applications ?? MOCK_APPLICATIONS,
        savedJobIds: parsed.savedJobIds ?? ['job-2'],
        assessments: parsed.assessments ?? MOCK_ASSESSMENTS,
        submissions: parsed.submissions ?? MOCK_SUBMISSIONS,
        evaluations: parsed.evaluations ?? MOCK_EVALUATIONS,
        interviews: parsed.interviews ?? MOCK_INTERVIEWS,
        decisions: parsed.decisions ?? MOCK_DECISIONS,
        offers: parsed.offers ?? MOCK_OFFERS,
        onboardingRecords: parsed.onboardingRecords ?? MOCK_ONBOARDING,
        notifications: parsed.notifications ?? MOCK_NOTIFICATIONS,
        candidateProfile: { ...INITIAL_CANDIDATE_PROFILE, ...(parsed.candidateProfile ?? {}) },
        recruiterProfile: { ...INITIAL_RECRUITER_PROFILE, ...(parsed.recruiterProfile ?? {}) },
      };
    }
  } catch {
    // Fallback to initial mock data
  }
  return {
    jobs: MOCK_JOBS,
    applications: MOCK_APPLICATIONS,
    savedJobIds: ['job-2'],
    assessments: MOCK_ASSESSMENTS,
    submissions: MOCK_SUBMISSIONS,
    evaluations: MOCK_EVALUATIONS,
    interviews: MOCK_INTERVIEWS,
    decisions: MOCK_DECISIONS,
    offers: MOCK_OFFERS,
    onboardingRecords: MOCK_ONBOARDING,
    notifications: MOCK_NOTIFICATIONS,
    candidateProfile: INITIAL_CANDIDATE_PROFILE,
    recruiterProfile: INITIAL_RECRUITER_PROFILE,
  };
}

interface AppDataContextValue extends PersistedState {
  createJob: (job: Omit<Job, 'id' | 'createdAt' | 'applicantCount'>) => Job;
  updateJobStatus: (jobId: string, status: JobStatus) => void;
  updateJob: (jobId: string, patch: Partial<Job>) => void;
  toggleSaveJob: (jobId: string) => void;
  submitApplication: (app: {
    jobId: string;
    candidateName: string;
    candidateEmail: string;
    phone: string;
    location: string;
    education: string;
    skills: string[];
    experience: string;
    resumeName: string;
  }) => Application;
  withdrawApplication: (appId: string) => void;
  updateApplicationStage: (appId: string, stage: ApplicationStage, note?: string) => void;
  updateScreeningStatus: (appId: string, status: 'Pending' | 'Reviewed' | 'Flagged') => void;
  createAssessment: (assessment: Omit<Assessment, 'id' | 'createdAt' | 'status'>) => Assessment;
  submitProject: (payload: {
    assessmentId: string;
    applicationId: string;
    candidateName: string;
    fileName: string;
    fileSizeKb: number;
    notes: string;
  }) => ProjectSubmission;
  saveEvaluationFeedback: (evaluationId: string, recruiterFeedback: string) => void;
  runMockEvaluation: (submissionId: string) => EvaluationReport | undefined;
  scheduleInterview: (payload: {
    applicationId: string;
    scheduledDate: string;
    durationMinutes: number;
    difficulty: 'Entry' | 'Intermediate' | 'Senior';
    focusAreas: string[];
    questionCount: number;
  }) => void;
  completeMockInterview: (interviewId: string, qaList: InterviewQuestion[]) => void;
  recordDecision: (applicationId: string, outcome: DecisionOutcome, reason: string) => void;
  createOffer: (offer: Omit<Offer, 'id' | 'sentAt' | 'status'>) => Offer;
  updateOfferStatus: (offerId: string, status: OfferStatus) => void;
  updateOnboardingTask: (recordId: string, taskId: string, patch: { fileName?: string; status: DocStatus }) => void;
  addOnboardingTask: (recordId: string, title: string, category: 'Document' | 'Checklist') => void;
  updateCandidateProfile: (next: CandidateProfile) => void;
  updateRecruiterProfile: (next: RecruiterProfile) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [initial] = useState<PersistedState>(() => loadState());
  const [jobs, setJobs] = useState<Job[]>(initial.jobs);
  const [applications, setApplications] = useState<Application[]>(initial.applications);
  const [savedJobIds, setSavedJobIds] = useState<string[]>(initial.savedJobIds);
  const [assessments, setAssessments] = useState<Assessment[]>(initial.assessments);
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>(initial.submissions);
  const [evaluations, setEvaluations] = useState<EvaluationReport[]>(initial.evaluations);
  const [interviews, setInterviews] = useState<AIInterview[]>(initial.interviews);
  const [decisions, setDecisions] = useState<HiringDecision[]>(initial.decisions);
  const [offers, setOffers] = useState<Offer[]>(initial.offers);
  const [onboardingRecords, setOnboardingRecords] = useState<OnboardingRecord[]>(initial.onboardingRecords);
  const [notifications, setNotifications] = useState<AppNotification[]>(initial.notifications);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile>(initial.candidateProfile);
  const [recruiterProfile, setRecruiterProfile] = useState<RecruiterProfile>(initial.recruiterProfile);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        jobs,
        applications,
        savedJobIds,
        assessments,
        submissions,
        evaluations,
        interviews,
        decisions,
        offers,
        onboardingRecords,
        notifications,
        candidateProfile,
        recruiterProfile,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }, [
    jobs,
    applications,
    savedJobIds,
    assessments,
    submissions,
    evaluations,
    interviews,
    decisions,
    offers,
    onboardingRecords,
    notifications,
    candidateProfile,
    recruiterProfile,
  ]);

  const createJob = useCallback((input: Omit<Job, 'id' | 'createdAt' | 'applicantCount'>) => {
    const next: Job = {
      ...input,
      id: `job-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      applicantCount: 0,
    };
    setJobs((prev) => [next, ...prev]);
    return next;
  }, []);

  const updateJobStatus = useCallback((jobId: string, status: JobStatus) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
  }, []);

  const updateJob = useCallback((jobId: string, patch: Partial<Job>) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...patch } : j)));
  }, []);

  const toggleSaveJob = useCallback((jobId: string) => {
    setSavedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId],
    );
  }, []);

  const submitApplication = useCallback(
    (payload: {
      jobId: string;
      candidateName: string;
      candidateEmail: string;
      phone: string;
      location: string;
      education: string;
      skills: string[];
      experience: string;
      resumeName: string;
    }) => {
      const targetJob = jobs.find((j) => j.id === payload.jobId);
      const matched = payload.skills.filter((s) =>
        (targetJob?.skills ?? []).some((js) => js.toLowerCase() === s.toLowerCase()),
      );
      const missing = (targetJob?.skills ?? []).filter(
        (js) => !payload.skills.some((s) => s.toLowerCase() === js.toLowerCase()),
      );
      const ratio = targetJob?.skills.length ? matched.length / targetJob.skills.length : 0.75;
      const score = Math.min(96, Math.max(60, Math.round(58 + ratio * 38)));

      const next: Application = {
        id: `app-${Date.now()}`,
        ...payload,
        appliedAt: new Date().toISOString().slice(0, 10),
        stage: 'Applied',
        screeningScore: score,
        screeningSummary:
          'Automated resume screening preview generated from listed skills and role requirements.',
        screeningStatus: 'Pending',
        extractedSkills: matched.length ? matched : payload.skills.slice(0, 3),
        missingSkills: missing,
        strengths: ['Complete structured profile submitted', `Lists ${payload.skills.length} relevant skills`],
        gaps: missing.length ? [`Missing explicit mention of: ${missing.join(', ')}`] : ['No major gaps flagged'],
        screeningBreakdown: [
          { criterion: 'Core technical skills', score, note: 'Derived from overlap with required job skills.' },
          { criterion: 'Relevant experience', score: Math.max(62, score - 4), note: payload.experience },
          { criterion: 'Profile completeness', score: 88, note: 'Includes education, contact info, and resume file.' },
        ],
        recruiterNote: '',
      };

      setApplications((prev) => [next, ...prev]);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === payload.jobId ? { ...j, applicantCount: (j.applicantCount ?? 0) + 1 } : j,
        ),
      );
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          role: 'recruiter',
          title: `New application: ${targetJob?.title ?? 'Open Role'}`,
          description: `${payload.candidateName} applied and is ready for AI screening.`,
          createdAt: 'Just now',
          read: false,
          category: 'application',
          to: `/recruiter/candidates/${next.id}`,
        },
        ...prev,
      ]);
      return next;
    },
    [jobs],
  );

  const withdrawApplication = useCallback((appId: string) => {
    setApplications((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, stage: 'Withdrawn' } : a)),
    );
  }, []);

  const updateApplicationStage = useCallback(
    (appId: string, stage: ApplicationStage, note?: string) => {
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? { ...a, stage, recruiterNote: note !== undefined ? note : a.recruiterNote }
            : a,
        ),
      );
    },
    [],
  );

  const updateScreeningStatus = useCallback(
    (appId: string, status: 'Pending' | 'Reviewed' | 'Flagged') => {
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, screeningStatus: status } : a)),
      );
    },
    [],
  );

  const createAssessment = useCallback(
    (input: Omit<Assessment, 'id' | 'createdAt' | 'status'>) => {
      const next: Assessment = {
        ...input,
        id: `asm-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
        status: 'Active',
      };
      setAssessments((prev) => [next, ...prev]);
      return next;
    },
    [],
  );

  const submitProject = useCallback(
    (payload: {
      assessmentId: string;
      applicationId: string;
      candidateName: string;
      fileName: string;
      fileSizeKb: number;
      notes: string;
    }) => {
      const next: ProjectSubmission = {
        id: `sub-${Date.now()}`,
        ...payload,
        submittedAt: new Date().toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
        status: 'Waiting for evaluation',
      };
      setSubmissions((prev) => [next, ...prev]);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === payload.applicationId ? { ...a, stage: 'Assessment Completed' } : a,
        ),
      );
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          role: 'recruiter',
          title: 'New Project ZIP Submitted',
          description: `${payload.candidateName} uploaded ${payload.fileName}.`,
          createdAt: 'Just now',
          read: false,
          category: 'assessment',
          to: '/recruiter/project-evaluation',
        },
        ...prev,
      ]);
      return next;
    },
    [],
  );

  const saveEvaluationFeedback = useCallback((evaluationId: string, recruiterFeedback: string) => {
    setEvaluations((prev) =>
      prev.map((ev) => (ev.id === evaluationId ? { ...ev, recruiterFeedback } : ev)),
    );
  }, []);

  const runMockEvaluation = useCallback(
    (submissionId: string) => {
      const sub = submissions.find((s) => s.id === submissionId);
      if (!sub) return undefined;
      const asm = assessments.find((a) => a.id === sub.assessmentId);
      const report: EvaluationReport = {
        id: `eval-${Date.now()}`,
        submissionId: sub.id,
        assessmentId: sub.assessmentId,
        applicationId: sub.applicationId,
        jobId: asm?.jobId ?? 'job-1',
        title: `${asm?.title ?? 'Practical Assessment'} — ${sub.candidateName}`,
        candidateName: sub.candidateName,
        overallScore: 81,
        summary:
          'Simulated AI project evaluation completed. Structure and core feature coverage look solid; recruiter review recommended before final selection.',
        scores: [
          { label: 'Requirements met', score: 84, note: 'Core user flows present and responsive.' },
          { label: 'Code quality', score: 79, note: 'Readable components with opportunity to tighten error states.' },
          { label: 'Project structure', score: 83, note: 'Clean directory grouping and separation of concerns.' },
          { label: 'Documentation', score: 78, note: 'Setup README included; could expand testing notes.' },
        ],
        strengths: [
          'Delivered required functionality cleanly within submission archive',
          'Organized folder structure makes review straightforward',
        ],
        improvements: [
          'Add automated tests covering edge cases',
          'Document trade-offs and validation rules in README',
        ],
        technicalFeedback:
          'Consider adding reusable state hooks and explicit loading/error fallbacks for asynchronous steps.',
        recruiterFeedback: '',
        evaluatedAt: new Date().toISOString().slice(0, 10),
      };
      setEvaluations((prev) => [report, ...prev]);
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status: 'Evaluated' } : s)),
      );
      return report;
    },
    [assessments, submissions],
  );

  const scheduleInterview = useCallback(
    (payload: {
      applicationId: string;
      scheduledDate: string;
      durationMinutes: number;
      difficulty: 'Entry' | 'Intermediate' | 'Senior';
      focusAreas: string[];
      questionCount: number;
    }) => {
      const app = applications.find((a) => a.id === payload.applicationId);
      const job = jobs.find((j) => j.id === app?.jobId);
      if (!app || !job) return;
      const next: AIInterview = {
        id: `int-${Date.now()}`,
        applicationId: app.id,
        candidateName: app.candidateName,
        jobId: job.id,
        jobTitle: job.title,
        status: 'Scheduled',
        scheduledDate: payload.scheduledDate,
        durationMinutes: payload.durationMinutes,
        focusAreas: payload.focusAreas,
        difficulty: payload.difficulty,
        questionCount: payload.questionCount,
        questions: [],
      };
      setInterviews((prev) => [next, ...prev]);
    },
    [applications, jobs],
  );

  const completeMockInterview = useCallback((interviewId: string, qaList: InterviewQuestion[]) => {
    const avg = Math.round(qaList.reduce((acc, q) => acc + q.sampleScore, 0) / Math.max(1, qaList.length));
    setInterviews((prev) =>
      prev.map((iv) =>
        iv.id === interviewId
          ? {
              ...iv,
              status: 'Completed',
              overallScore: avg,
              communicationScore: Math.min(95, avg + 2),
              technicalScore: avg,
              problemSolvingScore: Math.max(70, avg - 2),
              summary:
                'Demo AI interview completed. Responses demonstrated structured thinking and clear technical reasoning. Recruiter review recommended.',
              questions: qaList,
            }
          : iv,
      ),
    );
  }, []);

  const recordDecision = useCallback(
    (applicationId: string, outcome: DecisionOutcome, reason: string) => {
      const app = applications.find((a) => a.id === applicationId);
      const job = jobs.find((j) => j.id === app?.jobId);
      if (!app) return;
      const nextStage: ApplicationStage =
        outcome === 'Selected'
          ? 'Selected'
          : outcome === 'Rejected'
            ? 'Rejected'
            : outcome === 'Shortlisted'
              ? 'Shortlisted'
              : app.stage;
      setApplications((prev) =>
        prev.map((a) =>
          a.id === applicationId ? { ...a, stage: nextStage, recruiterNote: reason } : a,
        ),
      );
      setDecisions((prev) => [
        {
          id: `dec-${Date.now()}`,
          applicationId,
          candidateName: app.candidateName,
          jobTitle: job?.title ?? 'Role',
          outcome,
          reason,
          decidedBy: recruiterProfile.name,
          decidedAt: new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        },
        ...prev,
      ]);
    },
    [applications, jobs, recruiterProfile.name],
  );

  const createOffer = useCallback((input: Omit<Offer, 'id' | 'sentAt' | 'status'>) => {
    const next: Offer = {
      ...input,
      id: `off-${Date.now()}`,
      sentAt: new Date().toISOString().slice(0, 10),
      status: 'Pending',
    };
    setOffers((prev) => [next, ...prev]);
    return next;
  }, []);

  const updateOfferStatus = useCallback((offerId: string, status: OfferStatus) => {
    setOffers((prev) => prev.map((o) => (o.id === offerId ? { ...o, status } : o)));
  }, []);

  const updateOnboardingTask = useCallback(
    (recordId: string, taskId: string, patch: { fileName?: string; status: DocStatus }) => {
      setOnboardingRecords((prev) =>
        prev.map((rec) =>
          rec.id !== recordId
            ? rec
            : {
                ...rec,
                tasks: rec.tasks.map((t) =>
                  t.id === taskId
                    ? { ...t, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
                    : t,
                ),
              },
        ),
      );
    },
    [],
  );

  const addOnboardingTask = useCallback(
    (recordId: string, title: string, category: 'Document' | 'Checklist') => {
      setOnboardingRecords((prev) =>
        prev.map((rec) =>
          rec.id !== recordId
            ? rec
            : {
                ...rec,
                tasks: [
                  ...rec.tasks,
                  {
                    id: `task-${Date.now()}`,
                    title,
                    category,
                    required: true,
                    status: 'Pending',
                  },
                ],
              },
        ),
      );
    },
    [],
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback((role: UserRole) => {
    setNotifications((prev) => prev.map((n) => (n.role === role ? { ...n, read: true } : n)));
  }, []);

  return (
    <AppDataContext.Provider
      value={{
        jobs,
        applications,
        savedJobIds,
        assessments,
        submissions,
        evaluations,
        interviews,
        decisions,
        offers,
        onboardingRecords,
        notifications,
        candidateProfile,
        recruiterProfile,
        createJob,
        updateJobStatus,
        updateJob,
        toggleSaveJob,
        submitApplication,
        withdrawApplication,
        updateApplicationStage,
        updateScreeningStatus,
        createAssessment,
        submitProject,
        saveEvaluationFeedback,
        runMockEvaluation,
        scheduleInterview,
        completeMockInterview,
        recordDecision,
        createOffer,
        updateOfferStatus,
        updateOnboardingTask,
        addOnboardingTask,
        updateCandidateProfile: setCandidateProfile,
        updateRecruiterProfile: setRecruiterProfile,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
