import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  AIInterview,
  AppNotification,
  Application,
  ApplicationStage,
  ApplicationStageEvent,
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
  OnboardingTask,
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
import {
  buildScreeningPreview,
  getScreeningTotal,
  normalizeScreeningCriteria,
} from '../utils/screening';
import { toIsoString } from '../utils/dates';
import { getEffectiveOfferStatus } from '../utils/offers';

const STORAGE_KEY = 'yogyata_demo_state_v3';
const LEGACY_STORAGE_KEYS = ['yogyata_demo_state_v2'];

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

function seedState(): PersistedState {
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

/**
 * Merges defaults and new fields into persisted demo data. This upgrades v2 browser
 * state and also repairs partially written v3 state without discarding user changes.
 */
function normalizeStageHistory(
  history: ApplicationStageEvent[] | undefined,
  appliedAt: string,
  stage: ApplicationStage,
): ApplicationStageEvent[] {
  if (history && history.length > 0) {
    return history
      .map((event) => ({ ...event, at: toIsoString(event.at) }))
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  }
  const applied: ApplicationStageEvent = {
    stage: 'Applied',
    at: toIsoString(appliedAt),
    by: 'Candidate',
    note: 'Application submitted.',
  };
  if (stage === 'Applied') return [applied];
  return [
    applied,
    {
      stage,
      at: toIsoString(appliedAt),
      by: 'System',
      note: `Application is currently at the ${stage} stage.`,
    },
  ];
}

function isCandidateOwned(app: Application | undefined, profile: CandidateProfile): boolean {
  if (!app) return false;
  return app.candidateEmail === profile.email || app.id === 'app-201';
}

function isCandidateOnboardingRecord(record: OnboardingRecord | undefined, profile: CandidateProfile): boolean {
  if (!record) return false;
  return record.candidateEmail === profile.email || record.id === 'onb-1';
}

function candidateNotice(input: {
  title: string;
  description: string;
  category: AppNotification['category'];
  to: string;
  suffix?: string;
}): AppNotification {
  return {
    id: `notif-${Date.now()}-${input.suffix ?? 'c'}`,
    role: 'candidate',
    title: input.title,
    description: input.description,
    createdAt: 'Just now',
    read: false,
    category: input.category,
    to: input.to,
  };
}

function recruiterNotice(input: {
  title: string;
  description: string;
  category: AppNotification['category'];
  to: string;
  suffix?: string;
}): AppNotification {
  return {
    id: `notif-${Date.now()}-${input.suffix ?? 'r'}`,
    role: 'recruiter',
    title: input.title,
    description: input.description,
    createdAt: 'Just now',
    read: false,
    category: input.category,
    to: input.to,
  };
}

function normalizeState(parsed: Partial<PersistedState>): PersistedState {
  const seed = seedState();
  const rawApplications = parsed.applications ?? seed.applications;
  const rawEvaluations = parsed.evaluations ?? seed.evaluations;
  const rawDecisions = parsed.decisions ?? seed.decisions;
  const rawOffers = parsed.offers ?? seed.offers;
  const rawOnboarding = parsed.onboardingRecords ?? seed.onboardingRecords;

  const jobs = (parsed.jobs ?? seed.jobs).map((job) => ({
    ...job,
    archivedAt: job.archivedAt ?? null,
  }));

  const applications = rawApplications.map((app) => {
    const screeningBreakdown = normalizeScreeningCriteria(app.screeningBreakdown ?? []);
    return {
      ...app,
      screeningBreakdown,
      screeningScore: screeningBreakdown.length ? getScreeningTotal(screeningBreakdown) : app.screeningScore,
      extractedSkills: app.extractedSkills ?? [],
      missingSkills: app.missingSkills ?? [],
      strengths: app.strengths ?? [],
      gaps: app.gaps ?? [],
      stageHistory: normalizeStageHistory(app.stageHistory, app.appliedAt, app.stage),
    };
  });

  const evaluations = rawEvaluations.map((report) => ({
    ...report,
    testResults: report.testResults ?? [],
  }));

  const decisions = rawDecisions.map((decision) => ({
    ...decision,
    previousStage: decision.previousStage ?? 'Applied',
    decidedAt: /^\d{4}-\d{2}-\d{2}/.test(decision.decidedAt) ? decision.decidedAt : toIsoString(decision.decidedAt),
  }));

  const offers = rawOffers.map((offer) => {
    const sentAt = toIsoString(offer.sentAt);
    let statusHistory = (offer.statusHistory ?? []).map((event) => ({
      ...event,
      at: toIsoString(event.at),
    }));
    if (!statusHistory.length) {
      statusHistory = [{ status: 'Pending' as const, at: sentAt, by: 'Recruiter' as const, note: 'Offer issued to candidate.' }];
      if (offer.status !== 'Pending') {
        statusHistory.push({
          status: offer.status,
          at: toIsoString(offer.respondedAt ?? offer.sentAt),
          by: offer.status === 'Withdrawn' ? 'Recruiter' : 'Candidate',
        });
      }
    }
    return {
      ...offer,
      sentAt,
      respondedAt: offer.respondedAt ?? statusHistory.find((e) => e.status !== 'Pending')?.at ?? null,
      statusHistory,
    };
  });

  const onboardingRecords = rawOnboarding.map((record) => ({
    ...record,
    tasks: record.tasks.map((task) => ({
      ...task,
      reviewHistory: task.reviewHistory ?? [],
    })),
  }));

  return {
    jobs,
    applications,
    savedJobIds: parsed.savedJobIds ?? seed.savedJobIds,
    assessments: parsed.assessments ?? seed.assessments,
    submissions: parsed.submissions ?? seed.submissions,
    evaluations,
    interviews: parsed.interviews ?? seed.interviews,
    decisions,
    offers,
    onboardingRecords,
    notifications: parsed.notifications ?? seed.notifications,
    candidateProfile: { ...INITIAL_CANDIDATE_PROFILE, ...(parsed.candidateProfile ?? {}) },
    recruiterProfile: { ...INITIAL_RECRUITER_PROFILE, ...(parsed.recruiterProfile ?? {}) },
  };
}

function loadState(): PersistedState {
  try {
    for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return normalizeState(parsed);
    }
  } catch {
    // Fall back to initial demo data when browser storage is unavailable or malformed.
  }
  return normalizeState({});
}

