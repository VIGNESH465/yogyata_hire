import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Lightbulb,
  Loader2,
  Mail,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { pipelineService } from '../../services/pipelineService';
import type { PipelineCandidateResponse } from '../../types/pipeline';
import { useToast } from '../../context/ToastContext';
import { OfferCountdownTimer } from '../common/OfferCountdownTimer';

interface InterviewPipelinePanelProps {
  applicationId: string;
  onStatusChange?: () => void;
  rescreenTrigger?: number;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function InterviewPipelinePanel({
  applicationId,
  onStatusChange,
  rescreenTrigger = 0,
}: InterviewPipelinePanelProps) {
  const { showToast } = useToast();
  const [pipeline, setPipeline] = useState<PipelineCandidateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Progressive vertical reveal: 1=Resume Screening, 2=Assessment Test, 3=Project Test, 4=Final Result
  const [unlockedStep, setUnlockedStep] = useState<number>(1);
  const [analyzingStage, setAnalyzingStage] = useState<number | null>(null);

  // Timers
  const [screeningLeft, setScreeningLeft] = useState(0);
  const [assessmentLeft, setAssessmentLeft] = useState<number | null>(null);
  const [debugLeft, setDebugLeft] = useState<number | null>(null);

  // Active proctored overlays
  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);

  // Candidate inputs
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [revealedHints, setRevealedHints] = useState(0);

  // Anti-cheat tab-switch warning
  const [tabWarning, setTabWarning] = useState<string | null>(null);
  const lastSwitchAtRef = useRef<number>(0);

  const computeInitialStep = (data: PipelineCandidateResponse): number => {
    if (data.stage === 'malpractice_rejected' || data.final_evaluated_at || data.hr_message) return 4;
    if (data.debug_started_at || data.debug_submitted_at) return 3;
    if (data.assessment_started_at || data.assessment_submitted_at) return 2;
    return 1;
  };

