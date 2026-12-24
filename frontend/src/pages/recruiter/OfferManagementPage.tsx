import { useState, type FormEvent } from 'react';
import { PlusCircle, Calendar } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatDate } from '../../utils/format';

export function OfferManagementPage() {
  const { offers, applications, jobs, recruiterProfile, createOffer } = useAppData();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);

  const [applicationId, setApplicationId] = useState(applications[0]?.id ?? '');
  const [compensation, setCompensation] = useState('₹8,50,000 per year');
  const [joiningDate, setJoiningDate] = useState('2027-02-10');
  const [expiresAt, setExpiresAt] = useState('2027-01-20');
  const [workMode, setWorkMode] = useState('Hybrid · Chennai');
  const [notes, setNotes] = useState('');

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const app = applications.find((a) => a.id === applicationId);
    const job = jobs.find((j) => j.id === app?.jobId);
    if (!app || !job) return;
    createOffer({
      applicationId: app.id,
      candidateName: app.candidateName,
      jobId: job.id,
      jobTitle: job.title,
      company: recruiterProfile.company,
      compensation,
      joiningDate,
      expiresAt,
      workMode,
      notes: notes.trim() || 'Standard offer generated via Yogyata demo portal.',
    });
    showToast('Offer created', 'success', `Offer sent to ${app.candidateName} (demo).`);
    setNotes('');
    setOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Offer Management"
        subtitle="Create structured job offers and track candidate acceptance statuses."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Offer
          </button>
        }
      />

      <div className="grid gap-5 md:grid-cols-2">
        {offers.map((offer) => (
          <article key={offer.id} className="yg-card space-y-4 p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{offer.jobTitle}</p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                  {offer.candidateName}
                </h3>
              </div>
              <StatusBadge status={offer.status} />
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

            <div className="flex flex-wrap gap-4 border-t border-brand-100 pt-3 text-xs text-brand-900/60">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-brand-600" />
                Joining: {formatDate(offer.joiningDate)}
              </span>
              <span>Expires: {formatDate(offer.expiresAt)}</span>
            </div>
          </article>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create candidate offer">
        <form onSubmit={handleCreate} className="space-y-4">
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
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Compensation</label>
              <input value={compensation} onChange={(e) => setCompensation(e.target.value)} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Work mode &amp; location</label>
              <input value={workMode} onChange={(e) => setWorkMode(e.target.value)} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Joining date</label>
              <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Offer expiration</label>
              <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="input" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input resize-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn">Send Offer (Demo)</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
