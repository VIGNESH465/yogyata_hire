import { Offer } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { formatDate, formatDateTime } from '../../utils/format';
import { getEffectiveOfferStatus, getOfferTimeline } from '../../utils/offers';

/** Shared letter preview used by both the recruiter and candidate offer screens. */
export function OfferLetterDocument({ offer }: { offer: Offer }) {
  const status = getEffectiveOfferStatus(offer);
  return (
    <div className="overflow-hidden rounded-xl border border-brand-100 bg-white text-sm leading-relaxed text-brand-900/80">
      <div className="bg-gradient-to-r from-brand-900 to-brand-700 px-6 py-5 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-200">{offer.company}</p>
        <h4 className="mt-1 font-display text-2xl font-extrabold">Offer of Employment</h4>
      </div>
      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-brand-900/55">
          <span>Reference: {offer.id}</span>
          <span>Issued: {formatDate(offer.sentAt)}</span>
          <span>
            Status: <StatusBadge status={status} />
          </span>
        </div>

        <p>
          Dear <strong className="text-brand-900">{offer.candidateName}</strong>,
        </p>
        <p>
          We are delighted to offer you the position of{' '}
          <strong className="text-brand-900">{offer.jobTitle}</strong> at{' '}
          <strong className="text-brand-900">{offer.company}</strong>. This letter summarises the key
          terms of our offer, which remains open for your response until{' '}
          <strong className="text-brand-900">{formatDate(offer.expiresAt)}</strong>.
        </p>

        <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-brand-100 bg-brand-50/50 p-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold uppercase tracking-wide text-brand-900/50">Position</dt>
            <dd className="mt-0.5 text-sm font-bold text-brand-900">{offer.jobTitle}</dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-brand-900/50">Work mode &amp; location</dt>
            <dd className="mt-0.5 text-sm font-semibold text-brand-900">{offer.workMode}</dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-brand-900/50">Annual compensation</dt>
            <dd className="mt-0.5 text-sm font-bold text-brand-900">{offer.compensation}</dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-brand-900/50">Expected joining date</dt>
            <dd className="mt-0.5 text-sm font-semibold text-brand-900">{formatDate(offer.joiningDate)}</dd>
          </div>
        </dl>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-900/50">Additional terms and notes</p>
          <p className="mt-1">{offer.notes || 'Standard terms apply as discussed with the hiring team.'}</p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-900/50">Next steps</p>
          <p className="mt-1">
            To accept this offer, sign in to the candidate portal and choose &ldquo;Accept Offer&rdquo; before{' '}
            {formatDate(offer.expiresAt)}. You may also decline from the same page. Offers without a response
            after the expiry date are marked as expired.
          </p>
        </div>

        <div className="grid gap-6 border-t border-brand-100 pt-5 text-xs sm:grid-cols-2">
          <div>
            <div className="mb-2 h-8 border-b border-brand-300" aria-hidden="true" />
            <p className="font-semibold text-brand-900">Authorised signatory</p>
            <p className="text-brand-900/55">{offer.company} · Talent Acquisition</p>
          </div>
          <div>
            <div className="mb-2 h-8 border-b border-brand-300" aria-hidden="true" />
            <p className="font-semibold text-brand-900">Candidate acceptance</p>
            <p className="text-brand-900/55">{offer.candidateName}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface OfferStatusTimelineProps {
  offer: Offer;
  compact?: boolean;
}

/** Timeline of every status change, including a computed Expired event when relevant. */
export function OfferStatusTimeline({ offer, compact = false }: OfferStatusTimelineProps) {
  const timeline = getOfferTimeline(offer);
  return (
    <ol className={compact ? 'space-y-2' : 'space-y-3'} aria-label={`Offer status history for ${offer.candidateName}`}>
      {timeline.map((event, index) => (
        <li key={`${event.status}-${event.at}-${index}`} className="flex items-start gap-2.5 text-xs">
          <span
            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={event.status} />
              <span className="font-semibold text-brand-900/70">by {event.by}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-brand-900/50">{formatDateTime(event.at)}</p>
            {event.note && <p className="mt-0.5 text-brand-900/70">{event.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
