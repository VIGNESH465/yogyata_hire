import { useCallback, useEffect, useState } from 'react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { offerService } from '../../services/offerService';
import type { ApplicationResponse, EmploymentType, JobResponse, OfferResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/format';

export function OfferManagementPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [jobId, setJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [offers, setOffers] = useState<OfferResponse[]>([]);
  const [form, setForm] = useState({
    application_id: '',
    job_title: '',
    compensation_amount: '',
    compensation_currency: 'INR',
    compensation_period: 'annual',
    employment_type: 'full_time' as EmploymentType,
    start_date: '',
    expires_at: '',
    terms: '',
    send_immediately: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jRes, oRes] = await Promise.all([
        jobService.listMyJobs({ page_size: 50 }),
        offerService.listRecruiter({ page_size: 50 }),
      ]);
      setJobs(jRes.items);
      setOffers(oRes.items);
      if (jRes.items[0] && !jobId) {
        setJobId(jRes.items[0].id);
        setForm((p) => ({ ...p, job_title: jRes.items[0].title }));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!jobId) return;
    const job = jobs.find((j) => j.id === jobId);
    applicationService.listJobApplicants(jobId, { page_size: 50 }).then((res) => {
      setApplicants(res.items);
      setForm((p) => ({
        ...p,
        application_id: res.items[0]?.id ?? '',
        job_title: job?.title ?? p.job_title,
      }));
    });
  }, [jobId, jobs]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await offerService.create({
        application_id: form.application_id,
        job_title: form.job_title,
        compensation_amount: Number(form.compensation_amount),
        compensation_currency: form.compensation_currency,
        compensation_period: form.compensation_period,
        employment_type: form.employment_type,
        start_date: form.start_date,
        expires_at: `${form.expires_at}T23:59:59Z`,
        terms: form.terms || undefined,
        send_immediately: form.send_immediately,
      });
      showToast(form.send_immediately ? 'Offer sent' : 'Offer draft saved', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading offers..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offer Management"
        subtitle="Create drafts, send offers (updates status & sends in-app notification — no email), or withdraw active offers."
      />

      <form onSubmit={handleCreate} className="yg-card space-y-4 p-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <select required className="input" value={form.application_id} onChange={(e) => setForm({ ...form, application_id: e.target.value })}>
            {applicants.map((a) => <option key={a.id} value={a.id}>{a.candidate_name ?? a.candidate_email} ({a.status})</option>)}
          </select>
          <input required className="input" placeholder="Offer job title" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} />
          <input required type="number" min={1} className="input" placeholder="Compensation amount" value={form.compensation_amount} onChange={(e) => setForm({ ...form, compensation_amount: e.target.value })} />
          <input required type="date" className="input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <input required type="date" className="input" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
          <input className="input lg:col-span-2" placeholder="Terms / notes (optional)" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={form.send_immediately} onChange={(e) => setForm({ ...form, send_immediately: e.target.checked })} />
            Send immediately
          </label>
          <button type="submit" disabled={!form.application_id} className="btn text-xs">
            {form.send_immediately ? 'Create & Send Offer' : 'Save Draft'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {offers.map((o) => (
          <article key={o.id} className="yg-card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-brand-900">{o.candidate_name ?? 'Candidate'} — {o.job_title}</h3>
                <StatusBadge status={o.status} />
              </div>
              <p className="mt-1 text-xs text-brand-900/60">
                {o.compensation_currency} {o.compensation_amount.toLocaleString()} ({o.compensation_period}) · Start {formatDate(o.start_date)} · Expires {formatDate(o.expires_at)}
              </p>
            </div>
            <div className="flex gap-2">
              {o.status === 'draft' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await offerService.sendOffer(o.id);
                      showToast('Offer sent', 'success');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                  className="btn py-1.5 text-xs"
                >
                  Send Offer
                </button>
              )}
              {(o.status === 'draft' || o.status === 'sent') && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await offerService.withdrawOffer(o.id);
                      showToast('Offer withdrawn', 'info');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Withdraw
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
