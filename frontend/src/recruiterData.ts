export type JobStatus = 'Published' | 'Draft' | 'Closed';

export interface RecruiterJob {
  id: string;
  title: string;
  department: string;
  type: string;
  place: string;
  skills: string[];
  deadline: string;
  exp: string;
  about: string;
  duties: string[];
  eligibility: string;
  status: JobStatus;
  createdAt: string;
}

export interface ScreeningBreakdown {
  criterion: string;
  score: number;
  note: string;
}

export interface CandidateApplication {
  id: string;
  jobId: string;
  name: string;
  email: string;
  phone: string;
  education: string;
  skills: string[];
  experience: string;
  resumeName: string;
  applied: string;
  stage: number; // 0: Applied, 1: Under review, 2: Shortlisted, 3: Assessment, 4: Decision
  recruiterNote: string;
  screeningScore: number;
  screeningSummary: string;
  strengths: string[];
  gaps: string[];
  screeningBreakdown: ScreeningBreakdown[];
}

export interface RecruiterAssessment {
  id: string;
  jobId: string;
  title: string;
  due: string;
  about: string;
  needs: string[];
}

export interface CandidateSubmission {
  id: string;
  assessmentId: string;
  applicationId: string;
  fileName: string;
  submittedAt: string;
  status: 'Waiting for evaluation' | 'Evaluated';
}

export interface ProjectEvaluation {
  id: string;
  submissionId: string;
  applicationId: string;
  jobId: string;
  title: string;
  summary: string;
  scores: [string, number][];
  findings: string[];
  technicalFeedback: string;
  recruiterFeedback: string;
}

export type DecisionOutcome = 'Shortlisted' | 'Hold' | 'Selected' | 'Rejected';

