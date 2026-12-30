import { useCallback, useEffect, useState } from 'react';
import { Upload, Link as LinkIcon } from 'lucide-react';
import { projectService } from '../../services/projectService';
import type { ProjectCandidateAssignmentResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function ProjectSubmissionPage() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState<ProjectCandidateAssignmentResponse[]>([]);
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [repoUrls, setRepoUrls] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.listMyAssignments({ page_size: 50 });
      setAssignments(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load project assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (assignment: ProjectCandidateAssignmentResponse) => {
    const file = files[assignment.id];
    const repo_url = repoUrls[assignment.id]?.trim();
    if (!file && !repo_url) {
      showToast('Attach a ZIP file or provide a repository URL.', 'error');
      return;
    }
    setBusyId(assignment.id);
    try {
      await projectService.submit(assignment.id, {
        file,
        repo_url: repo_url || undefined,
        notes: notes[assignment.id],
      });
      showToast('Project submitted', 'success', assignment.project_title);
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Submission failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState label="Loading project assignments..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Submission"
        subtitle="Upload a validated ZIP archive and/or share a public repository URL. Uploaded code is never executed."
      />

      {assignments.length === 0 ? (
        <EmptyState title="No projects assigned" description="Take-home project assignments will appear here once assigned by a recruiter." />
      ) : (
        <div className="space-y-5">
          {assignments.map((a) => {
            const sub = a.submissions[0];
            return (
              <article key={a.id} className="yg-card space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-900">{a.project_title}</h3>
                    <p className="mt-1 text-sm text-brand-900/75">{a.project_description}</p>
                    {a.project_requirements && (
                      <p className="mt-2 whitespace-pre-line text-xs text-brand-900/65">
                        <strong>Requirements:</strong> {a.project_requirements}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-brand-900/55">
                      Max ZIP size: {a.max_file_size_mb} MB
                      {a.deadline ? ` · Deadline: ${formatDateTime(a.deadline)}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                {sub ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-sm">
                    <p className="font-bold text-emerald-900">Submitted {formatDateTime(sub.submitted_at)}</p>
                    {sub.original_filename && <p className="text-xs text-emerald-800">Archive: {sub.original_filename}</p>}
                    {sub.repo_url && (
                      <p className="flex items-center gap-1 text-xs text-emerald-800">
                        <LinkIcon className="h-3.5 w-3.5" /> {sub.repo_url}
                      </p>
                    )}
                    {sub.notes && <p className="mt-1 text-xs text-emerald-900/80">{sub.notes}</p>}
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-brand-900">
                      ZIP archive (optional if repo URL provided)
                      <input
                        type="file"
                        accept=".zip"
                        className="mt-1 block w-full text-xs"
                        onChange={(e) => setFiles((prev) => ({ ...prev, [a.id]: e.target.files?.[0] }))}
                      />
                    </label>
                    <label className="text-xs font-semibold text-brand-900">
                      Repository URL (optional if ZIP uploaded)
                      <input
                        className="input mt-1 text-sm"
                        placeholder="https://github.com/..."
                        value={repoUrls[a.id] ?? ''}
                        onChange={(e) => setRepoUrls((prev) => ({ ...prev, [a.id]: e.target.value }))}
                      />
                    </label>
                    <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
                      Notes (optional)
                      <textarea
                        className="input mt-1 min-h-20 text-sm"
                        placeholder="Setup instructions or notes for the reviewer..."
                        value={notes[a.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                      />
                    </label>
                    <div>
                      <button
                        type="button"
                        disabled={busyId === a.id}
                        onClick={() => handleSubmit(a)}
                        className="btn text-xs"
                      >
                        <Upload className="h-4 w-4" />
                        {busyId === a.id ? 'Submitting…' : 'Submit project'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
