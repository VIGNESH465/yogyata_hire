import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Calendar, FileDown, FileText, Undo2, Clock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { OfferStatusTimeline, OfferLetterDocument } from '../../components/offers/OfferLetterDocument';
import { Offer, OfferStatus } from '../../types';
import { formatDate, formatDateTime } from '../../utils/format';
import { getEffectiveOfferStatus, getOfferStatusCounts } from '../../utils/offers';
import { cn } from '../../utils/cn';

const STATUS_FILTERS: Array<{ value: '' | OfferStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Accepted', label: 'Accepted' },
  { value: 'Declined', label: 'Declined' },
  { value: 'Withdrawn', label: 'Withdrawn' },
  { value: 'Expired', label: 'Expired' },
];

export function OfferManagementPage() {
  const { offers, applications, jobs, recruiterProfile, createOffer, updateOfferStatus } = useAppData();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'' | OfferStatus>('');
  const [previewOffer, setPreviewOffer] = useState<Offer | null>(null);
  const [withdrawOffer, setWithdrawOffer] = useState<Offer | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [applicationId, setApplicationId] = useState(applications[0]?.id ?? '');
  const [compensation, setCompensation] = useState('₹8,50,000 per year');
  const [joiningDate, setJoiningDate] = useState('2027-02-10');
  const [expiresAt, setExpiresAt] = useState('2027-01-20');
  const [workMode, setWorkMode] = useState('Hybrid · Chennai');
  const [notes, setNotes] = useState('');

  const counts = useMemo(() => getOfferStatusCounts(offers), [offers]);
  const filteredOffers = offers.filter((offer) =>
    statusFilter ? getEffectiveOfferStatus(offer) === statusFilter : true,
  );

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const app = applications.find((a) => a.id === applicationId);
    const job = jobs.find((j) => j.id === app?.jobId);
    if (!app || !job) return;
    if (!compensation.trim() || !joiningDate || !expiresAt) {
      showToast('Complete the offer details', 'error', 'Compensation, joining date, and expiry date are required.');
      return;
    }
    if (joiningDate < expiresAt) {
      showToast('Check the dates', 'error', 'The joining date should be on or after the offer expiry date.');
      return;
    }
    createOffer({
      applicationId: app.id,
      candidateName: app.candidateName,
      jobId: job.id,
      jobTitle: job.title,
      company: recruiterProfile.company,
      compensation: compensation.trim(),
      joiningDate,
      expiresAt,
      workMode: workMode.trim() || job.workMode,
      notes: notes.trim() || 'Standard offer generated via Yogyata demo portal.',
    });
    showToast('Offer created', 'success', `Offer sent to ${app.candidateName} (demo).`);
    setNotes('');
    setOpen(false);
    setStatusFilter('');
  };

  const handleDownload = async (offer: Offer) => {
    setDownloadingId(offer.id);
    try {
      const { downloadOfferPdf } = await import('../../utils/offerPdf');
      await downloadOfferPdf(offer);
      showToast('PDF generated', 'success', `Offer letter for ${offer.candidateName} downloaded.`);
    } catch {
      showToast('PDF generation failed', 'error', 'Could not generate the PDF in this browser. Try the preview instead.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleWithdraw = () => {
    if (!withdrawOffer) return;
    updateOfferStatus(withdrawOffer.id, 'Withdrawn', 'Recruiter');
    showToast('Offer withdrawn', 'success', `${withdrawOffer.candidateName}'s offer has been withdrawn.`);
    setWithdrawOffer(null);
  };

  return (
    <div>
      <PageHeader
        title="Offer Management"
        subtitle="Create structured job offers, generate PDF letters, and track candidate acceptance statuses."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Offer
          </button>
        }
      />

      {/* Status counters / filters */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_FILTERS.map((filter) => {
          const count = filter.value === '' ? offers.length : counts[filter.value];
          const active = statusFilter === filter.value;
          return (
            <button
              key={filter.label}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              aria-pressed={active}
              className={cn(
                'rounded-2xl border p-4 text-left transition-all',
                active
                  ? 'border-brand-600 bg-brand-50 shadow-sm ring-1 ring-brand-500'
                  : 'border-brand-100 bg-white hover:border-brand-300',
              )}
            >
              <p className="text-xs font-semibold text-brand-900/60">{filter.label}</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-brand-900">{count}</p>
            </button>
          );
        })}
      </div>

      {filteredOffers.length === 0 ? (
        <div className="yg-card p-8 text-center text-sm text-brand-900/60">
          {statusFilter
            ? `No ${statusFilter.toLowerCase()} offers. Try selecting All.`
            : 'No offers yet. Create one to get started.'}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredOffers.map((offer) => {
            const effectiveStatus = getEffectiveOfferStatus(offer);
            const app = applications.find((a) => a.id === offer.applicationId);
            const respondedEvent = [...(offer.statusHistory ?? [])]
              .reverse()
              .find((event) => event.status === effectiveStatus && event.status !== 'Pending');
            return (
              <article key={offer.id} className="yg-card flex flex-col gap-4 p-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{offer.jobTitle}</p>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                      {app ? (
                        <Link to={`/recruiter/candidates/${app.id}`} className="hover:text-brand-600 hover:underline">
                          {offer.candidateName}
                        </Link>
                      ) : (
                        offer.candidateName
                      )}
                    </h3>
                  </div>
                  <StatusBadge status={effectiveStatus} />
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-brand-50/50 p-4 text-xs">
                  <div>
                    <p className="text-brand-900/55">Compensation</p>
                    <p className="mt-0.5 text-sm font-bold text-brand-900">{offer.compensation}</p>
                  </div>
                  <div>
                    <p className="text-brand-900/55">Work Mode</p>
                    <p className="mt-0.5 text-sm font-semibold text-brand-900">{offer.workMode}</p>
                  </div>
                </div>

                <p className="text-sm text-brand-900/70">{offer.notes}</p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-900/60">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" />
                    Joining: {formatDate(offer.joiningDate)}
                  </span>
                  <span>Expires: {formatDate(offer.expiresAt)}</span>
                  <span>Sent: {formatDate(offer.sentAt)}</span>
                </div>

                {effectiveStatus === 'Accepted' && (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    Accepted {respondedEvent ? formatDateTime(respondedEvent.at) : formatDate(offer.respondedAt ?? offer.sentAt)}
                  </p>
                )}
                {effectiveStatus === 'Declined' && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                    Declined {respondedEvent ? formatDateTime(respondedEvent.at) : formatDateTime(offer.respondedAt ?? offer.sentAt)}
                  </p>
                )}
                {effectiveStatus === 'Expired' && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Expired after {formatDate(offer.expiresAt)} without a candidate response.
                  </p>
                )}

                <details className="rounded-xl border border-brand-100 bg-white p-3">
                  <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-brand-900/60">
                    Status history
                  </summary>
                  <div className="mt-3">
                    <OfferStatusTimeline offer={offer} compact />
                  </div>
                </details>

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-brand-100 pt-4">
                  <button
                    type="button"
                    onClick={() => handleDownload(offer)}
                    disabled={downloadingId === offer.id}
                    className="btn px-3 py-1.5 text-xs disabled:cursor-wait disabled:opacity-70"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {downloadingId === offer.id ? 'Generating…' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewOffer(offer)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  {effectiveStatus === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => setWithdrawOffer(offer)}
                      className="btn-ghost px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Withdraw
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create candidate offer" size="lg">
        <form onSubmit={handleCreate} noValidate className="space-y-4">
          <div>
            <label htmlFor="offer-candidate" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Candidate
            </label>
            <select
              id="offer-candidate"
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              className="input"
            >
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.candidateName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="offer-comp" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Compensation
              </label>
              <input id="offer-comp" value={compensation} onChange={(e) => setCompensation(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="offer-work" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Work mode &amp; location
              </label>
              <input id="offer-work" value={workMode} onChange={(e) => setWorkMode(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="offer-joining" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Joining date
              </label>
              <input id="offer-joining" type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="offer-expiry" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Offer expiration
              </label>
              <input id="offer-expiry" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="input" />
            </div>
          </div>
          <div>
            <label htmlFor="offer-notes" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Notes
            </label>
            <textarea
              id="offer-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input resize-none"
              placeholder="Terms shared with the candidate in the offer letter…"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn">
              Send Offer (Demo)
            </button>
          </div>
        </form>
      </Modal>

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
        open={Boolean(withdrawOffer)}
        title="Withdraw this offer?"
        description={
          withdrawOffer
            ? `The pending offer to ${withdrawOffer.candidateName} for ${withdrawOffer.jobTitle} will be withdrawn. The candidate will no longer be able to accept it.`
            : ''
        }
        confirmLabel="Withdraw offer"
        tone="danger"
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawOffer(null)}
      />
    </div>
  );
}
