import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Clock, XCircle } from 'lucide-react';
import { profileService } from '../../services/profileService';
import type { RecruiterFullProfileResponse } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SecuritySettings } from '../../components/settings/SecuritySettings';

export function RecruiterProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState<RecruiterFullProfileResponse | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    company_name: '',
    job_title: '',
    phone: '',
    industry: '',
    company_size: '',
    company_location: '',
    company_website: '',
    company_description: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await profileService.getRecruiterProfile();
      setProfile(data);
      setForm({
        full_name: data.full_name ?? '',
        company_name: data.company_name ?? '',
        job_title: data.job_title ?? '',
        phone: data.phone ?? '',
        industry: data.industry ?? '',
        company_size: data.company_size ?? '',
        company_location: data.company_location ?? '',
        company_website: data.company_website ?? '',
        company_description: data.company_description ?? '',
      });
    } catch (err) {
      setError((err as Error).message || 'Could not load recruiter profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await profileService.updateRecruiterProfile(form);
      await refreshUser();
      await load();
      showToast('Recruiter profile saved', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading profile..." />;
  if (error || !profile) return <ErrorState message={error || 'Profile unavailable'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your recruiter and company details."
        actions={<StatusBadge status={profile.approval_status} />}
      />

      {profile.approval_status === 'pending' && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Pending administrator approval</p>
            <p className="mt-0.5 text-xs">
              You can update your company profile while awaiting review. Job posting and applicant management unlock once an administrator approves your account.
            </p>
          </div>
        </div>
      )}

      {profile.approval_status === 'rejected' && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Recruiter request rejected</p>
            {profile.review_note && <p className="mt-0.5 text-xs">{profile.review_note}</p>}
          </div>
        </div>
      )}

      {profile.approval_status === 'approved' && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Verified and approved recruiter account.
        </div>
      )}

      <form onSubmit={handleSave} className="yg-card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-brand-900">
            Full name
            <input className="input mt-1" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Company name
            <input className="input mt-1" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Job title
            <input className="input mt-1" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Phone
            <input className="input mt-1" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Industry
            <input className="input mt-1" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Company size
            <input className="input mt-1" value={form.company_size} onChange={(e) => setForm({ ...form, company_size: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Location
            <input className="input mt-1" value={form.company_location} onChange={(e) => setForm({ ...form, company_location: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Website
            <input className="input mt-1" placeholder="https://..." value={form.company_website} onChange={(e) => setForm({ ...form, company_website: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Company description
            <textarea className="input mt-1 min-h-24" value={form.company_description} onChange={(e) => setForm({ ...form, company_description: e.target.value })} />
          </label>
        </div>
        <button type="submit" disabled={saving} className="btn">
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </form>

      <SecuritySettings />
    </div>
  );
}
