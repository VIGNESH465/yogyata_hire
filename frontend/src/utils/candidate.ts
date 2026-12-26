import {
  Application,
  ApplicationStage,
  ApplicationStageEvent,
  Assessment,
  CandidateProfile,
  EvaluationReport,
  Job,
  Offer,
  OnboardingRecord,
  ProjectSubmission,
} from '../types';
import { DeadlineInfo, getDeadlineInfo, parseDateValue, toIsoString } from './dates';
import { formatDate } from './format';
import { getEffectiveOfferStatus } from './offers';

/** Matches the demo pattern used across candidate pages (email match + seeded demo fallback). */
export function isCandidateApplication(app: Application, profile: CandidateProfile): boolean {
  return app.candidateEmail === profile.email || app.id === 'app-201';
}

export function getCandidateApplications(
  applications: Application[],
  profile: CandidateProfile,
): Application[] {
  return applications.filter((app) => isCandidateApplication(app, profile));
}

export function getApplicationTimeline(app: Application): ApplicationStageEvent[] {
  const events: ApplicationStageEvent[] =
    app.stageHistory && app.stageHistory.length > 0
      ? app.stageHistory.map((event) => ({ ...event }))
      : [
          {
            stage: 'Applied',
            at: toIsoString(app.appliedAt),
            by: 'Candidate',
            note: 'Application submitted.',
          },
          ...(app.stage !== 'Applied'
            ? [
                {
                  stage: app.stage,
                  at: toIsoString(app.appliedAt),
                  by: 'System' as const,
                  note: `Current status recorded from existing demo data.`,
                },
              ]
            : []),
        ];
  return events.sort(
    (a, b) => (parseDateValue(a.at)?.getTime() ?? 0) - (parseDateValue(b.at)?.getTime() ?? 0),
  );
}

export function getLatestStageEvent(app: Application): ApplicationStageEvent | undefined {
  const timeline = getApplicationTimeline(app);
  return timeline[timeline.length - 1];
}

export function isTerminalStage(stage: ApplicationStage): boolean {
  return stage === 'Rejected' || stage === 'Withdrawn';
}

export interface ApplicationNextStep {
  label: string;
  description: string;
  to: string;
  cta: string;
}

