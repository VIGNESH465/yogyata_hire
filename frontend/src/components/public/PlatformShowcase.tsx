import { useRef, useState, type KeyboardEvent } from 'react';
import { CheckCircle2, Layers } from 'lucide-react';
import {
  WORKFLOW_STAGES,
  type WorkflowStageId,
} from '../../data/publicContent';
import { WorkflowPreview } from './WorkflowPreview';

export function PlatformShowcase() {
  const [activeId, setActiveId] = useState<WorkflowStageId>('application');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIndex = WORKFLOW_STAGES.findIndex((stage) => stage.id === activeId);
  const activeStage = WORKFLOW_STAGES[activeIndex] ?? WORKFLOW_STAGES[0];
  const ActiveIcon = activeStage.icon;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        nextIndex = (index + 1) % WORKFLOW_STAGES.length;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        nextIndex = (index - 1 + WORKFLOW_STAGES.length) % WORKFLOW_STAGES.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = WORKFLOW_STAGES.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setActiveId(WORKFLOW_STAGES[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      id="platform"
      aria-labelledby="platform-heading"
      className="scroll-mt-24 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
            <Layers className="h-3.5 w-3.5" />
            The Yogyata platform
          </span>
          <h2
            id="platform-heading"
            className="mt-5 font-display text-3xl font-extrabold tracking-tight text-brand-950 sm:text-4xl"
          >
            Five connected stages. One merit-based workflow.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-900/65 sm:text-lg">
            From the first application to the first day on the job, every step lives in one
            place — so recruiters and candidates always know what happens next.
          </p>
        </div>

        <div className="mt-12 overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/25">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-brand-950">Platform overview</p>
                <p className="text-[11px] text-brand-900/55">End-to-end recruitment workflow</p>
              </div>
            </div>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              5 stages
            </span>
          </div>

          <div className="grid lg:grid-cols-12">
            {/* Stage selector */}
            <div className="border-b border-brand-100 bg-brand-50/40 p-3 sm:p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
              <div
                role="tablist"
                aria-label="Platform workflow stages"
                aria-orientation="vertical"
                className="flex flex-col gap-1.5"
              >
                {WORKFLOW_STAGES.map((stage, index) => {
                  const active = stage.id === activeId;
                  const Icon = stage.icon;

                  return (
                    <button
                      key={stage.id}
                      ref={(element) => {
                        tabRefs.current[index] = element;
                      }}
                      id={`platform-tab-${stage.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="platform-panel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => setActiveId(stage.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={
                        'group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
                        (active
                          ? 'border-brand-200 bg-white shadow-soft'
                          : 'border-transparent hover:bg-white/70')
                      }
                    >
                      <span
                        className={
                          'grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors ' +
                          (active
                            ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                            : 'border border-brand-100 bg-white text-brand-600')
                        }
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-brand-500">
                          Stage {stage.step}
                        </span>
                        <span className="mt-0.5 block text-sm font-bold leading-snug text-brand-950">
                          {stage.title}
                        </span>
                        <span className="mt-0.5 hidden text-[11px] leading-snug text-brand-900/55 sm:block">
                          {stage.summary}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={
                          'ml-1 h-2 w-2 shrink-0 rounded-full transition-opacity ' +
                          (active
                            ? 'bg-brand-600 opacity-100'
                            : 'bg-brand-300 opacity-0 group-hover:opacity-100')
                        }
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active stage detail */}
            <div
              id="platform-panel"
              role="tabpanel"
              aria-labelledby={`platform-tab-${activeStage.id}`}
              tabIndex={0}
              className="p-5 focus-visible:outline-none sm:p-8 lg:col-span-8 lg:p-9"
            >
              <div className="flex items-start gap-4">
                <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 sm:grid">
                  <ActiveIcon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">
                    Stage {activeStage.step} of {String(WORKFLOW_STAGES.length).padStart(2, '0')}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-brand-950 sm:text-[28px]">
                    {activeStage.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-brand-900/65 sm:text-[15px]">
                    {activeStage.description}
                  </p>
                </div>
              </div>

              <ul className="mt-6 grid gap-2.5">
                {activeStage.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-brand-900/75">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 rounded-2xl border border-brand-100 bg-brand-50/40 p-3 sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-3 px-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
                    Sample preview
                  </p>
                  <p className="text-[11px] text-brand-900/45">Illustrative data</p>
                </div>
                <WorkflowPreview stageId={activeStage.id} />
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-brand-900/50">
          Select any stage to see how it fits into the workflow.
        </p>
      </div>
    </section>
  );
}