  const loadPipeline = useCallback(async () => {
    setError('');
    try {
      const data = await pipelineService.getCandidatePipeline(applicationId);
      setPipeline(data);
      setScreeningLeft(data.screening_seconds_remaining);
      setAssessmentLeft(data.assessment_seconds_remaining);
      setDebugLeft(data.debug_seconds_remaining);
      setUnlockedStep((prev) => Math.max(prev, computeInitialStep(data)));
      if (data.debug_starter_code && !code) {
        setCode(data.debug_candidate_code || data.debug_starter_code);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not load interview pipeline.');
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void loadPipeline();
  }, [loadPipeline]);

  // Trigger a fresh 35-second rescreen whenever parent updates the resume
  useEffect(() => {
    if (rescreenTrigger <= 0) return;
    setLoading(true);
    setUnlockedStep(1);
    pipelineService
      .rescreenApplication(applicationId)
      .then((data) => {
        setPipeline(data);
        setScreeningLeft(data.screening_seconds_remaining);
        onStatusChange?.();
      })
      .catch((err) => showToast((err as Error).message, 'error'))
      .finally(() => setLoading(false));
  }, [rescreenTrigger, applicationId, onStatusChange, showToast]);

  // 35-second resume screening countdown
  useEffect(() => {
    if (screeningLeft <= 0) return;
    const t = window.setInterval(() => {
      setScreeningLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [screeningLeft > 0]);

  // Smooth "Analyzing..." transition before revealing the next stage
  const advanceWithAnalyzing = (fromStep: number, nextStep: number) => {
    setAnalyzingStage(fromStep);
    window.setTimeout(() => {
      setAnalyzingStage(null);
      setUnlockedStep((prev) => Math.max(prev, nextStep));
    }, 1400);
  };

  // Submit helpers
  const submitAssessmentNow = useCallback(
    async (reason?: string) => {
      if (!pipeline || busy) return;
      setBusy(true);
      try {
        const payload = Object.entries(answers).map(([question_id, selected_answer]) => ({
          question_id,
          selected_answer,
        }));
        const updated = await pipelineService.submitAssessment(applicationId, payload, reason);
        setPipeline(updated);
        setAssessmentOpen(false);
        setAssessmentLeft(null);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        }
        // Brief analyzing animation right after submit
        setAnalyzingStage(2);
        window.setTimeout(() => setAnalyzingStage(null), 1500);
        showToast(
          'Assessment Test Completed',
          'success',
          'Complete the Project Test next to see your Final Result.',
        );
        onStatusChange?.();
      } catch (err) {
        showToast((err as Error).message, 'error');
      } finally {
        setBusy(false);
      }
    },
    [pipeline, busy, answers, applicationId, showToast, onStatusChange],
  );

  const submitDebugNow = useCallback(
    async (reason?: string) => {
      if (!pipeline || busy) return;
      setBusy(true);
      try {
        const finalCode = code.trim() || pipeline.debug_starter_code || '# empty';
        const updated = await pipelineService.submitDebugRound(applicationId, finalCode, reason);
        setPipeline(updated);
        setDebugOpen(false);
        setDebugLeft(null);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        }
        setAnalyzingStage(3);
        window.setTimeout(() => setAnalyzingStage(null), 1500);
        showToast(
          'Project Test Completed',
          'success',
          'All three stages completed! Click "Next Stage: Final Result" to view your scores.',
        );
        onStatusChange?.();
      } catch (err) {
        showToast((err as Error).message, 'error');
      } finally {
        setBusy(false);
      }
    },
    [pipeline, busy, code, applicationId, showToast, onStatusChange],
  );

  // 25-minute assessment timer
  useEffect(() => {
    if (!assessmentOpen || assessmentLeft === null) return;
    if (assessmentLeft <= 0) {
      void submitAssessmentNow('Time expired (25 minutes).');
      return;
    }
    const t = window.setInterval(() => {
      setAssessmentLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(t);
  }, [assessmentOpen, assessmentLeft, submitAssessmentNow]);

  // 50-minute debugging timer
  useEffect(() => {
    if (!debugOpen || debugLeft === null) return;
    if (debugLeft <= 0) {
      void submitDebugNow('Time expired (50 minutes).');
      return;
    }
    const t = window.setInterval(() => {
      setDebugLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(t);
  }, [debugOpen, debugLeft, submitDebugNow]);

  // Strict 1-strike tab-switch / fullscreen-exit malpractice guard during Assessment & Project Test
  useEffect(() => {
    const activeStage: 'assessment' | 'debug' | null = assessmentOpen
      ? 'assessment'
      : debugOpen
        ? 'debug'
        : null;
    if (!activeStage) return;

    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 1500);
    const hadFullscreen = () => Boolean(document.fullscreenElement);
    let enteredFullscreen = hadFullscreen();

    const handleViolation = async () => {
      if (!armed) return;
      const now = Date.now();
      if (now - lastSwitchAtRef.current < 1200) return;
      lastSwitchAtRef.current = now;
      try {
        const res = await pipelineService.reportTabSwitch(applicationId, activeStage);
        setPipeline(res.pipeline);
        if (res.auto_submitted) {
          setAssessmentOpen(false);
          setDebugOpen(false);
          setTabWarning(null);
          setUnlockedStep(4);
          if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => undefined);
          }
          showToast('MALPRACTICE DETECTED — Test Failed', 'error', res.message);
          onStatusChange?.();
        } else {
          setTabWarning(res.message);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const onVisibility = () => {
      if (document.hidden) void handleViolation();
    };
    const onBlur = () => void handleViolation();
    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        enteredFullscreen = true;
      } else if (enteredFullscreen) {
        void handleViolation();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearTimeout(armTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [assessmentOpen, debugOpen, applicationId, showToast, onStatusChange]);

  const handleStartAssessment = async () => {
    setBusy(true);
    try {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Continue with tab-switch guard active
      }
      const updated = await pipelineService.startAssessment(applicationId);
      setPipeline(updated);
      setAssessmentLeft(updated.assessment_seconds_remaining ?? 25 * 60);
      setTabWarning(null);
      setAssessmentOpen(true);
      onStatusChange?.();
    } catch (err) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStartDebug = async () => {
    setBusy(true);
    try {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Continue with tab-switch guard active
      }
      const updated = await pipelineService.startDebugRound(applicationId);
      setPipeline(updated);
      setCode(updated.debug_candidate_code || updated.debug_starter_code || '');
      setDebugLeft(updated.debug_seconds_remaining ?? 50 * 60);
      setRevealedHints(0);
      setTabWarning(null);
      setDebugOpen(true);
      onStatusChange?.();
    } catch (err) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-brand-100 bg-brand-50/40 p-5 text-sm text-brand-900/70">
        <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
        Loading your application pipeline...
      </div>
    );
  }
  if (error || !pipeline) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
        {error || 'Pipeline unavailable.'}
      </div>
    );
  }

  // --- Fullscreen Proctored Assessment Overlay ---
  if (assessmentOpen) {
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-6 py-3.5 text-white">
          <div>
            <h2 className="font-display text-base font-bold">
              Assessment Test — {pipeline.job_title}
            </h2>
            <p className="text-xs text-slate-300">
              Do NOT switch tabs · Pass mark: 80% · Answered {answeredCount}/{pipeline.assessment_questions.length}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 px-3 py-1 text-xs font-bold text-rose-200">
              <ShieldAlert className="h-3.5 w-3.5" />
              STRICT: Switching tab = Instant FAIL &amp; Malpractice
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-sm font-bold ${
                (assessmentLeft ?? 0) < 300 ? 'bg-rose-600 text-white' : 'bg-white/15 text-white'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatTimer(assessmentLeft ?? 0)}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitAssessmentNow()}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Send className="mr-1 inline h-3.5 w-3.5" />
              {busy ? 'Evaluating…' : 'Submit Test'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 overflow-y-auto p-6">
          {tabWarning && (
            <div className="flex items-start justify-between gap-3 rounded-xl border-2 border-rose-400 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <span>{tabWarning}</span>
              </div>
              <button type="button" onClick={() => setTabWarning(null)} className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white">
                I Understand
              </button>
            </div>
          )}

          {pipeline.assessment_questions.map((q, idx) => (
            <article key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  {idx + 1}. {q.prompt}
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      q.source === 'resume' ? 'bg-indigo-50 text-indigo-700' : 'bg-sky-50 text-sky-700'
                    }`}
                  >
                    {q.source === 'resume' ? 'From Your Resume' : 'Role Question'}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {q.points} pts
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition ${
                        selected ? 'border-brand-600 bg-brand-50 font-medium text-brand-900' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`pq-${q.id}`}
                        checked={selected}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </article>
          ))}

          <div className="flex justify-end pb-8">
            <button type="button" disabled={busy} onClick={() => void submitAssessmentNow()} className="btn px-6 py-2.5 text-sm">
              <Send className="h-4 w-4" />
              {busy ? 'Evaluating answers…' : 'Submit Assessment'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  // --- Fullscreen Proctored Project Debugging Overlay ---
  if (debugOpen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-6 py-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Project Test — {pipeline.debug_project_title}
            </h2>
            <p className="text-xs text-slate-400">
              Do NOT switch tabs while debugging · Language: {pipeline.debug_language ?? 'python'} · Pass mark: 85%
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 px-3 py-1 text-xs font-bold text-rose-200">
              <ShieldAlert className="h-3.5 w-3.5" />
              STRICT: Switching tab = Instant FAIL &amp; Malpractice
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-sm font-bold ${
                (debugLeft ?? 0) < 300 ? 'bg-rose-600 text-white' : 'bg-slate-800 text-emerald-300'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatTimer(debugLeft ?? 0)}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitDebugNow()}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Send className="mr-1 inline h-3.5 w-3.5" />
              {busy ? 'Evaluating…' : 'Submit Debugged Code'}
            </button>
          </div>
        </header>

        {tabWarning && (
          <div className="mx-6 mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-500 bg-rose-950/90 px-4 py-3 text-xs font-semibold text-rose-100">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              {tabWarning}
            </span>
            <button type="button" onClick={() => setTabWarning(null)} className="rounded bg-rose-600 px-3 py-1 text-xs font-bold text-white">
              Dismiss
            </button>
          </div>
        )}

        <div className="grid flex-1 gap-4 overflow-hidden p-5 lg:grid-cols-12">
          <aside className="space-y-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-4">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400">What This Project Does</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{pipeline.debug_project_overview}</p>
            </section>
            <section className="border-t border-slate-800 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">Problem to Debug</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-200">{pipeline.debug_problem_description}</p>
            </section>
            <section className="border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                  <Lightbulb className="h-4 w-4" /> Small Hints
                </h3>
                {revealedHints < pipeline.debug_hints.length && (
                  <button
                    type="button"
                    onClick={() => setRevealedHints((h) => h + 1)}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Reveal Hint {revealedHints + 1}/{pipeline.debug_hints.length}
                  </button>
                )}
              </div>
              {revealedHints === 0 ? (
                <p className="mt-2 text-xs text-slate-400">Try spotting the bugs first, or click Reveal Hint if needed.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {pipeline.debug_hints.slice(0, revealedHints).map((hint, idx) => (
                    <li key={idx} className="rounded-lg border border-emerald-900/60 bg-emerald-950/40 p-2.5 text-xs text-emerald-100">
                      <strong>Hint {idx + 1}:</strong> {hint}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>

          <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-mono text-slate-200">
                <Code2 className="h-4 w-4 text-sky-400" />
                solution.{pipeline.debug_language === 'javascript' ? 'js' : pipeline.debug_language === 'typescript' ? 'ts' : 'py'}
              </span>
              <button
                type="button"
                onClick={() => setCode(pipeline.debug_starter_code || '')}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" /> Reset code
              </button>
            </div>
            <textarea
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const next = `${code.slice(0, start)}  ${code.slice(end)}`;
                  setCode(next);
                  window.requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = start + 2;
                  });
                }
              }}
              className="flex-1 resize-none bg-slate-950 p-4 font-mono text-sm leading-relaxed text-emerald-100 focus:outline-none"
            />
          </section>
        </div>
      </div>
    );
  }

  // --- Stage Status Helpers ---
  const screeningInProgress = screeningLeft > 0;
  const screeningProgress = Math.min(100, Math.round(((35 - screeningLeft) / 35) * 100));
  const s1Done = !screeningInProgress && pipeline.resume_eligible !== null;
  const s1Passed = !screeningInProgress && pipeline.resume_eligible === true;

  const s2Done = pipeline.assessment_submitted_at !== null;
  const s3Done = pipeline.debug_submitted_at !== null;
  const s4Done = pipeline.final_evaluated_at !== null || pipeline.hr_message !== null;

  const nodeCircle = (done: boolean, passed: boolean, isAnalyzing: boolean) => {
    if (isAnalyzing) {
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-brand-500 bg-brand-50 text-brand-600 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      );
    }
    if (done && passed) {
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
          <Check className="h-5 w-5 stroke-[3]" />
        </div>
      );
    }
    if (done && !passed) {
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm">
          <XCircle className="h-5 w-5" />
        </div>
      );
    }
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-brand-600 bg-white text-brand-700 shadow-sm">
        <Sparkles className="h-4 w-4" />
      </div>
    );
  };

  const isMalpractice = pipeline.stage === 'malpractice_rejected';
  const showStep2 = unlockedStep >= 2 && s1Passed;
  const showStep3 = unlockedStep >= 3 && s2Done && !isMalpractice;
  const showStep4 = unlockedStep >= 4 && (s3Done || isMalpractice || s4Done);

  return (
    <div className="py-2">
      {/* Stage 1: Resume Screening */}
      <div className="flex gap-4">
        <div className="flex flex-col items-center">
          {nodeCircle(s1Done, s1Passed, screeningInProgress || analyzingStage === 1)}
          {(showStep2 || analyzingStage === 1) && (
            <div className={`my-1 w-0.5 flex-1 min-h-[28px] ${s1Passed ? 'bg-emerald-400' : 'bg-slate-200'}`} />
          )}
        </div>
        <div className="mb-4 flex-1 rounded-2xl border border-brand-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-extrabold text-brand-900">
              Resume Screening
            </h3>
            {screeningInProgress ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-mono text-xs font-bold text-amber-800">
                <Clock className="h-3.5 w-3.5 animate-spin" />
                Analyzing… {screeningLeft}s
              </span>
            ) : s1Passed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Completed ({pipeline.resume_score?.toFixed(0)}/100)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
                <XCircle className="h-3.5 w-3.5" /> Below 60/100 ({pipeline.resume_score?.toFixed(0) ?? 0}/100)
              </span>
            )}
          </div>

          {screeningInProgress ? (
            <div className="mt-3 space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <Loader2 className="h-4 w-4 animate-spin" />
                Wait for a minute — analyzing your resume...
              </p>
              <p className="text-xs text-amber-800">
                Screening against <strong>{pipeline.job_title}</strong> (minimum eligibility: 60/100). Ready in{' '}
                <strong className="font-mono">{screeningLeft}s</strong>.
              </p>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-200">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-700"
                  style={{ width: `${screeningProgress}%` }}
                />
              </div>
            </div>
          ) : analyzingStage === 1 ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing resume result &amp; preparing Assessment Test...
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {pipeline.resume_summary && <p className="text-xs text-brand-900/80">{pipeline.resume_summary}</p>}
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg bg-emerald-50/70 p-2.5">
                  <strong className="text-emerald-800">Matched skills:</strong>{' '}
                  {pipeline.matching_skills.join(', ') || 'None detected'}
                </div>
                <div className="rounded-lg bg-amber-50/70 p-2.5">
                  <strong className="text-amber-800">Missing / unverified:</strong>{' '}
                  {pipeline.missing_skills.join(', ') || 'None'}
                </div>
              </div>
              {s1Passed && !showStep2 && (
                <button
                  type="button"
                  onClick={() => advanceWithAnalyzing(1, 2)}
                  className="btn py-2 text-xs"
                >
                  Start Interview (Next Stage: Assessment Test)
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              {!s1Passed && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  Your resume does not suit this job role based on the job requirements and responsibilities. A rejection message has been sent to your Inbox.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stage 2: Assessment Test (HIDDEN until Resume Screening completed & clicked) */}
      {showStep2 && (
        <div className="flex gap-4">
          <div className="flex flex-col items-center">
            {nodeCircle(s2Done, !isMalpractice, analyzingStage === 2)}
            {(showStep3 || analyzingStage === 2) && (
              <div className={`my-1 w-0.5 flex-1 min-h-[28px] ${s2Done && !isMalpractice ? 'bg-emerald-400' : 'bg-slate-200'}`} />
            )}
          </div>
          <div className="mb-4 flex-1 rounded-2xl border border-brand-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-brand-900">
                Assessment Test
              </h3>
              {analyzingStage === 2 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving responses...
                </span>
              ) : s2Done ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                </span>
              ) : (
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  25 mins · Fullscreen Required
                </span>
              )}
            </div>

            {analyzingStage === 2 ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                Recording your Assessment Test &amp; preparing Project Test...
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-brand-900/70">
                  {pipeline.assessment_question_count} personalized questions generated from your resume and the{' '}
                  <strong>{pipeline.job_title}</strong> role. <strong>Fullscreen mode is enforced:</strong> switching tabs or leaving fullscreen once is treated as <strong>malpractice</strong> — test ends immediately, marked FAIL, and rejection is sent to your Inbox.
                </p>
                {pipeline.assessment_auto_submitted_reason && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {pipeline.assessment_auto_submitted_reason}
                  </p>
                )}
                {!s2Done ? (
                  <button type="button" disabled={busy} onClick={() => void handleStartAssessment()} className="btn py-2 text-xs">
                    <Play className="h-3.5 w-3.5" />
                    {pipeline.assessment_started_at ? 'Resume Assessment Test' : 'Start Assessment Test'}
                  </button>
                ) : !isMalpractice && !showStep3 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-brand-900/70">
                      Assessment submitted! Complete the Project Test next — your Final Result will be revealed after all 3 stages are completed.
                    </p>
                    <button type="button" onClick={() => advanceWithAnalyzing(2, 3)} className="btn py-2 text-xs">
                      Next Stage: Project Test
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stage 3: Project Test (HIDDEN until Assessment Test completed & clicked) */}
      {showStep3 && (
        <div className="flex gap-4">
          <div className="flex flex-col items-center">
            {nodeCircle(s3Done, !isMalpractice, analyzingStage === 3)}
            {(showStep4 || analyzingStage === 3) && (
              <div className={`my-1 w-0.5 flex-1 min-h-[28px] ${s3Done && !isMalpractice ? 'bg-emerald-400' : 'bg-slate-200'}`} />
            )}
          </div>
          <div className="mb-4 flex-1 rounded-2xl border border-brand-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-brand-900">
                Project Test
              </h3>
              {analyzingStage === 3 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analyzing all 3 stages...
                </span>
              ) : s3Done ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                </span>
              ) : (
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  50 mins · Fullscreen Required
                </span>
              )}
            </div>

            {analyzingStage === 3 ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing all three stages &amp; preparing Final Result...
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-brand-900/70">
                  <strong>{pipeline.debug_project_title ?? 'AI Debugging Challenge'}</strong> — Debug the particular
                  part of the project using the overview and hints. <strong>Fullscreen mode is enforced:</strong> switching tabs once is treated as <strong>malpractice</strong> — test ends immediately, marked FAIL, and rejection is sent to your Inbox.
                </p>
                {!s3Done ? (
                  <button type="button" disabled={busy} onClick={() => void handleStartDebug()} className="btn py-2 text-xs">
                    <Code2 className="h-3.5 w-3.5" />
                    {pipeline.debug_started_at ? 'Resume Project Test' : 'Start Project Test'}
                  </button>
                ) : !showStep4 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-brand-900/70">
                      All three stages are completed! Click below to view your Final Result and marks breakdown.
                    </p>
                    <button type="button" onClick={() => advanceWithAnalyzing(3, 4)} className="btn py-2 text-xs">
                      Next Stage: Final Result
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stage 4: Final Result (HIDDEN until Project Test completed & clicked) */}
      {showStep4 && (
        <div className="flex gap-4">
          <div className="flex flex-col items-center">
            {nodeCircle(s4Done, pipeline.final_cleared === true, false)}
          </div>
          <div
            className={`flex-1 rounded-2xl border-2 p-5 shadow-sm ${
              pipeline.final_cleared
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-rose-200 bg-rose-50/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-900">
                {pipeline.final_cleared ? (
                  <Trophy className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600" />
                )}
                Final Result
              </h3>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-900 shadow-sm">
                Overall: {pipeline.final_overall_score?.toFixed(1) ?? '—'}% (Cutoff: {(pipeline.final_cutoff_percentage ?? 70).toFixed(0)}%)
              </span>
            </div>

            <p className="mt-2 text-sm font-medium text-brand-900/85">
              {pipeline.final_cleared
                ? pipeline.final_result_message || 'You cleared the interview test! Please wait for the HR round.'
                : pipeline.final_result_message}
            </p>

            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-lg bg-white/80 p-2.5">
                <span className="text-brand-900/60">Resume Screening</span>
                <p className="font-bold text-brand-900">{pipeline.resume_score?.toFixed(0) ?? '—'}/100</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2.5">
                <span className="text-brand-900/60">Assessment Test</span>
                <p className="font-bold text-brand-900">{pipeline.assessment_score?.toFixed(0) ?? '—'}%</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2.5">
                <span className="text-brand-900/60">Project Test</span>
                <p className="font-bold text-brand-900">{pipeline.debug_score?.toFixed(0) ?? '—'}%</p>
              </div>
            </div>

            {pipeline.hr_message && (
              <div className="mt-4 rounded-xl border border-brand-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-brand-900">
                    <Mail className="h-4 w-4 text-brand-600" />
                    HR Message ({pipeline.recruiter_decision === 'selected' ? 'Selected' : 'Update'})
                  </p>
                  {pipeline.recruiter_decision === 'selected' &&
                    pipeline.offer_status === 'sent' &&
                    pipeline.offer_expires_at && (
                      <OfferCountdownTimer expiresAt={pipeline.offer_expires_at} onExpire={loadPipeline} />
                    )}
                </div>
                <p className="whitespace-pre-line text-xs leading-relaxed text-brand-900/80">
                  {pipeline.hr_message}
                </p>
                {pipeline.recruiter_decision === 'selected' && (
                  <Link to="/candidate/inbox" className="btn mt-2 py-1.5 text-xs">
                    Open Inbox to Accept Offer
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
