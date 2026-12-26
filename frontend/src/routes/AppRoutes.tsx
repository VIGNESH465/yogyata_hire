import { Navigate, Route, Routes } from 'react-router-dom';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { CandidateRegisterPage } from '../pages/auth/CandidateRegisterPage';
import { RecruiterRegisterPage } from '../pages/auth/RecruiterRegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { ProtectedRoute } from './ProtectedRoute';
import { DashboardLayout } from '../layouts/DashboardLayout';

// Candidate Portal Pages
import { CandidateDashboardPage } from '../pages/candidate/CandidateDashboardPage';
import { BrowseJobsPage } from '../pages/candidate/BrowseJobsPage';
import { JobDetailsPage } from '../pages/candidate/JobDetailsPage';
import { ApplyJobPage } from '../pages/candidate/ApplyJobPage';
import { MyApplicationsPage } from '../pages/candidate/MyApplicationsPage';
import { ApplicationDetailsPage } from '../pages/candidate/ApplicationDetailsPage';
import { CandidateAssessmentsPage } from '../pages/candidate/CandidateAssessmentsPage';
import { ProjectSubmissionPage } from '../pages/candidate/ProjectSubmissionPage';
import { EvaluationReportsPage } from '../pages/candidate/EvaluationReportsPage';
import { CandidateOffersPage } from '../pages/candidate/CandidateOffersPage';
import { CandidateOnboardingPage } from '../pages/candidate/CandidateOnboardingPage';
import { CandidateProfilePage } from '../pages/candidate/CandidateProfilePage';
import { CandidateNotificationsPage } from '../pages/candidate/CandidateNotificationsPage';
import { CandidateScreeningPage } from '../pages/candidate/CandidateScreeningPage';
import { CandidateInterviewPage } from '../pages/candidate/CandidateInterviewPage';

// Recruiter Portal Pages
import { RecruiterDashboardPage } from '../pages/recruiter/RecruiterDashboardPage';
import { JobManagementPage } from '../pages/recruiter/JobManagementPage';
import { CreateJobPage } from '../pages/recruiter/CreateJobPage';
import { ApplicantManagementPage } from '../pages/recruiter/ApplicantManagementPage';
import { CandidateDetailsPage } from '../pages/recruiter/CandidateDetailsPage';
import { AIResumeScreeningPage } from '../pages/recruiter/AIResumeScreeningPage';
import { CandidateComparisonPage } from '../pages/recruiter/CandidateComparisonPage';
import { AssessmentManagementPage } from '../pages/recruiter/AssessmentManagementPage';
import { ProjectEvaluationPage } from '../pages/recruiter/ProjectEvaluationPage';
import { HiringDecisionsPage } from '../pages/recruiter/HiringDecisionsPage';
import { OfferManagementPage } from '../pages/recruiter/OfferManagementPage';
import { OnboardingManagementPage } from '../pages/recruiter/OnboardingManagementPage';
import { RecruiterProfilePage } from '../pages/recruiter/RecruiterProfilePage';
import { RecruiterNotificationsPage } from '../pages/recruiter/RecruiterNotificationsPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Single-page public website — legacy page URLs redirect to Home sections */}
      <Route path="/" element={<HomePage />} />
      <Route path="/about" element={<Navigate to="/#about" replace />} />
      <Route path="/features" element={<Navigate to="/#platform" replace />} />
      <Route path="/yogyata" element={<Navigate to="/" replace />} />

      {/* Authentication */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register/candidate" element={<CandidateRegisterPage />} />
      <Route path="/register/recruiter" element={<RecruiterRegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Legacy redirect support */}
      <Route path="/applicant/*" element={<Navigate to="/candidate/dashboard" replace />} />

      {/* Candidate Portal (Protected — Candidate role only) */}
      <Route
        path="/candidate/*"
        element={
          <ProtectedRoute allowedRole="candidate">
            <DashboardLayout role="candidate">
              <Routes>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<CandidateDashboardPage />} />
                <Route path="jobs" element={<BrowseJobsPage />} />
                <Route path="jobs/:id" element={<JobDetailsPage />} />
                <Route path="apply/:id" element={<ApplyJobPage />} />
                <Route path="applications" element={<MyApplicationsPage />} />
                <Route path="applications/:id" element={<ApplicationDetailsPage />} />
                <Route path="screening" element={<CandidateScreeningPage />} />
                <Route path="interviews" element={<CandidateInterviewPage />} />
                <Route path="assessments" element={<CandidateAssessmentsPage />} />
                <Route path="submissions" element={<ProjectSubmissionPage />} />
                <Route path="evaluations" element={<EvaluationReportsPage />} />
                <Route path="offers" element={<CandidateOffersPage />} />
                <Route path="onboarding" element={<CandidateOnboardingPage />} />
                <Route path="profile" element={<CandidateProfilePage />} />
                <Route path="notifications" element={<CandidateNotificationsPage />} />
                <Route path="*" element={<Navigate to="dashboard" replace />} />
              </Routes>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      {/* Recruiter Portal (Protected — Recruiter role only) */}
      <Route
        path="/recruiter/*"
        element={
          <ProtectedRoute allowedRole="recruiter">
            <DashboardLayout role="recruiter">
              <Routes>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<RecruiterDashboardPage />} />
                <Route path="jobs" element={<JobManagementPage />} />
                <Route path="jobs/create" element={<CreateJobPage />} />
                <Route path="jobs/:id/edit" element={<CreateJobPage />} />
                <Route path="applicants" element={<ApplicantManagementPage />} />
                <Route path="applications" element={<Navigate to="/recruiter/applicants" replace />} />
                <Route path="candidates/:id" element={<CandidateDetailsPage />} />
                <Route path="screening" element={<AIResumeScreeningPage />} />
                <Route path="comparison" element={<CandidateComparisonPage />} />
                <Route path="assessments" element={<AssessmentManagementPage />} />
                <Route path="project-evaluation" element={<ProjectEvaluationPage />} />
                <Route path="submissions" element={<Navigate to="/recruiter/project-evaluation" replace />} />
                <Route path="evaluations" element={<Navigate to="/recruiter/project-evaluation" replace />} />
                {/* AI Interview has been removed from the recruiter workspace for now. */}
                <Route path="interviews" element={<Navigate to="/recruiter/dashboard" replace />} />
                <Route path="decisions" element={<HiringDecisionsPage />} />
                <Route path="selection" element={<Navigate to="/recruiter/decisions" replace />} />
                <Route path="offers" element={<OfferManagementPage />} />
                <Route path="onboarding" element={<OnboardingManagementPage />} />
                <Route path="profile" element={<RecruiterProfilePage />} />
                <Route path="notifications" element={<RecruiterNotificationsPage />} />
                <Route path="*" element={<Navigate to="dashboard" replace />} />
              </Routes>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
