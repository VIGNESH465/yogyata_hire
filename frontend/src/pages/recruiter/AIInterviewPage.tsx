import { useState, type FormEvent } from 'react';
import { Sparkles, PlusCircle, Calendar, Clock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { AIInterview } from '../../types';
import { formatDate } from '../../utils/format';

export function AIInterviewPage() {
  const { interviews, applications, scheduleInterview } = useAppData();
  const { showToast } = useToast();

  const [configOpen, setConfigOpen] = useState(false);
  const [report, setReport] = useState<AIInterview | null>(null);

  const [applicationId, setApplicationId] = useState(applications[0]?.id ?? '');
  const [scheduledDate, setScheduledDate] = useState('2027-01-08');
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [difficulty, setDifficulty] = useState<'Entry' | 'Intermediate' | 'Senior'>('Entry');
  const [focusAreas, setFocusAreas] = useState('Core Fundamentals, Problem Solving, System Thinking');
  const [questionCount, setQuestionCount] = useState(5);

  const handleSchedule = (e: FormEvent) => {
    e.preventDefault();
    scheduleInterview({
      applicationId,
      scheduledDate,
      durationMinutes,
      difficulty,
      focusAreas: focusAreas.split(',').map((s) => s.trim()).filter(Boolean),
      questionCount,
    });
    showToast('AI Interview configured', 'success', 'Interview session added to schedule (demo).');
    setConfigOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Interview"
        subtitle="Configure structured AI-led interview sessions, track candidate status, and review response reports."
        actions={
          <button type="button" onClick={() => setConfigOpen(true)} className="btn">
            <PlusCircle className="h-4 w-4" />
            Configure Interview
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {interviews.map((iv) => (
          <article key={iv.id} className="yg-card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    {iv.jobTitle}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                    {iv.candidateName}
                  </h3>
                </div>
                <StatusBadge status={iv.status} />
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-brand-900/65">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-brand-600" />
                  {formatDate(iv.scheduledDate)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-brand-600" />
                  {iv.durationMinutes} min · {iv.questionCount} Qs
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {iv.focusAreas.map((area) => (
                  <span key={area} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-800">
                    {area}
                  </span>
                ))}
              </div>

              {iv.overallScore && (
                <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                  <span className="font-bold">Response score: {iv.overallScore}/100</span>
                  <p className="mt-1 text-emerald-800/85">{iv.summary}</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setReport(iv)}
              className="btn-secondary mt-5 w-full py-2 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {iv.status === 'Completed' ? 'View Interview Report' : 'View Configuration'}
            </button>
          </article>
        ))}
      </div>

      {/* Configure Modal */}
      <Modal open={configOpen} onClose={() => setConfigOpen(false)} title="Configure AI Interview" size="md">
        <form onSubmit={handleSchedule} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Candidate</label>
            <select value={applicationId} onChange={(e) => setApplicationId(e.target.value)} className="input">
              {applications.map((a) => (
                <option key={a.id} value={a.id}>{a.candidateName}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Scheduled date</label>
              <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Duration (minutes)</label>
              <input type="number" min={10} max={60} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'Entry' | 'Intermediate' | 'Senior')} className="input">
                <option value="Entry">Entry</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Senior">Senior</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Question count</label>
              <input type="number" min={3} max={12} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))} className="input" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Focus areas (comma-separated)</label>
            <input value={focusAreas} onChange={(e) => setFocusAreas(e.target.value)} className="input" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setConfigOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn">Save Interview Plan</button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        open={Boolean(report)}
        onClose={() => setReport(null)}
        title={report ? `${report.candidateName} — ${report.jobTitle}` : 'Interview Report'}
        subtitle={report ? `Status: ${report.status} · Difficulty: ${report.difficulty}` : ''}
        size="lg"
      >
        {report && (
          <div className="space-y-4 text-sm">
            {report.summary ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-brand-50 p-4">
                  <p className="font-bold text-brand-900">Summary ({report.overallScore}/100)</p>
                  <p className="mt-1 text-brand-900/75">{report.summary}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-brand-100 p-3 text-center">
                    <p className="text-[11px] font-semibold text-brand-900/55">Communication</p>
                    <p className="mt-1 font-display text-xl font-extrabold text-brand-700">{report.communicationScore ?? report.overallScore}%</p>
                  </div>
                  <div className="rounded-xl border border-brand-100 p-3 text-center">
                    <p className="text-[11px] font-semibold text-brand-900/55">Technical</p>
                    <p className="mt-1 font-display text-xl font-extrabold text-brand-700">{report.technicalScore ?? report.overallScore}%</p>
                  </div>
                  <div className="rounded-xl border border-brand-100 p-3 text-center">
                    <p className="text-[11px] font-semibold text-brand-900/55">Problem Solving</p>
                    <p className="mt-1 font-display text-xl font-extrabold text-brand-700">{report.problemSolvingScore ?? report.overallScore}%</p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-brand-900/65">
                This interview has not been completed yet. Once finished, question-by-question response transcripts and insights will appear here.
              </p>
            )}

            {report.questions.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-bold text-brand-900">Interview Transcript &amp; Insights</h4>
                {report.questions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-brand-100 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-brand-900">{q.question}</p>
                      <span className="shrink-0 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                        {q.sampleScore}/100
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-brand-600">{q.category}</p>
                    {q.candidateAnswer && (
                      <p className="mt-2 rounded-lg bg-surface-muted p-3 text-xs text-brand-900/80">
                        <strong>Transcript:</strong> {q.candidateAnswer}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-brand-900/70">{q.insight}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