export interface DecisionRecord {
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

export interface RecruiterOffer {
  id: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  compensation: string;
  expiresAt: string;
  sentAt: string;
  status: OfferStatus;
  notes: string;
}

export type DocStatus = 'Pending' | 'Uploaded' | 'Verified' | 'Needs re-upload';

export interface OnboardingDoc {
  name: string;
  fileName?: string;
  status: DocStatus;
}

export interface OnboardingRecord {
  id: string;
  candidateName: string;
  jobTitle: string;
  startDate: string;
  docs: OnboardingDoc[];
}

export interface RecruiterProfile {
  Name: string;
  Email: string;
  Role: string;
  Company: string;
  Department: string;
  Location: string;
}

export const recruiterStages = ['Applied', 'Under review', 'Shortlisted', 'Assessment', 'Decision'];

export const recruiterJobs: RecruiterJob[] = [
  {
    id: '1',
    title: 'Frontend Developer',
    department: 'Engineering',
    type: 'Full-time',
    place: 'Chennai',
    skills: ['React', 'TypeScript', 'Tailwind CSS'],
    deadline: '2027-01-15',
    exp: '0–2 years',
    about: 'Build the web interface of our analytics product.',
    duties: ['Build reusable React components', 'Make screens work on mobile and desktop'],
    eligibility: 'Degree in computer science or related field, or equivalent project work.',
    status: 'Published',
    createdAt: '2026-12-01',
  },
  {
    id: '2',
    title: 'Backend Developer',
    department: 'Platform',
    type: 'Full-time',
    place: 'Bengaluru',
    skills: ['Python', 'FastAPI', 'PostgreSQL'],
    deadline: '2027-01-20',
    exp: '1–3 years',
    about: 'Design APIs for a logistics platform.',
    duties: ['Write and test APIs', 'Model database tables'],
    eligibility: 'Degree in engineering or equivalent experience.',
    status: 'Published',
    createdAt: '2026-12-05',
  },
  {
    id: '3',
    title: 'UI/UX Design Intern',
    department: 'Design',
    type: 'Internship',
    place: 'Remote',
    skills: ['Figma', 'Prototyping'],
    deadline: '2027-01-05',
    exp: 'No experience needed',
    about: 'Help design mobile and web screens.',
    duties: ['Create wireframes', 'Join user research sessions'],
    eligibility: 'Students and recent graduates with a portfolio.',
    status: 'Draft',
    createdAt: '2026-12-10',
  },
  {
    id: '4',
    title: 'QA Engineer',
    department: 'Quality',
    type: 'Full-time',
    place: 'Hyderabad',
    skills: ['Playwright', 'TypeScript', 'API Testing'],
    deadline: '2026-12-15',
    exp: '1–2 years',
    about: 'Automate end-to-end and API regression suites.',
    duties: ['Write Playwright tests', 'Track release quality'],
    eligibility: 'Experience with web test automation.',
    status: 'Closed',
    createdAt: '2026-11-15',
  },
];

export const recruiterApps: CandidateApplication[] = [
  {
    id: '201',
    jobId: '1',
    name: 'Aarav Nair',
    email: 'aarav.nair@example.com',
    phone: '+91 98400 11223',
    education: 'B.E. Computer Science, Anna University, 2025',
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'],
    experience: '1 year (Frontend Intern & Junior Dev)',
    resumeName: 'aarav_nair_resume.pdf',
    applied: '2026-12-14',
    stage: 3,
    recruiterNote: 'Strong React component structure; proceed to project evaluation.',
    screeningScore: 88,
    screeningSummary: 'High alignment with React, TypeScript, and Tailwind CSS requirements.',
    strengths: ['Production React + TypeScript experience', 'Responsive Tailwind CSS portfolio'],
    gaps: ['Limited automated frontend testing mentioned'],
    screeningBreakdown: [
      { criterion: 'Core skills match', score: 92, note: 'Covers React, TypeScript, and Tailwind CSS.' },
      { criterion: 'Experience relevance', score: 85, note: '1 year of directly relevant frontend work.' },
      { criterion: 'Project depth', score: 86, note: 'Built an analytics dashboard with reusable hooks.' },
    ],
  },
  {
    id: '202',
    jobId: '1',
    name: 'Meera Krishnan',
    email: 'meera.k@example.com',
    phone: '+91 98401 33445',
    education: 'B.Tech IT, PSG Tech, 2026',
    skills: ['React', 'JavaScript', 'CSS', 'HTML'],
    experience: 'Fresher (2 academic web projects)',
    resumeName: 'meera_krishnan_cv.pdf',
    applied: '2026-12-16',
    stage: 2,
    recruiterNote: 'Good fundamentals; verify TypeScript familiarity in assessment.',
    screeningScore: 76,
    screeningSummary: 'Solid React and CSS foundation; TypeScript experience is not listed.',
    strengths: ['Clean UI projects', 'Strong HTML/CSS accessibility basics'],
    gaps: ['No TypeScript listed on resume', 'No industry internship yet'],
    screeningBreakdown: [
      { criterion: 'Core skills match', score: 74, note: 'React and CSS present; TypeScript missing.' },
      { criterion: 'Experience relevance', score: 72, note: 'Fresher with academic projects.' },
      { criterion: 'Project depth', score: 82, note: 'Well-documented student portal project.' },
    ],
  },
  {
    id: '203',
    jobId: '2',
    name: 'Rohan Deshmukh',
    email: 'rohan.d@example.com',
    phone: '+91 98200 55667',
    education: 'B.E. Electronics, Pune University, 2024',
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker'],
    experience: '2 years (Backend Developer)',
    resumeName: 'rohan_deshmukh_resume.pdf',
    applied: '2026-12-18',
    stage: 4,
    recruiterNote: 'Strong API and SQL modeling background; ready for final selection.',
    screeningScore: 91,
    screeningSummary: 'Meets all required backend skills and experience range.',
    strengths: ['2 years with Python and FastAPI', 'PostgreSQL schema optimization'],
    gaps: ['No major gaps identified'],
    screeningBreakdown: [
      { criterion: 'Core skills match', score: 95, note: 'Matches Python, FastAPI, and PostgreSQL.' },
      { criterion: 'Experience relevance', score: 90, note: '2 years in logistics backend services.' },
      { criterion: 'Project depth', score: 88, note: 'Designed high-throughput REST endpoints.' },
    ],
  },
  {
    id: '204',
    jobId: '2',
    name: 'Divya Sharma',
    email: 'divya.sharma@example.com',
    phone: '+91 98111 77889',
    education: 'M.Sc. Computer Science, Delhi University, 2025',
    skills: ['Python', 'Django', 'MySQL'],
    experience: '1 year (Software Engineer)',
    resumeName: 'divya_sharma_cv.pdf',
    applied: '2026-12-19',
    stage: 1,
    recruiterNote: '',
    screeningScore: 79,
    screeningSummary: 'Strong Python and relational DB background; Django instead of FastAPI.',
    strengths: ['Solid Python fundamentals', 'Relational database experience'],
    gaps: ['No FastAPI or PostgreSQL specifically listed'],
    screeningBreakdown: [
      { criterion: 'Core skills match', score: 78, note: 'Python & SQL match; framework differs.' },
      { criterion: 'Experience relevance', score: 80, note: '1 year backend engineering.' },
      { criterion: 'Project depth', score: 79, note: 'Built inventory REST APIs in Django.' },
    ],
  },
];

export const recruiterAssessments: RecruiterAssessment[] = [
  {
    id: 'a1',
    jobId: '1',
    title: 'Task tracker web app',
    due: '2026-12-30',
    about: 'Build a small app where a user can add, complete and delete tasks.',
    needs: [
      'Use React and TypeScript',
      'Work on mobile and desktop',
      'Include a README with setup steps',
      'Leave out node_modules from the ZIP',
    ],
  },
  {
    id: 'a2',
    jobId: '2',
    title: 'Shipment status REST API',
    due: '2027-01-04',
    about: 'Create a FastAPI service with endpoints to create and track shipments.',
    needs: [
      'Use Python 3.11+ and FastAPI',
      'Include SQLite or PostgreSQL schema',
      'Add unit tests for core endpoints',
    ],
  },
];

export const recruiterSubmissions: CandidateSubmission[] = [
  {
    id: 's1',
    assessmentId: 'a1',
    applicationId: '201',
    fileName: 'aarav-task-tracker.zip',
    submittedAt: '2026-12-20, 4:15 pm',
    status: 'Evaluated',
  },
  {
    id: 's2',
    assessmentId: 'a1',
    applicationId: '202',
    fileName: 'meera-task-app.zip',
    submittedAt: '2026-12-21, 11:30 am',
    status: 'Waiting for evaluation',
  },
];

export const recruiterEvaluations: ProjectEvaluation[] = [
  {
    id: 'e1',
    submissionId: 's1',
    applicationId: '201',
    jobId: '1',
    title: 'Task tracker web app — Aarav Nair',
    summary: 'A working React + TypeScript app with clear component folders. Error handling and documentation need minor improvements.',
    scores: [
      ['Requirements met', 90],
      ['Code quality', 82],
      ['Project structure', 86],
      ['Documentation', 70],
    ],
    findings: [
      'One component handles both state persistence and list rendering',
      'Empty-state message could be clearer for first-time users',
    ],
    technicalFeedback: 'Extract localStorage persistence into a custom hook and add unit tests for task filtering.',
    recruiterFeedback: 'Strong submission; recommended for final selection round.',
  },
];

export const decisionHistory: DecisionRecord[] = [
  {
    id: 'd1',
    applicationId: '201',
    candidateName: 'Aarav Nair',
    jobTitle: 'Frontend Developer',
    outcome: 'Shortlisted',
    reason: 'Strong React/TypeScript screening score and clean portfolio.',
    decidedBy: 'Priya Menon',
    decidedAt: '16 Dec 2026, 10:30 am',
  },
  {
    id: 'd2',
    applicationId: '203',
    candidateName: 'Rohan Deshmukh',
    jobTitle: 'Backend Developer',
    outcome: 'Selected',
    reason: 'Meets all FastAPI and PostgreSQL requirements with 2 years experience.',
    decidedBy: 'Priya Menon',
    decidedAt: '21 Dec 2026, 3:45 pm',
  },
];

export const recruiterOffers: RecruiterOffer[] = [
  {
    id: 'o1',
    applicationId: '203',
    candidateName: 'Rohan Deshmukh',
    jobTitle: 'Backend Developer',
    compensation: '₹8,50,000 per year',
    expiresAt: '2027-01-10',
    sentAt: '2026-12-22',
    status: 'Pending',
    notes: 'Standard full-time offer with Bengaluru hybrid schedule.',
  },
];

export const onboardingRecords: OnboardingRecord[] = [
  {
    id: 'ob1',
    candidateName: 'Ananya Rao',
    jobTitle: 'Frontend Developer',
    startDate: '2027-01-06',
    docs: [
      { name: 'Identity proof', fileName: 'ananya_pan.pdf', status: 'Verified' },
      { name: 'Degree certificate', fileName: 'ananya_degree.pdf', status: 'Uploaded' },
      { name: 'Bank details', status: 'Pending' },
      { name: 'Passport photo', fileName: 'ananya_photo.jpg', status: 'Verified' },
    ],
  },
];

export let recruiterProfile: RecruiterProfile = {
  Name: 'Priya Menon',
  Email: 'priya.menon@nimbuslabs.in',
  Role: 'Talent Acquisition Lead',
  Company: 'Nimbus Labs',
  Department: 'People Operations',
  Location: 'Chennai, India',
};

export function updateRecruiterProfile(next: RecruiterProfile) {
  recruiterProfile = next;
}
