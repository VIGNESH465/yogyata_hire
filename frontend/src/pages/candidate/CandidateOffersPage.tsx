import { useState } from 'react';
import { Calendar, MapPin, CheckCircle2, XCircle, Gift, FileText, FileDown, Clock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { OfferLetterDocument, OfferStatusTimeline } from '../../components/offers/OfferLetterDocument';
import { Offer } from '../../types';
import { formatDate } from '../../utils/format';
import { getEffectiveOfferStatus } from '../../utils/offers';

export function CandidateOffersPage() {
  const { offers, candidateProfile, updateOfferStatus } = useAppData();
  const { showToast } = useToast();
  const [confirmState, setConfirmState] = useState<{ offerId: string; status: 'Accepted' | 'Declined' } | null>(null);
  const [previewOffer, setPreviewOffer] = useState<Offer | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const mine = offers
    .filter((o) => o.candidateName === candidateProfile.name || o.applicationId === 'app-201')
    .map((offer) => ({ offer, status: getEffectiveOfferStatus(offer) }))
    .sort((a, b) => {
      const rank = (status: string) => (status === 'Pending' ? 0 : 1);
      const rankDiff = rank(a.status) - rank(b.status);
      if (rankDiff !== 0) return rankDiff;
      return a.offer.expiresAt.localeCompare(b.offer.expiresAt);
    });

  const handleConfirm = () => {
    if (!confirmState) return;
    updateOfferStatus(confirmState.offerId, confirmState.status);
    showToast(
      `Offer ${confirmState.status.toLowerCase()}`,
      confirmState.status === 'Accepted' ? 'success' : 'info',
      'Demo status updated locally.',
    );
    setConfirmState(null);
  };

  const handleDownload = async (offer: Offer) => {
    setDownloadingId(offer.id);
    try {
      const { downloadOfferPdf } = await import('../../utils/offerPdf');
      await downloadOfferPdf(offer);
      showToast('PDF downloaded', 'success', 'Your offer letter PDF was generated locally.');
    } catch {
      showToast('PDF generation failed', 'error', 'Could not generate the PDF in this browser. Try the preview instead.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Offers"
        subtitle="Review employment offer terms, download the PDF letter, and respond before expiration."
      />

      {mine.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="No offers available yet"
          description="When a hiring team extends an offer, full details will appear here."
        />
      ) : (
        <div className="space-y-5">
          {mine.map(({ offer, status }) => (
            <article key={offer.id} className="yg-card p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-start">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                      {offer.company}
                    </span>
                    <h3 className="mt-1 font-display text-2xl font-extrabold text-brand-900">
                      {offer.jobTitle}
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-brand-900/65">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-brand-600" />
                        {offer.workMode}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-brand-600" />
                        Joining: {formatDate(offer.joiningDate)}
                      </span>
                    </div>
                  </div>
                  {status === 'Pending' ? (
                    <DeadlineBadge date={offer.expiresAt} prefix="Respond by" className="shrink-0" />
                  ) : (
                    <StatusBadge status={status} />
                  )}
                </div>

                {status === 'Pending' && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm font-medium text-amber-900">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                    Awaiting your response — accept or decline this offer before{' '}
                    {formatDate(offer.expiresAt)}.
                  </p>
                )}

                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl bg-brand-50/60 p-4">
                    <p className="text-xs font-semibold text-brand-900/55">Compensation</p>
                    <p className="mt-1 font-display text-lg font-extrabold text-brand-900">
                      {offer.compensation}
                    </p>
                  </div>
                  <div className="rounded-xl bg-brand-50/60 p-4">
                    <p className="text-xs font-semibold text-brand-900/55">Offer Sent</p>
                    <p className="mt-1 text-sm font-bold text-brand-900">{formatDate(offer.sentAt)}</p>
                  </div>
                  <div className="rounded-xl bg-brand-50/60 p-4">
                    <p className="text-xs font-semibold text-brand-900/55">Respond By</p>
                    <p className="mt-1 text-sm font-bold text-brand-900">{formatDate(offer.expiresAt)}</p>
                  </div>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-brand-900/75">{offer.notes}</p>

                <div className="mt-5 rounded-xl border border-brand-100 bg-white p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-900/60">
                    Offer status history
                  </p>
                  <OfferStatusTimeline offer={offer} compact />
                </div>

                {status === 'Expired' && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-700">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                    This offer expired on {formatDate(offer.expiresAt)} before a response was recorded, so it can no longer be accepted.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-brand-100 pt-5">
                  <button
                    type="button"
                    onClick={() => setPreviewOffer(offer)}
                    className="btn-secondary"
                  >
                    <FileText className="h-4 w-4" />
                    View Offer Document
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(offer)}
                    disabled={downloadingId === offer.id}
                    className="btn-secondary disabled:cursor-wait disabled:opacity-70"
                  >
                    <FileDown className="h-4 w-4" />
                    {downloadingId === offer.id ? 'Generating…' : 'Download PDF'}
                  </button>
                  {status === 'Pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ offerId: offer.id, status: 'Accepted' })}
                        className="btn"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept Offer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ offerId: offer.id, status: 'Declined' })}
                        className="btn-secondary text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline Offer
                      </button>
                    </>
                  ) : status === 'Expired' ? (
                    <p className="text-sm font-semibold text-slate-600">Acceptance is closed.</p>
                  ) : (
                    <p className="text-sm font-semibold text-brand-900/75">
                      {status === 'Withdrawn'
                        ? 'This offer has been withdrawn by the hiring team.'
                        : `You have ${status.toLowerCase()} this offer.`}
                    </p>
                  )}
                </div>
              </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(previewOffer)}
        onClose={() => setPreviewOffer(null)}
        title="Offer Letter Preview (Demo)"
        subtitle={previewOffer ? `${previewOffer.company} · ${previewOffer.jobTitle}` : ''}
        size="lg"
      >
        {previewOffer && (
          <div className="space-y-4">
            <OfferLetterDocument offer={previewOffer} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleDownload(previewOffer)}
                disabled={downloadingId === previewOffer.id}
                className="btn px-4 py-2 text-xs disabled:cursor-wait disabled:opacity-70"
              >
                <FileDown className="h-3.5 w-3.5" />
                {downloadingId === previewOffer.id ? 'Generating…' : 'Download PDF'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.status === 'Accepted' ? 'Accept this job offer?' : 'Decline this job offer?'}
        description={
          confirmState?.status === 'Accepted'
            ? 'Confirming acceptance records the decision with a timestamp, notifies the recruiter team, and prepares your onboarding checklist (demo).'
            : 'Are you sure you want to decline this offer? This updates your offer status immediately and cannot be undone.'
        }
        confirmLabel={confirmState?.status === 'Accepted' ? 'Accept Offer' : 'Decline Offer'}
        tone={confirmState?.status === 'Declined' ? 'danger' : 'brand'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
