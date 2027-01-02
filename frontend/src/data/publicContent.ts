import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  ClipboardList,
  Code2,
  FileText,
  ScanSearch,
  User,
  UserCheck,
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/*                              Platform workflow                             */
/* -------------------------------------------------------------------------- */

export type WorkflowStageId =
  | 'application'
  | 'shortlisting'
  | 'assessment'
  | 'evaluation'
  | 'onboarding';

export interface WorkflowStage {
  id: WorkflowStageId;
  step: string;
  title: string;
  summary: string;
  description: string;
  points: string[];
  icon: LucideIcon;
}

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'application',
    step: '01',
    title: 'Application & Resume Submission',
    summary: 'A centralized portal for open roles and resumes.',
    description:
      'Candidates browse available positions and submit their resumes through a centralized applicant portal.',
    points: [
      'Open roles and application details in one applicant portal',
      'Resumes submitted directly against the chosen role',
      'Application progress visible from initial submission onward',
    ],
    icon: FileText,
  },
  {
    id: 'shortlisting',
    step: '02',
    title: 'AI-Driven Resume Shortlisting',
    summary: 'Clear qualification insights from every resume.',
    description:
      'The system evaluates submitted resumes against defined role criteria, summarizes relevant qualifications, and ranks candidates to assist the hiring team in shortlisting.',
    points: [
      'Resumes evaluated against role-specific criteria',
      'Relevant qualifications summarized clearly',
      'Candidates ranked to support the hiring team’s shortlist',
    ],
    icon: ScanSearch,
  },
  {
    id: 'assessment',
    step: '03',
    title: 'Practical Application Assessment',
    summary: 'Candidates prove their skill on a real project brief.',
    description:
      'Shortlisted candidates are assigned a real-world project brief. Candidates develop a working application using AI-assisted tools, package the source code as a .zip archive, and submit it through the platform.',
    points: [
      'Shortlisted candidates receive a real-world project brief',
      'A working application is built using AI-assisted development tools',
      'Source code is packaged and submitted as a .zip archive',
    ],
    icon: ClipboardList,
  },
  {
    id: 'evaluation',
    step: '04',
    title: 'Automated Project Evaluation',
    summary: 'A structured report on every submitted archive.',
    description:
      'The platform inspects the submitted .zip archive, analyzes code structure, implementation quality, and adherence to project requirements, and generates a structured evaluation report for reviewers.',
    points: [
      'Submitted .zip archive inspected automatically',
      'Code structure, implementation quality, and requirement adherence analyzed',
      'Structured evaluation report generated for reviewers',
    ],
    icon: Code2,
  },
  {
    id: 'onboarding',
    step: '05',
    title: 'Structured Onboarding',
    summary: 'A clear path from offer to day one.',
    description:
      'Selected candidates transition seamlessly into the onboarding phase, where they receive offer documentation, submit verification records, and complete pre-joining requirements.',
    points: [
      'Offer documentation shared and accepted digitally',
      'Verification records submitted through the portal',
      'Pre-joining requirements tracked to completion',
    ],
    icon: UserCheck,
  },
];

/* -------------------------------------------------------------------------- */
/*                                  User roles                                */
/* -------------------------------------------------------------------------- */

export interface RoleItem {
  title: string;
  description: string;
}

export interface RoleInfo {
  id: 'administrator' | 'applicant';
  label: string;
  audience: string;
  tagline: string;
  items: RoleItem[];
  ctaLabel: string;
  ctaTo: string;
  icon: LucideIcon;
}

