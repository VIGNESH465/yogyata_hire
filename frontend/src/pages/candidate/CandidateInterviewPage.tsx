import { useEffect, useState } from 'react';
import {
  Mic,
  CheckCircle2,
  AlertTriangle,
  MonitorCheck,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { InterviewQuestion } from '../../types';
import { formatDate } from '../../utils/format';

const DEMO_QUESTIONS: { id: string; category: string; question: string }[] = [
  {
    id: 'dq-1',
    category: 'React Architecture',
    question: 'How do you separate reusable UI components from data fetching and state management in React?',
  },
  {
    id: 'dq-2',
    category: 'TypeScript',
    question: 'What strategies do you use to handle API errors and loading states cleanly in TypeScript forms?',
  },
  {
    id: 'dq-3',
    category: 'Problem Solving',
    question: 'Describe a bug or performance issue you diagnosed in a frontend project and how you verified the fix.',
  },
];

type Phase = 'overview' | 'prep' | 'live' | 'done';

export function CandidateInterviewPage() {
  const { interviews, candidateProfile, completeMockInterview } = useAppData();
  const { showToast } = useToast();

  const myInterview =
    interviews.find((i) => i.candidateName === candidateProfile.name || i.applicationId === 'app-201') ??
    interviews[0];

  const [phase, setPhase] = useState<Phase>(myInterview?.status === 'Completed' ? 'done' : 'overview');
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [focusEvents, setFocusEvents] = useState<string[]>([]);

  // Frontend-only demonstration of tab-switch / focus-change alerts
  useEffect(() => {
    if (phase !== 'live') return;
    const onVisibility = () => {
      if (document.hidden) {
        setFocusEvents((prev) => [
          `Tab hidden at ${new Date().toLocaleTimeString('en-IN')}`,
          ...prev.slice(0, 4),
        ]);
      }
    };
    const onBlur = () => {
      setFocusEvents((prev) => [
        `Window focus changed at ${new Date().toLocaleTimeString('en-IN')}`,
        ...prev.slice(0, 4),
      ]);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [phase]);

  if (!myInterview) return null;

  const activeQ = DEMO_QUESTIONS[stepIndex];
  const progressPct = Math.round(((stepIndex + 1) / DEMO_QUESTIONS.length) * 100);

  const handleNext = () => {
    const currentText = (answers[activeQ.id] ?? '').trim();
    if (!currentText) {
      showToast('Enter a response before continuing', 'error');
      return;
    }
    if (stepIndex < DEMO_QUESTIONS.length - 1) {
      setStepIndex((i) => i + 1);
      return;
    }
    const evaluated: InterviewQuestion[] = DEMO_QUESTIONS.map((q) => {
      const text = answers[q.id] ?? '';
      const score = Math.min(94, Math.max(72, 74 + Math.min(20, Math.floor(text.length / 8))));
      return {
        id: q.id,
        category: q.category,
        question: q.question,
        candidateAnswer: text,
        sampleScore: score,
        insight:
          'Simulated feedback: Clear, structured response saved for recruiter review.',
      };
    });
    completeMockInterview(myInterview.id, evaluated);
    setPhase('done');
    showToast('AI Interview completed (demo)', 'success', 'Your feedback summary is ready.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Interview"
        subtitle="Complete your structured interview session and review feedback summaries."
      />

      {/* Transparent monitoring disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>Frontend demonstration notice:</strong> Live tab-switch and focus-change alerts shown during the interview demo are simple browser events for UI preview only — they do <strong>not</strong> reliably detect cheating or replace human review.
        </p>
      </div>

      {phase === 'overview' && (
        <div className="yg-card space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                {myInterview.jobTitle}
              </p>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-brand-900">
                Structured AI Interview Session
              </h3>
              <p className="mt-2 flex flex-wrap gap-4 text-xs text-brand-900/65">
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-brand-600" />{myInterview.durationMinutes} minutes</span>
                <span>{DEMO_QUESTIONS.length} demo questions</span>
                <span>Scheduled: {formatDate(myInterview.scheduledDate)}</span>
              </p>
            </div>
            <StatusBadge status={myInterview.status} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4 text-sm">
              <p className="font-bold text-brand-900">Instructions</p>
              <ul className="mt-2 space-y-1.5 text-xs text-brand-900/75">
                <li>• Read each question carefully before typing your answer.</li>
                <li>• Focus on real project examples, trade-offs, and clarity.</li>
                <li>• Demo responses are stored locally in your browser.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4 text-sm">
              <p className="flex items-center gap-1.5 font-bold text-brand-900">
                <MonitorCheck className="h-4 w-4 text-brand-600" />
                System readiness
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-emerald-800">
                <li>✓ Modern browser supported</li>
                <li>✓ Interactive text response ready</li>
                <li>✓ No camera or microphone upload required in demo</li>
              </ul>
            </div>
          </div>

          <button type="button" onClick={() => setPhase('prep')} className="btn">
            Proceed to Preparation
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {phase === 'prep' && (
        <div className="yg-card mx-auto max-w-2xl space-y-5 p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <Mic className="h-7 w-7" />
          </div>
          <h3 className="font-display text-2xl font-extrabold text-brand-900">Ready to start?</h3>
          <p className="text-sm text-brand-900/70">
            You will answer {DEMO_QUESTIONS.length} structured questions on{' '}
            <strong>{myInterview.focusAreas.join(', ')}</strong>. You can move through each question at your own pace.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button type="button" onClick={() => setPhase('overview')} className="btn-secondary">
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                setStepIndex(0);
                setFocusEvents([]);
                setPhase('live');
              }}
              className="btn"
            >
              <Sparkles className="h-4 w-4" />
              Start Live Interview Demo
            </button>
          </div>
        </div>
      )}

      {phase === 'live' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="yg-card space-y-5 p-6 sm:p-8 lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                Question {stepIndex + 1} of {DEMO_QUESTIONS.length} · {activeQ.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                Live Demo Session
              </span>
            </div>

            <ProgressBar label="Interview progress" value={progressPct} showValue />

            <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                AI Interviewer
              </p>
              <p className="mt-2 font-display text-lg font-bold text-brand-900">
                {activeQ.question}
              </p>
            </div>

            <div>
              <label htmlFor="iv-response" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Your response
              </label>
              <textarea
                id="iv-response"
                rows={5}
                value={answers[activeQ.id] ?? ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [activeQ.id]: e.target.value }))}
                className="input resize-none"
                placeholder="Type a clear, structured answer…"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button type="button" onClick={handleNext} className="btn">
                {stepIndex === DEMO_QUESTIONS.length - 1 ? 'Submit Interview' : 'Next Question'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          <aside className="space-y-4 lg:col-span-4">
            <div className="yg-card p-5">
              <h4 className="text-sm font-bold text-brand-900">Focus event log (Demo)</h4>
              <p className="mt-1 text-xs text-brand-900/60">
                Switch tabs or click outside the window to preview demo monitoring alerts.
              </p>
              {focusEvents.length === 0 ? (
                <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  No tab/focus changes logged yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {focusEvents.map((ev, i) => (
                    <li key={i} className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                      {ev}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}

      {phase === 'done' && (
        <div className="yg-card space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-2xl font-extrabold text-brand-900">
                  Interview Completed
                </h3>
                <p className="mt-1 text-sm text-brand-900/70">
                  {myInterview.summary ?? 'Your responses have been saved for recruiter review (demo).'}
                </p>
              </div>
            </div>
            <div className="rounded-2xl bg-brand-600 px-5 py-3 text-center text-white">
              <p className="text-[10px] font-bold uppercase tracking-wider text-brand-100">Overall</p>
              <p className="font-display text-3xl font-extrabold">{myInterview.overallScore ?? 84}/100</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <ProgressBar label="Communication" value={myInterview.communicationScore ?? 86} showValue />
            </div>
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <ProgressBar label="Technical Knowledge" value={myInterview.technicalScore ?? 84} showValue />
            </div>
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <ProgressBar label="Problem Solving" value={myInterview.problemSolvingScore ?? 82} showValue />
            </div>
          </div>

          {myInterview.questions.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-display text-base font-bold text-brand-900">Response feedback</h4>
              {myInterview.questions.map((q) => (
                <div key={q.id} className="rounded-xl border border-brand-100 p-4 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-brand-900">{q.question}</p>
                    <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                      {q.sampleScore}/100
                    </span>
                  </div>
                  {q.candidateAnswer && (
                    <p className="mt-2 rounded-lg bg-surface-muted p-3 text-xs text-brand-900/80">
                      <strong>Your answer:</strong> {q.candidateAnswer}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-brand-900/65">{q.insight}</p>
                </div>
              ))}
            </div>
          )}

          <button type="button" onClick={() => setPhase('prep')} className="btn-secondary">
            Retake Demo Interview
          </button>
        </div>
      )}
    </div>
  );
}