interface AppDataContextValue extends PersistedState {
  createJob: (job: Omit<Job, 'id' | 'createdAt' | 'applicantCount' | 'archivedAt'>) => Job;
  updateJobStatus: (jobId: string, status: JobStatus) => void;
  updateJob: (jobId: string, patch: Partial<Job>) => void;
  archiveJob: (jobId: string) => void;
  restoreJob: (jobId: string) => void;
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
  updateAssessment: (assessmentId: string, patch: Partial<Assessment>) => void;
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
  createOffer: (offer: Omit<Offer, 'id' | 'sentAt' | 'status' | 'statusHistory' | 'respondedAt'>) => Offer;
  updateOfferStatus: (offerId: string, status: OfferStatus, actor?: 'Recruiter' | 'Candidate') => void;
  updateOnboardingTask: (recordId: string, taskId: string, patch: Partial<OnboardingTask>) => void;
  uploadOnboardingDocument: (
    recordId: string,
    taskId: string,
    file: { fileId: string; fileName: string; fileType: string; fileSizeKb: number },
  ) => void;
  reviewOnboardingTask: (recordId: string, taskId: string, action: 'verify' | 'reject', note?: string) => void;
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
      // Ignore storage quota errors in demo mode.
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

  const createJob = useCallback((input: Omit<Job, 'id' | 'createdAt' | 'applicantCount' | 'archivedAt'>) => {
    const next: Job = {
      ...input,
      id: `job-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      applicantCount: 0,
      archivedAt: null,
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

  const archiveJob = useCallback((jobId: string) => {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, archivedAt: new Date().toISOString() } : j)),
    );
  }, []);

  const restoreJob = useCallback((jobId: string) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, archivedAt: null } : j)));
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
      const preview = buildScreeningPreview(targetJob, payload.skills, payload.experience);

      const next: Application = {
        id: `app-${Date.now()}`,
        ...payload,
        appliedAt: new Date().toISOString().slice(0, 10),
        stage: 'Applied',
        screeningScore: preview.score,
        screeningSummary:
          'Automated resume screening preview generated from listed skills and role requirements.',
        screeningStatus: 'Pending',
        extractedSkills: preview.extractedSkills,
        missingSkills: preview.missingSkills,
        strengths: preview.strengths,
        gaps: preview.gaps,
        screeningBreakdown: preview.screeningBreakdown,
        recruiterNote: '',
        stageHistory: [
          {
            stage: 'Applied',
            at: new Date().toISOString(),
            by: 'Candidate',
            note: `Application submitted for ${targetJob?.title ?? 'the role'}.`,
          },
        ],
      };

      setApplications((prev) => [next, ...prev]);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === payload.jobId ? { ...j, applicantCount: (j.applicantCount ?? 0) + 1 } : j,
        ),
      );
      setNotifications((prev) => [
        candidateNotice({
          title: `Application submitted: ${targetJob?.title ?? 'Open Role'}`,
          description: `Your application at ${targetJob?.company ?? 'the hiring team'} was received and queued for AI screening.`,
          category: 'application',
          to: `/candidate/applications/${next.id}`,
        }),
        recruiterNotice({
          title: `New application: ${targetJob?.title ?? 'Open Role'}`,
          description: `${payload.candidateName} applied and is ready for AI screening.`,
          category: 'application',
          to: `/recruiter/candidates/${next.id}`,
        }),
        ...prev,
      ]);
      return next;
    },
    [jobs],
  );

  const withdrawApplication = useCallback(
    (appId: string) => {
      const now = new Date().toISOString();
      const target = applications.find((a) => a.id === appId);
      if (!target || target.stage === 'Withdrawn') return;
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId && a.stage !== 'Withdrawn'
            ? {
                ...a,
                stage: 'Withdrawn',
                stageHistory: [
                  ...(a.stageHistory ?? []),
                  {
                    stage: 'Withdrawn',
                    at: now,
                    by: 'Candidate',
                    note: 'Application withdrawn by candidate.',
                  },
                ],
              }
            : a,
        ),
      );
      const jobTitle = jobs.find((j) => j.id === target.jobId)?.title ?? 'the role';
      const mine = isCandidateOwned(target, candidateProfile);
      setNotifications((prev) => [
        ...(mine
          ? [
              candidateNotice({
                title: `Application withdrawn: ${jobTitle}`,
                description: `You withdrew your application for ${jobTitle}. You can browse other open roles anytime.`,
                category: 'application',
                to: `/candidate/applications/${appId}`,
                suffix: 'withdraw-c',
              }),
            ]
          : []),
        recruiterNotice({
          title: `Application withdrawn: ${jobTitle}`,
          description: `${target.candidateName} withdrew their application for ${jobTitle}.`,
          category: 'application',
          to: `/recruiter/candidates/${appId}`,
          suffix: 'withdraw-r',
        }),
        ...prev,
      ]);
    },
    [applications, candidateProfile, jobs],
  );

  const updateApplicationStage = useCallback(
    (appId: string, stage: ApplicationStage, note?: string) => {
      const now = new Date().toISOString();
      const target = applications.find((a) => a.id === appId);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                stage,
                recruiterNote: note !== undefined ? note : a.recruiterNote,
                stageHistory: [
                  ...(a.stageHistory ?? []),
                  {
                    stage,
                    at: now,
                    by: 'Recruiter',
                    note: note?.trim() || `Application moved to ${stage}.`,
                  },
                ],
              }
            : a,
        ),
      );
      if (target && isCandidateOwned(target, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: `Application update: ${stage}`,
            description: note?.trim() || `Your application status was updated to ${stage}.`,
            category: 'application',
            to: `/candidate/applications/${appId}`,
          }),
          ...prev,
        ]);
      }
    },
    [applications, candidateProfile],
  );

  const updateScreeningStatus = useCallback(
    (appId: string, status: 'Pending' | 'Reviewed' | 'Flagged') => {
      const target = applications.find((a) => a.id === appId);
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, screeningStatus: status } : a)),
      );
      if (status === 'Reviewed' && target && isCandidateOwned(target, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: 'Resume screening reviewed',
            description: 'A recruiter reviewed your resume screening feedback. Open screening to see the updated progress.',
            category: 'application',
            to: '/candidate/screening',
            suffix: 'screen',
          }),
          ...prev,
        ]);
      }
    },
    [applications, candidateProfile],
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
      const assignedToCandidate = applications.some(
        (a) => input.assignedCandidateIds.includes(a.id) && isCandidateOwned(a, candidateProfile),
      );
      if (assignedToCandidate) {
        setNotifications((prev) => [
          candidateNotice({
            title: `New assessment assigned: ${input.title}`,
            description: `Complete and submit your project before ${input.dueDate}.`,
            category: 'assessment',
            to: '/candidate/assessments',
            suffix: 'asm-new',
          }),
          ...prev,
        ]);
      }
      return next;
    },
    [applications, candidateProfile],
  );

  const updateAssessment = useCallback(
    (assessmentId: string, patch: Partial<Assessment>) => {
      const previous = assessments.find((assessment) => assessment.id === assessmentId);
      setAssessments((prev) =>
        prev.map((assessment) => (assessment.id === assessmentId ? { ...assessment, ...patch } : assessment)),
      );
      if (!previous) return;
      const assignedToCandidate = applications.some(
        (a) => previous.assignedCandidateIds.includes(a.id) && isCandidateOwned(a, candidateProfile),
      );
      if (!assignedToCandidate) return;

      if (patch.dueDate && patch.dueDate !== previous.dueDate) {
        setNotifications((prev) => [
          candidateNotice({
            title: 'Assessment deadline updated',
            description: `${previous.title} is now due ${patch.dueDate}.`,
            category: 'assessment',
            to: '/candidate/assessments',
            suffix: 'asm-due',
          }),
          ...prev,
        ]);
      }
      if (patch.status === 'Closed' && previous.status !== 'Closed') {
        setNotifications((prev) => [
          candidateNotice({
            title: 'Assessment closed',
            description: `${previous.title} is no longer accepting submissions.`,
            category: 'assessment',
            to: '/candidate/assessments',
            suffix: 'asm-closed',
          }),
          ...prev,
        ]);
      }
    },
    [assessments, applications, candidateProfile],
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
      const nowIso = new Date().toISOString();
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
        prev.map((a) => {
          if (a.id !== payload.applicationId) return a;
          const nextStage: ApplicationStage = [
            'Interview',
            'Selected',
            'Rejected',
            'Withdrawn',
          ].includes(a.stage)
            ? a.stage
            : 'Assessment Completed';
          return {
            ...a,
            stage: nextStage,
            stageHistory: [
              ...(a.stageHistory ?? []),
              {
                stage: nextStage,
                at: nowIso,
                by: 'Candidate',
                note: `Project archive ${payload.fileName} submitted for evaluation.`,
              },
            ],
          };
        }),
      );
      setNotifications((prev) => [
        candidateNotice({
          title: 'Project submission received',
          description: `${payload.fileName} (${payload.fileSizeKb} KB) uploaded. Status: Waiting for evaluation.`,
          category: 'assessment',
          to: '/candidate/submissions',
          suffix: 'sub-c',
        }),
        recruiterNotice({
          title: 'New Project ZIP Submitted',
          description: `${payload.candidateName} uploaded ${payload.fileName}.`,
          category: 'assessment',
          to: '/recruiter/project-evaluation',
          suffix: 'sub-r',
        }),
        ...prev,
      ]);
      return next;
    },
    [],
  );

  const saveEvaluationFeedback = useCallback(
    (evaluationId: string, recruiterFeedback: string) => {
      const target = evaluations.find((ev) => ev.id === evaluationId);
      setEvaluations((prev) =>
        prev.map((ev) => (ev.id === evaluationId ? { ...ev, recruiterFeedback } : ev)),
      );
      if (target && recruiterFeedback.trim()) {
        setNotifications((prev) => [
          candidateNotice({
            title: 'Recruiter feedback added',
            description: `Your project evaluation feedback for ${target.title} is ready to review.`,
            category: 'evaluation',
            to: '/candidate/evaluations',
            suffix: 'eval-fb',
          }),
          ...prev,
        ]);
      }
    },
    [evaluations],
  );

  const runMockEvaluation = useCallback(
    (submissionId: string) => {
      const sub = submissions.find((s) => s.id === submissionId);
      if (!sub) return undefined;
      const app = applications.find((a) => a.id === sub.applicationId);
      const asm = assessments.find((a) => a.id === sub.assessmentId);
      const stamp = Date.now();
      const report: EvaluationReport = {
        id: `eval-${stamp}`,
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
        testResults: [
          { id: `test-${stamp}-1`, name: 'Dependency installation', category: 'Build', status: 'Passed', details: 'Dependencies resolved from the submitted lockfile in a clean simulated environment.' },
          { id: `test-${stamp}-2`, name: 'Production build', category: 'Build', status: 'Passed', details: 'The application compiled and produced a production bundle.' },
          { id: `test-${stamp}-3`, name: 'Core workflow checks', category: 'Functional tests', status: 'Passed', details: 'Primary user workflow completed without blocking errors in the simulated browser run.' },
          { id: `test-${stamp}-4`, name: 'Automated test suite', category: 'Automated tests', status: 'Warning', details: 'Few or no automated tests were detected in the archive.' },
          { id: `test-${stamp}-5`, name: 'Error-state handling', category: 'Quality', status: 'Warning', details: 'Some failure paths use generic messaging and would benefit from clearer feedback.' },
        ],
        recruiterFeedback: '',
        evaluatedAt: new Date().toISOString(),
      };
      setEvaluations((prev) => [report, ...prev]);
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status: 'Evaluated' } : s)),
      );
      if (isCandidateOwned(app, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: 'Evaluation report ready',
            description: `${asm?.title ?? 'Your project'} evaluation is now available to view.`,
            category: 'evaluation',
            to: '/candidate/evaluations',
            suffix: 'eval-ready',
          }),
          ...prev,
        ]);
      }
      return report;
    },
    [assessments, submissions, applications, candidateProfile],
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
      const nowIso = new Date().toISOString();
      setApplications((prev) =>
        prev.map((a) =>
          a.id === applicationId
            ? {
                ...a,
                stage: nextStage,
                recruiterNote: reason,
                stageHistory: [
                  ...(a.stageHistory ?? []),
                  {
                    stage: nextStage,
                    at: nowIso,
                    by: 'Recruiter',
                    note:
                      outcome === 'Hold'
                        ? `Decision: Hold — ${reason}`
                        : `${outcome} — ${reason}`,
                  },
                ],
              }
            : a,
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
          decidedAt: nowIso,
          previousStage: app.stage,
        },
        ...prev,
      ]);
      if (isCandidateOwned(app, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: `Application update: ${outcome}`,
            description: `${job?.title ?? 'Your application'}: ${reason}`,
            category: 'application',
            to: `/candidate/applications/${applicationId}`,
            suffix: 'decision',
          }),
          ...prev,
        ]);
      }
    },
    [applications, jobs, recruiterProfile.name, candidateProfile],
  );

  const createOffer = useCallback(
    (input: Omit<Offer, 'id' | 'sentAt' | 'status' | 'statusHistory' | 'respondedAt'>) => {
      const now = new Date().toISOString();
      const next: Offer = {
        ...input,
        id: `off-${Date.now()}`,
        sentAt: now,
        respondedAt: null,
        status: 'Pending',
        statusHistory: [{ status: 'Pending', at: now, by: 'Recruiter', note: 'Offer issued to candidate.' }],
      };
      setOffers((prev) => [next, ...prev]);
      const app = applications.find((a) => a.id === input.applicationId);
      if (isCandidateOwned(app, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: `Offer received from ${input.company}`,
            description: `Review your ${input.jobTitle} offer before it expires.`,
            category: 'offer',
            to: '/candidate/offers',
            suffix: 'offer-new',
          }),
          ...prev,
        ]);
      }
      return next;
    },
    [applications, candidateProfile],
  );

  const updateOfferStatus = useCallback(
    (offerId: string, status: OfferStatus, actor: 'Recruiter' | 'Candidate' = 'Candidate') => {
      const target = offers.find((offer) => offer.id === offerId);
      if (!target) return;
      if (target.status !== 'Pending' || getEffectiveOfferStatus(target) !== 'Pending') return;

      setOffers((prev) =>
        prev.map((offer) => {
          if (offer.id !== offerId) return offer;
          if (offer.status !== 'Pending' || getEffectiveOfferStatus(offer) !== 'Pending') return offer;
          const at = new Date().toISOString();
          const note =
            status === 'Accepted'
              ? 'Candidate accepted the offer.'
              : status === 'Declined'
                ? 'Candidate declined the offer.'
                : status === 'Withdrawn'
                  ? 'Recruiter withdrew the offer.'
                  : 'Offer expired.';
          return {
            ...offer,
            status,
            respondedAt: actor === 'Candidate' ? at : offer.respondedAt ?? null,
            statusHistory: [...offer.statusHistory, { status, at, by: actor, note }],
          };
        }),
      );

      const app = applications.find((a) => a.id === target.applicationId);
      if (actor === 'Candidate') {
        setNotifications((prev) => [
          recruiterNotice({
            title: `Offer ${status.toLowerCase()}`,
            description: `${target.candidateName} ${status === 'Accepted' ? 'accepted' : status === 'Declined' ? 'declined' : `marked ${status.toLowerCase()}`} the ${target.jobTitle} offer.`,
            category: 'offer',
            to: '/recruiter/offers',
            suffix: 'offer-r',
          }),
          ...prev,
        ]);
      } else if (isCandidateOwned(app, candidateProfile)) {
        setNotifications((prev) => [
          candidateNotice({
            title: `Offer ${status.toLowerCase()}`,
            description: `${target.company} ${status === 'Withdrawn' ? 'withdrew' : `marked as ${status.toLowerCase()}`} the ${target.jobTitle} offer.`,
            category: 'offer',
            to: '/candidate/offers',
            suffix: 'offer-c',
          }),
          ...prev,
        ]);
      }
    },
    [offers, applications, candidateProfile],
  );

  const updateOnboardingTask = useCallback(
    (recordId: string, taskId: string, patch: Partial<OnboardingTask>) => {
      const now = new Date().toISOString();
      setOnboardingRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          return {
            ...rec,
            tasks: rec.tasks.map((task) => {
              if (task.id !== taskId) return task;
              const history = [...(task.reviewHistory ?? [])];
              if (patch.status === 'Verified' && task.status !== 'Verified') {
                history.push({ action: 'Verified', at: now, by: task.category === 'Document' ? 'Recruiter' : 'Candidate' });
              }
              return { ...task, ...patch, updatedAt: now, reviewHistory: history };
            }),
          };
        }),
      );
    },
    [],
  );

  const uploadOnboardingDocument = useCallback(
    (
      recordId: string,
      taskId: string,
      file: { fileId: string; fileName: string; fileType: string; fileSizeKb: number },
    ) => {
      const now = new Date().toISOString();
      const record = onboardingRecords.find((r) => r.id === recordId);
      const task = record?.tasks.find((t) => t.id === taskId);
      const isResubmission = Boolean(task && (task.status === 'Needs re-upload' || task.rejectionReason));

      setOnboardingRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          return {
            ...rec,
            tasks: rec.tasks.map((t) => {
              if (t.id !== taskId) return t;
              return {
                ...t,
                ...file,
                status: 'Uploaded' as DocStatus,
                rejectionReason: undefined,
                updatedAt: now,
                reviewHistory: [
                  ...(t.reviewHistory ?? []),
                  { action: isResubmission ? 'Resubmitted' : 'Uploaded', at: now, by: 'Candidate' },
                ],
              };
            }),
          };
        }),
      );

      if (record && task) {
        setNotifications((prev) => [
          candidateNotice({
            title: isResubmission ? 'Document resubmitted' : 'Document uploaded',
            description: `${task.title}: ${file.fileName} is awaiting recruiter verification.`,
            category: 'onboarding',
            to: '/candidate/onboarding',
            suffix: 'onb-upload',
          }),
          ...(isResubmission
            ? [
                recruiterNotice({
                  title: 'Onboarding document resubmitted',
                  description: `${record.candidateName} resubmitted ${task.title} for verification.`,
                  category: 'onboarding',
                  to: '/recruiter/onboarding',
                  suffix: 'onb-resub',
                }),
              ]
            : []),
          ...prev,
        ]);
      }
    },
    [onboardingRecords],
  );

  const reviewOnboardingTask = useCallback(
    (recordId: string, taskId: string, action: 'verify' | 'reject', note?: string) => {
      const now = new Date().toISOString();
      const record = onboardingRecords.find((r) => r.id === recordId);
      const task = record?.tasks.find((t) => t.id === taskId);

      setOnboardingRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          return {
            ...rec,
            tasks: rec.tasks.map((t) => {
              if (t.id !== taskId) return t;
              if (action === 'verify') {
                return {
                  ...t,
                  status: 'Verified' as DocStatus,
                  rejectionReason: undefined,
                  updatedAt: now,
                  reviewHistory: [...(t.reviewHistory ?? []), { action: 'Verified', at: now, by: 'Recruiter' }],
                };
              }
              const reason = note?.trim() || 'Please upload a clearer, valid document.';
              return {
                ...t,
                status: 'Needs re-upload' as DocStatus,
                rejectionReason: reason,
                updatedAt: now,
                reviewHistory: [
                  ...(t.reviewHistory ?? []),
                  { action: 'Rejected', at: now, by: 'Recruiter', note: reason },
                ],
              };
            }),
          };
        }),
      );

      if (record && task) {
        if (action === 'verify') {
          if (isCandidateOnboardingRecord(record, candidateProfile)) {
            setNotifications((prev) => [
              candidateNotice({
                title: 'Document verified',
                description: `${task.title} was verified by the onboarding team.`,
                category: 'onboarding',
                to: '/candidate/onboarding',
                suffix: 'onb-verified',
              }),
              ...prev,
            ]);
          }
        } else if (isCandidateOnboardingRecord(record, candidateProfile)) {
          setNotifications((prev) => [
            candidateNotice({
              title: 'Document needs resubmission',
              description: `${task.title}: ${note?.trim() || 'Please upload a clearer, valid document.'}`,
              category: 'onboarding',
              to: '/candidate/onboarding',
              suffix: 'onb-reject',
            }),
            ...prev,
          ]);
        }
      }
    },
    [onboardingRecords, candidateProfile],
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
                    reviewHistory: [],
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
        archiveJob,
        restoreJob,
        toggleSaveJob,
        submitApplication,
        withdrawApplication,
        updateApplicationStage,
        updateScreeningStatus,
        createAssessment,
        updateAssessment,
        submitProject,
        saveEvaluationFeedback,
        runMockEvaluation,
        scheduleInterview,
        completeMockInterview,
        recordDecision,
        createOffer,
        updateOfferStatus,
        updateOnboardingTask,
        uploadOnboardingDocument,
        reviewOnboardingTask,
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
