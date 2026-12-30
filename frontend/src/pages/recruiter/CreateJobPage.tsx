import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { jobService } from '../../services/jobService';
import type { EmploymentType } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';

export function CreateJobPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    responsibilities: '',
    requirements: '',
    location: '',
    is_remote: false,
    employment_type: 'full_time' as EmploymentType,
    experience_min_years: '',
    salary_min: '',
    salary_max: '',
    salary_currency: 'INR',
    required_skills: '',
    preferred_skills: '',
    education_requirement: '',
    openings_count: '1',
    application_deadline: '',
    publish_immediately: true,
  });

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    jobService
      .getJob(id)
      .then((job) => {
        setForm({
          title: job.title,
          description: job.description,
          responsibilities: job.responsibilities ?? '',
          requirements: job.requirements ?? '',
          location: job.location,
          is_remote: job.is_remote,
          employment_type: job.employment_type,
          experience_min_years: job.experience_min_years != null ? String(job.experience_min_years) : '',
          salary_min: job.salary_min != null ? String(job.salary_min) : '',
          salary_max: job.salary_max != null ? String(job.salary_max) : '',
          salary_currency: job.salary_currency,
          required_skills: job.required_skills.join(', '),
          preferred_skills: job.preferred_skills.join(', '),
          education_requirement: job.education_requirement ?? '',
          openings_count: String(job.openings_count),
          application_deadline: job.application_deadline ? job.application_deadline.slice(0, 10) : '',
          publish_immediately: job.status === 'published',
        });
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      responsibilities: form.responsibilities.trim() || undefined,
      requirements: form.requirements.trim() || undefined,
      location: form.location.trim(),
      is_remote: form.is_remote,
      employment_type: form.employment_type,
      experience_min_years: form.experience_min_years ? Number(form.experience_min_years) : undefined,
      salary_min: form.salary_min ? Number(form.salary_min) : undefined,
      salary_max: form.salary_max ? Number(form.salary_max) : undefined,
      salary_currency: form.salary_currency.trim().toUpperCase() || 'INR',
      required_skills: form.required_skills.split(',').map((s) => s.trim()).filter(Boolean),
      preferred_skills: form.preferred_skills.split(',').map((s) => s.trim()).filter(Boolean),
      education_requirement: form.education_requirement.trim() || undefined,
      openings_count: Number(form.openings_count) || 1,
      application_deadline: form.application_deadline ? `${form.application_deadline}T23:59:59Z` : undefined,
    };

    try {
      if (id) {
        await jobService.updateJob(id, payload);
        showToast('Job updated', 'success');
      } else {
        await jobService.createJob({ ...payload, publish_immediately: form.publish_immediately });
        showToast(form.publish_immediately ? 'Job published' : 'Draft created', 'success');
      }
      navigate('/recruiter/jobs');
    } catch (err) {
      setError((err as Error).message || 'Could not save job.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading job..." />;

  return (
    <div className="space-y-6">
      <Link to="/recruiter/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to jobs
      </Link>
      <PageHeader title={isEdit ? 'Edit Job' : 'Create Job'} subtitle="Define role details and skills for applicants and screening." />

      <form onSubmit={handleSubmit} className="yg-card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-brand-900">
            Job title *
            <input required className="input mt-1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Location *
            <input required className="input mt-1" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Employment type
            <select className="input mt-1" value={form.employment_type} onChange={(e) => setForm({ ...form, employment_type: e.target.value as EmploymentType })}>
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="internship">Internship</option>
              <option value="contract">Contract</option>
              <option value="freelance">Freelance</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Openings
            <input type="number" min={1} className="input mt-1" value={form.openings_count} onChange={(e) => setForm({ ...form, openings_count: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Min experience (years)
            <input type="number" min={0} step="0.5" className="input mt-1" value={form.experience_min_years} onChange={(e) => setForm({ ...form, experience_min_years: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Application deadline
            <input type="date" className="input mt-1" value={form.application_deadline} onChange={(e) => setForm({ ...form, application_deadline: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Salary min ({form.salary_currency})
            <input type="number" min={0} className="input mt-1" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Salary max ({form.salary_currency})
            <input type="number" min={0} className="input mt-1" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Required skills (comma-separated)
            <input className="input mt-1" placeholder="React, TypeScript, PostgreSQL" value={form.required_skills} onChange={(e) => setForm({ ...form, required_skills: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Description *
            <textarea required minLength={10} className="input mt-1 min-h-24" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Responsibilities
            <textarea className="input mt-1 min-h-20" value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Requirements
            <textarea className="input mt-1 min-h-20" value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
          </label>
        </div>

        <div className="flex flex-wrap gap-6 text-sm font-medium text-brand-900">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.is_remote} onChange={(e) => setForm({ ...form, is_remote: e.target.checked })} />
            Remote role
          </label>
          {!isEdit && (
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={form.publish_immediately} onChange={(e) => setForm({ ...form, publish_immediately: e.target.checked })} />
              Publish immediately
            </label>
          )}
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button type="submit" disabled={saving} className="btn">
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create job'}
        </button>
      </form>
    </div>
  );
}