export function getApplicationNextStep(
  app: Application,
  context: {
    submissions: ProjectSubmission[];
    evaluations: EvaluationReport[];
    offers: Offer[];
    assessments: Assessment[];
  },
): ApplicationNextStep {
  const { submissions, evaluations, offers, assessments } = context;
  const appSubs = submissions
    .filter((s) => s.applicationId === app.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const latestSub = appSubs[0];
  const hasEvaluation = latestSub
    ? evaluations.some((ev) => ev.submissionId === latestSub.id)
    : evaluations.some((ev) => ev.applicationId === app.id);
  const assignedAssessments = assessments.filter(
    (asm) => asm.assignedCandidateIds.includes(app.id) && asm.jobId === app.jobId,
  );
  const offer = offers.find((o) => o.applicationId === app.id);

  switch (app.stage) {
    case 'Withdrawn':
      return {
        label: 'Application withdrawn',
        description: 'You withdrew this application. Browse open roles if you want to apply again.',
        to: '/candidate/jobs',
        cta: 'Browse jobs',
      };
    case 'Rejected':
      return {
        label: 'Application closed',
        description: 'The hiring team did not move forward with this application. Review the timeline and feedback.',
        to: `/candidate/applications/${app.id}`,
        cta: 'Review details',
      };
    default:
      break;
  }

  // An offer supersedes earlier workflow steps regardless of the recorded stage.
  if (offer) {
    const offerStatus = getEffectiveOfferStatus(offer);
    if (offerStatus === 'Pending') {
      return {
        label: 'Respond to your job offer',
        description: `Review the offer from ${offer.company} and accept or decline before ${formatDate(offer.expiresAt)}.`,
        to: '/candidate/offers',
        cta: 'Review offer',
      };
    }
    if (offerStatus === 'Accepted') {
      return {
        label: 'Complete onboarding requirements',
        description: 'Upload your pending documents and complete checklist items before your joining date.',
        to: '/candidate/onboarding',
        cta: 'Open onboarding',
      };
    }
    return {
      label: `Offer ${offerStatus.toLowerCase()}`,
      description:
        offerStatus === 'Declined'
          ? 'You declined this offer. You can continue browsing other open roles.'
          : 'This offer is no longer active. Contact the recruiter if you have questions.',
      to: '/candidate/offers',
      cta: 'View offers',
    };
  }

  switch (app.stage) {
    case 'Applied':
    case 'AI Screening':
      return {
        label: 'Resume screening in progress',
        description:
          'Your resume is being screened against the role requirements. A recruiter will review the results next.',
        to: '/candidate/screening',
        cta: 'View screening feedback',
      };
    case 'Shortlisted':
    case 'Assessment Pending':
      if (latestSub) {
        return hasEvaluation
          ? {
              label: 'Evaluation report ready',
              description: 'Your project submission has been evaluated. Review your feedback and report.',
              to: '/candidate/evaluations',
              cta: 'Open evaluation reports',
            }
          : {
              label: 'Project under evaluation',
              description: 'Your archive was received and is waiting for evaluation by the hiring team.',
              to: '/candidate/submissions',
              cta: 'View submission',
            };
      }
      if (assignedAssessments.length > 0) {
        return {
          label: 'Complete your practical assessment',
          description: `Upload your project ZIP for ${assignedAssessments[0].title} before the deadline.`,
          to: '/candidate/submissions',
          cta: 'Go to submission',
        };
      }
      return {
        label: 'Shortlisted — next steps pending',
        description: 'The hiring team has shortlisted your profile and will share assessment details soon.',
        to: '/candidate/assessments',
        cta: 'View assessments',
      };
    case 'Assessment Completed':
      if (hasEvaluation) {
        return {
          label: assignedAssessments.length > 0 ? 'Evaluation complete — recruiter review' : 'Evaluation report ready',
          description: 'Your project evaluation is available. The recruiter will confirm the next stage.',
          to: '/candidate/evaluations',
          cta: 'Open evaluation reports',
        };
      }
      return {
        label: 'Awaiting project evaluation',
        description: 'Your submission was received. You will be notified once the evaluation report is ready.',
        to: '/candidate/submissions',
        cta: 'View submission status',
      };
    case 'Interview':
      return {
        label: 'Prepare for your AI Interview',
        description: 'Your interview session is ready. Review the format and complete it before the scheduled date.',
        to: '/candidate/interviews',
        cta: 'Open AI Interview',
      };
    case 'Selected':
      return {
        label: 'Selected — offer being prepared',
        description: 'The hiring team selected you. Your offer letter will appear here when issued.',
        to: '/candidate/offers',
        cta: 'Check offers',
      };
    default:
      return {
        label: 'Application in review',
        description: 'Track this application for the latest updates from the hiring team.',
        to: `/candidate/applications/${app.id}`,
        cta: 'View details',
      };
  }
}

export interface DeadlineCandidate {
  days: number | null;
  label: string;
  state: DeadlineInfo['state'];
  shortLabel: string;
}

export type CandidateDeadlineKind = 'Assessment' | 'Offer' | 'Application' | 'Onboarding';

export interface CandidateDeadline {
  id: string;
  kind: CandidateDeadlineKind;
  title: string;
  subtitle: string;
  date: string;
  info: DeadlineInfo;
  to: string;
}

export function getCandidateDeadlines(input: {
  applications: Application[];
  assessments: Assessment[];
  submissions: ProjectSubmission[];
  offers: Offer[];
  jobs: Job[];
  onboardingRecords: OnboardingRecord[];
  profile: CandidateProfile;
  now?: Date;
}): CandidateDeadline[] {
  const { applications, assessments, submissions, offers, jobs, onboardingRecords, profile } = input;
  const now = input.now ?? new Date();
  const myApps = getCandidateApplications(applications, profile);
  const myAppIds = new Set(myApps.map((a) => a.id));
  const deadlines: CandidateDeadline[] = [];

  for (const asm of assessments) {
    const assignedToMe = asm.assignedCandidateIds.some((appId) => myAppIds.has(appId));
    if (!assignedToMe || asm.status !== 'Active') continue;
    const submitted = submissions.some(
      (s) => s.assessmentId === asm.id && myAppIds.has(s.applicationId),
    );
    if (submitted) continue;
    const job = jobs.find((j) => j.id === asm.jobId);
    deadlines.push({
      id: `assessment-${asm.id}`,
      kind: 'Assessment',
      title: asm.title,
      subtitle: job?.company ?? 'Practical assessment',
      date: asm.dueDate,
      info: getDeadlineInfo(asm.dueDate, now),
      to: '/candidate/submissions',
    });
  }

  for (const offer of offers) {
    if (!isOfferMine(offer, profile)) continue;
    if (getEffectiveOfferStatus(offer, now) !== 'Pending') continue;
    deadlines.push({
      id: `offer-${offer.id}`,
      kind: 'Offer',
      title: `${offer.jobTitle} offer response`,
      subtitle: `${offer.company} · Accept or decline`,
      date: offer.expiresAt,
      info: getDeadlineInfo(offer.expiresAt, now),
      to: '/candidate/offers',
    });
  }

  for (const app of myApps) {
    if (isTerminalStage(app.stage) || app.stage === 'Selected') continue;
    const job = jobs.find((j) => j.id === app.jobId);
    if (!job || job.status !== 'Published' || job.archivedAt) continue;
    deadlines.push({
      id: `application-${app.id}`,
      kind: 'Application',
      title: `${job.title} application window`,
      subtitle: `${job.company} · Open role deadline`,
      date: job.deadline,
      info: getDeadlineInfo(job.deadline, now),
      to: `/candidate/jobs/${job.id}`,
    });
  }

  const myRecord =
    onboardingRecords.find((r) => r.candidateEmail === profile.email) ?? onboardingRecords[0];
  if (myRecord) {
    deadlines.push({
      id: `onboarding-${myRecord.id}`,
      kind: 'Onboarding',
      title: 'Onboarding & joining date',
      subtitle: myRecord.jobTitle,
      date: myRecord.startDate,
      info: getDeadlineInfo(myRecord.startDate, now),
      to: '/candidate/onboarding',
    });
  }

  return deadlines.sort((a, b) => {
    const aTime = parseDateValue(a.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bTime = parseDateValue(b.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

export type PendingTaskKind = 'assessment' | 'offer' | 'onboarding' | 'profile';

export interface CandidatePendingTask {
  id: string;
  kind: PendingTaskKind;
  title: string;
  description: string;
  to: string;
  cta: string;
  urgent?: boolean;
}

export function getCandidatePendingTasks(input: {
  applications: Application[];
  assessments: Assessment[];
  submissions: ProjectSubmission[];
  offers: Offer[];
  onboardingRecords: OnboardingRecord[];
  profile: CandidateProfile;
  profileCompletion: number;
  now?: Date;
}): CandidatePendingTask[] {
  const {
    applications,
    assessments,
    submissions,
    offers,
    onboardingRecords,
    profile,
    profileCompletion,
  } = input;
  const now = input.now ?? new Date();
  const tasks: CandidatePendingTask[] = [];
  const myApps = getCandidateApplications(applications, profile);
  const myAppIds = new Set(myApps.map((a) => a.id));

  for (const asm of assessments) {
    if (asm.status !== 'Active') continue;
    const assignedToMe = asm.assignedCandidateIds.some((appId) => myAppIds.has(appId));
    if (!assignedToMe) continue;
    const submitted = submissions.some(
      (s) => s.assessmentId === asm.id && myAppIds.has(s.applicationId),
    );
    if (submitted) continue;
    const info = getDeadlineInfo(asm.dueDate, now);
    tasks.push({
      id: `task-assessment-${asm.id}`,
      kind: 'assessment',
      title: `Submit project: ${asm.title}`,
      description: `${info.label} · Due ${formatDate(asm.dueDate)}`,
      to: '/candidate/submissions',
      cta: 'Upload ZIP',
      urgent: info.state === 'Overdue' || info.state === 'Due soon',
    });
  }

  for (const offer of offers) {
    if (!isOfferMine(offer, profile)) continue;
    if (getEffectiveOfferStatus(offer, now) !== 'Pending') continue;
    const info = getDeadlineInfo(offer.expiresAt, now);
    tasks.push({
      id: `task-offer-${offer.id}`,
      kind: 'offer',
      title: `Respond to offer: ${offer.jobTitle}`,
      description: `${offer.company} · ${info.label} (expires ${formatDate(offer.expiresAt)})`,
      to: '/candidate/offers',
      cta: 'Review offer',
      urgent: info.state === 'Overdue' || info.state === 'Due soon',
    });
  }

  const myRecord =
    onboardingRecords.find((r) => r.candidateEmail === profile.email) ?? onboardingRecords[0];
  if (myRecord) {
    for (const task of myRecord.tasks) {
      const needsAction = task.status === 'Pending' || task.status === 'Needs re-upload';
      if (!needsAction) continue;
      const resubmit = task.status === 'Needs re-upload';
      tasks.push({
        id: `task-onboarding-${myRecord.id}-${task.id}`,
        kind: 'onboarding',
        title: `${resubmit ? 'Resubmit' : 'Upload'} ${task.title}`,
        description: resubmit
          ? task.rejectionReason ?? 'Your recruiter requested a corrected document.'
          : `${task.category} requirement${task.required ? ' · Required' : ' · Optional'}`,
        to: '/candidate/onboarding',
        cta: resubmit ? 'Resubmit' : 'Upload',
        urgent: resubmit && task.required,
      });
    }
  }

  if (profileCompletion < 100) {
    tasks.push({
      id: 'task-profile-complete',
      kind: 'profile',
      title: 'Complete your profile',
      description: `Your profile is ${profileCompletion}% complete. Add missing details to improve screening feedback.`,
      to: '/candidate/profile',
      cta: 'Update profile',
    });
  }
  if (!profile.resumeFileId) {
    tasks.push({
      id: 'task-profile-resume',
      kind: 'profile',
      title: 'Upload your resume file',
      description: 'Store a PDF, DOC, or DOCX resume so it can be previewed and reused when applying.',
      to: '/candidate/profile',
      cta: 'Manage resume',
    });
  }
  if (!profile.phone?.trim() || !profile.location?.trim() || profile.skills.length === 0) {
    tasks.push({
      id: 'task-profile-details',
      kind: 'profile',
      title: 'Add contact details and skills',
      description: 'Recruiters use your phone, location, and skills when reviewing applications.',
      to: '/candidate/profile',
      cta: 'Update details',
    });
  }

  return tasks;
}

function isOfferMine(offer: Offer, profile: CandidateProfile): boolean {
  return offer.candidateName === profile.name || offer.applicationId === 'app-201';
}

export interface ScreeningProgressStep {
  id: string;
  label: string;
  description: string;
  state: 'complete' | 'current' | 'upcoming';
}

export function getScreeningProgress(app: Application): ScreeningProgressStep[] {
  const advanced = ['Shortlisted', 'Assessment Pending', 'Assessment Completed', 'Interview', 'Selected', 'Rejected'];
  const withdrawn = app.stage === 'Withdrawn';
  const screeningDone = app.screeningStatus !== 'Pending' || advanced.includes(app.stage);
  const reviewDone = ['Shortlisted', 'Assessment Pending', 'Assessment Completed', 'Interview', 'Selected'].includes(
    app.stage,
  );
  const outcomeDone = app.stage === 'Selected' || app.stage === 'Rejected';

  const resumeStep: ScreeningProgressStep = {
    id: 'received',
    label: 'Resume received',
    description: `Application submitted${app.appliedAt ? ` on ${formatDate(app.appliedAt)}` : ''}.`,
    state: 'complete',
  };

  const screeningStep: ScreeningProgressStep = {
    id: 'screening',
    label: 'AI screening',
    description: screeningDone
      ? 'Your resume was compared with the job skills and requirements.'
      : withdrawn
        ? 'Screening stopped because the application was withdrawn.'
        : 'Your resume is being compared with the job skills and requirements.',
    state: screeningDone ? 'complete' : withdrawn ? 'upcoming' : 'current',
  };

  const reviewStep: ScreeningProgressStep = {
    id: 'review',
    label: 'Recruiter review',
    description: reviewDone
      ? 'A recruiter reviewed your screening feedback and updated your application.'
      : withdrawn
        ? 'Recruiter review stopped because the application was withdrawn.'
        : screeningDone
          ? 'A recruiter is reviewing your profile against the role.'
          : 'A recruiter will review your profile after screening completes.',
    state: reviewDone ? 'complete' : withdrawn ? 'upcoming' : screeningDone ? 'current' : 'upcoming',
  };

  let outcomeDescription = 'Hiring team outcome will appear here once the process is complete.';
  if (app.stage === 'Selected') outcomeDescription = 'Selected — offer and onboarding details are available.';
  else if (app.stage === 'Rejected') outcomeDescription = 'Not selected for this role.';
  else if (app.stage === 'Withdrawn') outcomeDescription = 'Application withdrawn.';
  else if (app.stage === 'Interview') outcomeDescription = 'Progressed to the AI Interview stage.';
  else if (app.stage === 'Assessment Completed') outcomeDescription = 'Assessment submitted — evaluation in progress.';
  else if (app.stage === 'Assessment Pending' || app.stage === 'Shortlisted')
    outcomeDescription = 'Shortlisted — practical assessment stage.';

  const outcomeStep: ScreeningProgressStep = {
    id: 'outcome',
    label: 'Outcome',
    description: outcomeDescription,
    state:
      outcomeDone || app.stage === 'Withdrawn'
        ? 'complete'
        : reviewDone
          ? 'current'
          : 'upcoming',
  };

  return [resumeStep, screeningStep, reviewStep, outcomeStep];
}