export const USER_ROLES: RoleInfo[] = [
  {
    id: 'administrator',
    label: 'Administrator',
    audience: 'Recruiters & Hiring Managers',
    tagline: 'Everything needed to run a structured, evidence-based hiring process.',
    items: [
      {
        title: 'Requisition Management',
        description:
          'Create, configure, and publish open positions along with specific evaluation criteria.',
      },
      {
        title: 'Candidate Shortlisting',
        description:
          'Review AI-generated candidate rankings, resume summaries, and qualification insights.',
      },
      {
        title: 'Assessment Management',
        description:
          'Define project briefs, review submitted .zip project archives, and examine automated evaluation scorecards.',
      },
      {
        title: 'Onboarding Administration',
        description:
          'Issue offer letters, verify submitted candidate documentation, and monitor onboarding completion status.',
      },
    ],
    ctaLabel: 'Request recruiter access',
    ctaTo: '/register/recruiter',
    icon: Briefcase,
  },
  {
    id: 'applicant',
    label: 'Applicant',
    audience: 'Candidates',
    tagline: 'A clear path from discovering a role to completing pre-joining steps.',
    items: [
      {
        title: 'Application Portal',
        description:
          'Browse open roles, submit resumes, and monitor application progress in real time.',
      },
      {
        title: 'Assessment Submission',
        description:
          'Access assigned project specifications, build the required application, and upload the completed .zip archive.',
      },
      {
        title: 'Onboarding Portal',
        description:
          'Review and accept offers, upload required verification documents, and complete assigned onboarding tasks.',
      },
    ],
    ctaLabel: 'Create candidate account',
    ctaTo: '/register/candidate',
    icon: User,
  },
];

/* -------------------------------------------------------------------------- */
/*                                    FAQ                                     */
/* -------------------------------------------------------------------------- */

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What is Yogyata?',
    answer:
      'Yogyata is an end-to-end, AI-powered recruitment and onboarding platform designed to streamline candidate screening, practical project assessments, and employee induction through an objective, merit-based workflow.',
  },
  {
    question: 'How does the end-to-end Yogyata workflow work?',
    answer:
      'The workflow spans five stages: Application and Resume Submission, AI-Driven Resume Shortlisting, Practical Application Assessment, Automated Project Evaluation, and Structured Onboarding.',
  },
  {
    question: 'Who are the user roles in Yogyata?',
    answer:
      'Yogyata provides dedicated portals for three roles: Candidates browse roles, submit resumes and .zip projects, complete assessments, accept offers, and finish onboarding; Recruiters manage job postings, review AI-assisted rankings and evaluations, issue offers, and track hiring; and Administrators verify recruiter accounts and oversee platform access.',
  },
  {
    question: 'How are resumes shortlisted?',
    answer:
      'Submitted resumes are evaluated against defined role criteria. Relevant qualifications are summarized and candidates are ranked to assist the hiring team during shortlisting.',
  },
  {
    question: 'What happens during the practical application assessment?',
    answer:
      'Shortlisted candidates receive a real-world project brief. They build a working application using AI-assisted development tools, package the source code as a .zip archive, and submit it through the platform.',
  },
  {
    question: 'How are submitted .zip project archives evaluated?',
    answer:
      'The platform inspects the submitted archive for code structure, implementation quality, and adherence to project requirements, then generates a structured evaluation report for reviewers.',
  },
  {
    question: 'Does AI make the final hiring decision?',
    answer:
      'No. AI-assisted resume screening and automated project evaluation act as decision-support tools for the hiring team. Reviewers remain responsible for evaluating the report and making hiring decisions.',
  },
  {
    question: 'What is included in structured onboarding?',
    answer:
      'Selected candidates receive offer documentation, submit required verification records, and complete pre-joining requirements. Administrators verify documents and track onboarding completion.',
  },
  {
    question: 'How do candidates track applications and receive updates?',
    answer:
      'Candidates can follow every stage of their application from one portal. Important updates—including application confirmations, interview progress, offer letters, and status changes—arrive directly in the Inbox with an unread indicator so nothing is missed.',
  },
  {
    question: 'How does recruiter access and account security work?',
    answer:
      'Recruiters register and wait for administrator verification before posting jobs or managing applicants. Each role has separate access permissions, and users can update their password anytime from Account and Security.',
  },
];
