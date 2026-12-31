import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  PlusCircle,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { jobService } from '../../services/jobService';
import { pipelineService } from '../../services/pipelineService';
import type { JobResponse } from '../../types/api';
import type { PipelineRecruiterResponse } from '../../types/pipeline';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { downloadInterviewReportPdf } from '../../utils/interviewReportPdf';
import { formatDate } from '../../utils/format';

export function RecruiterDashboardPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [reports, setReports] = useState<PipelineRecruiterResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jRes, rRes] = await Promise.all([
        jobService.listMyJobs({ page_size: 50 }),
        pipelineService.listRecruiterPipelines().catch(() => [] as PipelineRecruiterResponse[]),
      ]);
      setJobs(jRes.items);
      setReports(rRes);
    } catch (err) {
      setError((err as Error).message || 'Could not load recruiter dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading recruiter dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const activeJobs = jobs.filter((j) => j.status === 'published');
  const clearedCount = reports.filter((r) => r.final_cleared === true).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name ?? 'Recruiter'}`}
        subtitle={`${user?.company ?? 'Organization'} · Overview of your posted roles, currently hiring status, and candidate interview marks.`}
        actions={
          <Link to="/recruiter/jobs/create" className="btn text-xs">
            <PlusCircle className="h-4 w-4" />
            Hire Now
          </Link>
        }
      />

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total Number of Jobs Posted"
          value={jobs.length}
          icon={Briefcase}
          hint={`${activeJobs.length} currently hiring`}
        />
        <StatCard
          label="Candidates Evaluated"
          value={reports.length}
          icon={Users}
          hint={`${clearedCount} cleared interview`}
        />
        <StatCard
          label="Cleared for HR Round"
          value={clearedCount}
          icon={Trophy}
          hint="Ready for Select / Reject"
        />
      </div>

      {/* Currently Hiring (Status) */}
      <section className="yg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Currently Hiring (Status)
          </h2>
          <Link to="/recruiter/jobs/create" className="link text-xs">Hire Now</Link>
        </div>
        {jobs.length === 0 ? (
          <p className="text-sm text-brand-900/60">
            No jobs posted yet. Click <Link to="/recruiter/jobs/create" className="link">Hire Now</Link> to post your first opening.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-brand-100 text-xs font-bold uppercase text-brand-900/55">
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Location</th>
                  <th className="py-2.5 pr-4">Vacancies</th>
                  <th className="py-2.5 pr-4">Posted</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-brand-50/40">
                    <td className="py-3 pr-4 font-bold text-brand-900">
                      <Link to={`/recruiter/jobs/${job.id}/edit`} className="hover:text-brand-600">
                        {job.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-xs text-brand-900/70">
                      {job.location}{job.is_remote ? ' · Remote' : ''}
                    </td>
                    <td className="py-3 pr-4 text-xs font-semibold text-brand-900">
                      {job.openings_count}
                    </td>
                    <td className="py-3 pr-4 text-xs text-brand-900/60">
                      {formatDate(job.published_at ?? job.created_at)}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={job.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Evaluation Reports of Each Candidate with Marks of All Interview Tests */}
      <section className="yg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-900">
            <FileText className="h-5 w-5 text-brand-600" />
            Evaluation Reports of Each Candidate ({reports.length})
          </h2>
        </div>

        {reports.length === 0 ? (
          <p className="text-sm text-brand-900/60">
            No candidate evaluation reports yet. Once candidates apply and complete screening/tests, all marks will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-brand-100 text-xs font-bold uppercase text-brand-900/55">
                  <th className="py-2.5 pr-4">Candidate</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Resume Score</th>
                  <th className="py-2.5 pr-4">Assessment Score</th>
                  <th className="py-2.5 pr-4">Project Test Score</th>
                  <th className="py-2.5 pr-4">Final Score</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-100">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-brand-50/40">
                    <td className="py-3 pr-4">
                      <Link to={`/recruiter/candidates/${r.application_id}`} className="font-bold text-brand-900 hover:text-brand-600">
                        {r.candidate_name}
                      </Link>
                      <p className="text-[11px] text-brand-900/55">{r.candidate_email}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-brand-900/80">
                      {r.job_title}
                    </td>
                    <td className="py-3 pr-4 text-xs font-bold text-brand-900">
                      {r.resume_score != null ? `${r.resume_score.toFixed(0)}/100` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs font-bold text-brand-900">
                      {r.assessment_score != null ? `${r.assessment_score.toFixed(0)}%` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs font-bold text-brand-900">
                      {r.debug_score != null ? `${r.debug_score.toFixed(0)}%` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs font-extrabold text-brand-900">
                      {r.final_overall_score != null ? (
                        <span className={r.final_cleared ? 'text-emerald-700' : 'text-rose-600'}>
                          {r.final_overall_score.toFixed(1)}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={r.recruiter_decision ?? r.stage} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void downloadInterviewReportPdf(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
                          title="Download full Q&A and solution PDF"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </button>
                        <Link
                          to={`/recruiter/candidates/${r.application_id}`}
                          className="btn py-1 px-2.5 text-[11px]"
                        >
                          Review
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
