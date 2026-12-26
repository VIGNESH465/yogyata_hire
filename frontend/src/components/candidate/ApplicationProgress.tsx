import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { APPLICATION_STAGES, Application } from '../../types';
import { ApplicationNextStep, isTerminalStage } from '../../utils/candidate';
import { getStageIndex } from '../../utils/format';
import { StatusBadge } from '../common/StatusBadge';

interface ApplicationProgressProps {
  app: Application;
  nextStep?: ApplicationNextStep | null;
  compact?: boolean;
}

export function ApplicationProgress({ app, nextStep, compact = false }: ApplicationProgressProps) {
  const terminal = isTerminalStage(app.stage);
  const idx = terminal ? APPLICATION_STAGES.length : getStageIndex(app.stage, APPLICATION_STAGES);

  return (
    <div className="space-y-4">
      {terminal ? (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-brand-100 bg-surface-muted/60 p-3 text-xs text-brand-900/70">
          <StatusBadge status={app.stage} />
          <span>
            {app.stage === 'Withdrawn'
              ? 'You withdrew this application, so the hiring workflow is closed.'
              : 'This application was not selected to continue. Review the timeline for details.'}
          </span>
        </div>
      ) : (
        <div
          className={`grid gap-2 ${
            compact ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
          }`}
        >
          {APPLICATION_STAGES.map((stage, i) => (
            <div key={stage} className="min-w-0">
              <div
                className={`h-1.5 rounded-full ${
                  i < idx ? 'bg-emerald-500' : i === idx ? 'bg-brand-600' : 'bg-brand-100'
                }`}
              />
              <span
                className={`mt-1.5 block truncate text-[10px] ${
                  i === idx
                    ? 'font-bold text-brand-700'
                    : i < idx
                      ? 'font-medium text-brand-900/75'
                      : 'text-brand-900/40'
                }`}
                title={stage}
              >
                {stage}
              </span>
            </div>
          ))}
        </div>
      )}

      {nextStep && (
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">Next step</p>
            <p className="mt-0.5 text-sm font-semibold text-brand-900">{nextStep.label}</p>
            <p className="mt-0.5 text-xs text-brand-900/65">{nextStep.description}</p>
          </div>
          <Link
            to={nextStep.to}
            className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-bold text-brand-700 hover:underline sm:self-center"
          >
            {nextStep.cta}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
