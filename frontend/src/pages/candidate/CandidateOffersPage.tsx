import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, XCircle } from 'lucide-react';
import { offerService } from '../../services/offerService';
import type { OfferResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfferCountdownTimer } from '../../components/common/OfferCountdownTimer';
import { formatDate } from '../../utils/format';
import { downloadOfferPdf } from '../../utils/offerPdf';

export function CandidateOffersPage() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState<OfferResponse[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await offerService.listMyOffers({ page_size: 50 });
      setOffers(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRespond = async (offer: OfferResponse, action: 'accept' | 'decline') => {
    setBusyId(offer.id);
    try {
      if (action === 'accept') {
        await offerService.acceptOffer(offer.id);
        showToast('Offer accepted', 'success', 'Onboarding record created automatically.');
      } else {
        await offerService.declineOffer(offer.id);
        showToast('Offer declined', 'info');
      }
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState label="Loading offers..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Offers" subtitle="Review employment offers sent to you and respond before expiry." />
      {offers.length === 0 ? (
        <EmptyState title="No offers received" description="Once a recruiter sends you an offer, it will appear here." />
      ) : (
        <div className="space-y-4">
          {offers.map((o) => (
            <article key={o.id} className="yg-card space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-brand-900">{o.job_title}</h3>
                  <p className="text-sm font-semibold text-brand-700">{o.company_name ?? 'Employer'}</p>
                  <p className="mt-1 text-xs text-brand-900/60">
                    {o.compensation_currency} {o.compensation_amount.toLocaleString()} ({o.compensation_period}) · Start {formatDate(o.start_date)} · Valid until {formatDate(o.expires_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {o.status === 'sent' && (
                    <OfferCountdownTimer expiresAt={o.expires_at} onExpire={load} />
                  )}
                  <StatusBadge status={o.status} />
                </div>
              </div>

              {o.terms && <p className="whitespace-pre-line text-sm text-brand-900/80">{o.terms}</p>}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadOfferPdf({
                      id: o.id,
                      applicationId: o.application_id,
                      candidateName: o.candidate_name ?? 'Candidate',
                      jobId: o.job_id,
                      jobTitle: o.job_title,
                      company: o.company_name ?? 'Employer',
                      compensation: `${o.compensation_currency} ${o.compensation_amount.toLocaleString()} (${o.compensation_period})`,
                      joiningDate: o.start_date,
                      expiresAt: o.expires_at,
                      sentAt: o.sent_at ?? o.created_at,
                      workMode: o.work_location ?? o.employment_type.replace('_', ' '),
                      status:
                        o.status === 'accepted'
                          ? 'Accepted'
                          : o.status === 'declined'
                            ? 'Declined'
                            : o.status === 'withdrawn'
                              ? 'Withdrawn'
                              : o.status === 'expired'
                                ? 'Expired'
                                : 'Pending',
                      notes: o.terms ?? '',
                      statusHistory: [],
                    })
                  }
                  className="btn-secondary py-2 text-xs"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </button>
                {o.status === 'sent' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleRespond(o, 'accept')}
                      className="btn py-2 text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Accept Offer
                    </button>
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleRespond(o, 'decline')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-4 w-4" />
                      Decline
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
