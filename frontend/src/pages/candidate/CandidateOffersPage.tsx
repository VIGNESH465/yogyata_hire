import { useState } from 'react';
import { Calendar, MapPin, CheckCircle2, XCircle, Gift, FileText } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { Offer } from '../../types';
import { formatDate } from '../../utils/format';

export function CandidateOffersPage() {
  const { offers, candidateProfile, updateOfferStatus } = useAppData();
  const { showToast } = useToast();
  const [confirmState, setConfirmState] = useState<{ offerId: string; status: 'Accepted' | 'Declined' } | null>(null);
  const [previewOffer, setPreviewOffer] = useState<Offer | null>(null);

  const mine = offers.filter(
    (o) => o.candidateName === candidateProfile.name || o.applicationId === 'app-201',
  );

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

  return (
    <div>
      <PageHeader
        title="Offers"
        subtitle="Review employment offer terms, joining dates, and respond before expiration."
      />

      {mine.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="No offers available yet"
          description="When a hiring team extends an offer, full details will appear here."
        />
      ) : (
        <div className="space-y-5">
          {mine.map((offer) => (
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
                <StatusBadge status={offer.status} />
              </div>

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

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-brand-100 pt-5">
                <button
                  type="button"
                  onClick={() => setPreviewOffer(offer)}
                  className="btn-secondary"
                >
                  <FileText className="h-4 w-4" />
                  View Offer Document
                </button>
                {offer.status === 'Pending' ? (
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
                ) : (
                  <p className="text-sm font-semibold text-brand-900/75">
                    You have {offer.status.toLowerCase()} this offer (demo preview).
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
          <div className="space-y-4 rounded-xl border border-brand-100 bg-surface-subtle p-6 text-sm leading-relaxed text-brand-900/80">
            <p className="font-display text-lg font-extrabold text-brand-900">{previewOffer.company}</p>
            <p>Dear <strong>{previewOffer.candidateName}</strong>,</p>
            <p>
              We are pleased to extend an offer for the position of <strong>{previewOffer.jobTitle}</strong> ({previewOffer.workMode}) with annual compensation of <strong>{previewOffer.compensation}</strong> and an expected joining date of <strong>{formatDate(previewOffer.joiningDate)}</strong>.
            </p>
            <p>{previewOffer.notes}</p>
            <p className="text-xs text-brand-900/55">
              Issued on {formatDate(previewOffer.sentAt)} · Please respond by {formatDate(previewOffer.expiresAt)}. Sample frontend preview document.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.status === 'Accepted' ? 'Accept this job offer?' : 'Decline this job offer?'}
        description={
          confirmState?.status === 'Accepted'
            ? 'Confirming acceptance notifies the recruiter team and prepares your onboarding checklist (demo).'
            : 'Are you sure you want to decline this offer? This updates your demo offer status immediately.'
        }
        confirmLabel={confirmState?.status === 'Accepted' ? 'Accept Offer' : 'Decline Offer'}
        tone={confirmState?.status === 'Declined' ? 'danger' : 'brand'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
