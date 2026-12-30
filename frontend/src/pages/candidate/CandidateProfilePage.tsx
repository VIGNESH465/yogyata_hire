import { useCallback, useEffect, useState } from 'react';
import { Download, Star, Trash2, Upload, Plus } from 'lucide-react';
import { profileService } from '../../services/profileService';
import type { CandidateFullProfileResponse, SkillProficiency } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { SecuritySettings } from '../../components/settings/SecuritySettings';
import { formatDate } from '../../utils/format';

export function CandidateProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState<CandidateFullProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [core, setCore] = useState({
    full_name: '',
    headline: '',
    phone: '',
    location: '',
    bio: '',
    linkedin_url: '',
    github_url: '',
    portfolio_url: '',
  });
  const [newSkill, setNewSkill] = useState<{ name: string; proficiency: SkillProficiency }>({
    name: '',
    proficiency: 'intermediate',
  });
  const [newEdu, setNewEdu] = useState({ institution: '', degree: '', field_of_study: '', grade: '' });
  const [newExp, setNewExp] = useState({ company_name: '', job_title: '', start_date: '', description: '' });
  const [newProj, setNewProj] = useState({ title: '', description: '', tech_stack: '', repo_url: '' });
  const [newAch, setNewAch] = useState({ title: '', issuer: '', description: '' });
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await profileService.getCandidateProfile();
      setProfile(data);
      setCore({
        full_name: data.full_name ?? '',
        headline: data.headline ?? '',
        phone: data.phone ?? '',
        location: data.location ?? '',
        bio: data.bio ?? '',
        linkedin_url: data.linkedin_url ?? '',
        github_url: data.github_url ?? '',
        portfolio_url: data.portfolio_url ?? '',
      });
    } catch (err) {
      setError((err as Error).message || 'Could not load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveCore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await profileService.updateCandidateProfile(core);
      await refreshUser();
      await load();
      showToast('Profile saved', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      await profileService.uploadResume(file, true);
      showToast('Resume uploaded & parsed', 'success', file.name);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingState label="Loading your profile..." />;
  if (error || !profile) return <ErrorState message={error || 'Profile unavailable'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="All changes and resume uploads persist in PostgreSQL through the backend API."
      />

      {/* Core Profile */}
      <form onSubmit={handleSaveCore} className="yg-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-brand-900">Personal details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-brand-900">
            Full name
            <input className="input mt-1" value={core.full_name} onChange={(e) => setCore({ ...core, full_name: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Headline
            <input className="input mt-1" value={core.headline} onChange={(e) => setCore({ ...core, headline: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Phone
            <input className="input mt-1" value={core.phone} onChange={(e) => setCore({ ...core, phone: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            Location
            <input className="input mt-1" value={core.location} onChange={(e) => setCore({ ...core, location: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            LinkedIn URL
            <input className="input mt-1" placeholder="https://..." value={core.linkedin_url} onChange={(e) => setCore({ ...core, linkedin_url: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900">
            GitHub URL
            <input className="input mt-1" placeholder="https://..." value={core.github_url} onChange={(e) => setCore({ ...core, github_url: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Portfolio URL
            <input className="input mt-1" placeholder="https://..." value={core.portfolio_url} onChange={(e) => setCore({ ...core, portfolio_url: e.target.value })} />
          </label>
          <label className="text-xs font-semibold text-brand-900 sm:col-span-2">
            Bio
            <textarea className="input mt-1 min-h-24" value={core.bio} onChange={(e) => setCore({ ...core, bio: e.target.value })} />
          </label>
        </div>
        <button type="submit" disabled={saving} className="btn">
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </form>

      {/* Resumes */}
      <section className="yg-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-900">Resumes</h2>
            <p className="text-xs text-brand-900/60">PDF, DOCX, or TXT up to 5 MB. Text is extracted securely on the backend.</p>
          </div>
          <label className="btn cursor-pointer text-xs">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload resume'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                void handleResumeUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {profile.resumes.length === 0 ? (
          <p className="text-sm text-brand-900/60">No resumes uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-brand-100">
            {profile.resumes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-bold text-brand-900">
                    {r.original_filename}{' '}
                    {r.is_primary && (
                      <span className="ml-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700">
                        Primary
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-brand-900/55">
                    {Math.ceil(r.file_size_bytes / 1024)} KB · Parsing: {r.extraction_status} · {formatDate(r.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!r.is_primary && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await profileService.setPrimaryResume(r.id);
                          await load();
                        } catch (err) {
                          showToast((err as Error).message, 'error');
                        }
                      }}
                      className="btn-secondary py-1.5 text-xs"
                    >
                      <Star className="h-3.5 w-3.5" /> Set primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => profileService.downloadResume(r.id, r.original_filename)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    aria-label="Delete resume"
                    onClick={async () => {
                      try {
                        await profileService.deleteResume(r.id);
                        await load();
                      } catch (err) {
                        showToast((err as Error).message, 'error');
                      }
                    }}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Skills */}
      <section className="yg-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-brand-900">Skills</h2>
        <div className="flex flex-wrap gap-2">
          {profile.skills.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-900">
              {s.name} <span className="text-brand-600">({s.proficiency})</span>
              <button
                type="button"
                aria-label={`Remove ${s.name}`}
                onClick={async () => {
                  await profileService.deleteSkill(s.id);
                  await load();
                }}
                className="text-rose-500 hover:text-rose-700"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <input className="input w-56" placeholder="Add skill (e.g. React)" value={newSkill.name} onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })} />
          <select className="input w-44" value={newSkill.proficiency} onChange={(e) => setNewSkill({ ...newSkill, proficiency: e.target.value as SkillProficiency })}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
          <button
            type="button"
            className="btn-secondary text-xs"
            onClick={async () => {
              if (!newSkill.name.trim()) return;
              try {
                await profileService.addSkill(newSkill);
                setNewSkill({ name: '', proficiency: 'intermediate' });
                await load();
              } catch (err) {
                showToast((err as Error).message, 'error');
              }
            }}
          >
            <Plus className="h-4 w-4" /> Add skill
          </button>
        </div>
      </section>

      {/* Education */}
      <section className="yg-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-brand-900">Education</h2>
        <ul className="divide-y divide-brand-100">
          {profile.educations.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
              <div>
                <p className="font-bold text-brand-900">{e.degree}{e.field_of_study ? ` in ${e.field_of_study}` : ''}</p>
                <p className="text-xs text-brand-900/60">{e.institution}{e.grade ? ` · ${e.grade}` : ''}</p>
              </div>
              <button type="button" onClick={async () => { await profileService.deleteEducation(e.id); await load(); }} className="text-rose-600 hover:underline text-xs">Remove</button>
            </li>
          ))}
        </ul>
        <div className="grid gap-2 sm:grid-cols-4">
          <input className="input" placeholder="Institution" value={newEdu.institution} onChange={(e) => setNewEdu({ ...newEdu, institution: e.target.value })} />
          <input className="input" placeholder="Degree" value={newEdu.degree} onChange={(e) => setNewEdu({ ...newEdu, degree: e.target.value })} />
          <input className="input" placeholder="Field of study" value={newEdu.field_of_study} onChange={(e) => setNewEdu({ ...newEdu, field_of_study: e.target.value })} />
          <button
            type="button"
            className="btn-secondary text-xs"
            onClick={async () => {
              if (!newEdu.institution.trim() || !newEdu.degree.trim()) return;
              try {
                await profileService.addEducation(newEdu);
                setNewEdu({ institution: '', degree: '', field_of_study: '', grade: '' });
                await load();
              } catch (err) {
                showToast((err as Error).message, 'error');
              }
            }}
          >
            <Plus className="h-4 w-4" /> Add education
          </button>
        </div>
      </section>

      {/* Experience */}
      <section className="yg-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-brand-900">Experience</h2>
        <ul className="divide-y divide-brand-100">
          {profile.experiences.map((ex) => (
            <li key={ex.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
              <div>
                <p className="font-bold text-brand-900">{ex.job_title} · {ex.company_name}</p>
                <p className="text-xs text-brand-900/60">From {ex.start_date} {ex.is_current ? '(Present)' : ex.end_date ? `to ${ex.end_date}` : ''}</p>
              </div>
              <button type="button" onClick={async () => { await profileService.deleteExperience(ex.id); await load(); }} className="text-rose-600 hover:underline text-xs">Remove</button>
            </li>
          ))}
        </ul>
        <div className="grid gap-2 sm:grid-cols-4">
          <input className="input" placeholder="Company" value={newExp.company_name} onChange={(e) => setNewExp({ ...newExp, company_name: e.target.value })} />
          <input className="input" placeholder="Job title" value={newExp.job_title} onChange={(e) => setNewExp({ ...newExp, job_title: e.target.value })} />
          <input className="input" type="date" value={newExp.start_date} onChange={(e) => setNewExp({ ...newExp, start_date: e.target.value })} />
          <button
            type="button"
            className="btn-secondary text-xs"
            onClick={async () => {
              if (!newExp.company_name || !newExp.job_title || !newExp.start_date) return;
              try {
                await profileService.addExperience({ ...newExp, is_current: true });
                setNewExp({ company_name: '', job_title: '', start_date: '', description: '' });
                await load();
              } catch (err) {
                showToast((err as Error).message, 'error');
              }
            }}
          >
            <Plus className="h-4 w-4" /> Add experience
          </button>
        </div>
      </section>

      {/* Projects & Achievements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="yg-card space-y-4 p-6">
          <h2 className="font-display text-lg font-bold text-brand-900">Portfolio projects</h2>
          <ul className="divide-y divide-brand-100">
            {profile.projects.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-bold text-brand-900">{p.title}</p>
                  <p className="text-xs text-brand-900/60">{p.tech_stack.join(', ')}</p>
                </div>
                <button type="button" onClick={async () => { await profileService.deleteProject(p.id); await load(); }} className="text-xs text-rose-600 hover:underline">Remove</button>
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            <input className="input" placeholder="Project title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} />
            <input className="input" placeholder="Tech stack (comma-separated)" value={newProj.tech_stack} onChange={(e) => setNewProj({ ...newProj, tech_stack: e.target.value })} />
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={async () => {
                if (!newProj.title.trim()) return;
                try {
                  await profileService.addProject({
                    title: newProj.title,
                    tech_stack: newProj.tech_stack.split(',').map((s) => s.trim()).filter(Boolean),
                  });
                  setNewProj({ title: '', description: '', tech_stack: '', repo_url: '' });
                  await load();
                } catch (err) {
                  showToast((err as Error).message, 'error');
                }
              }}
            >
              <Plus className="h-4 w-4" /> Add project
            </button>
          </div>
        </section>

        <section className="yg-card space-y-4 p-6">
          <h2 className="font-display text-lg font-bold text-brand-900">Achievements</h2>
          <ul className="divide-y divide-brand-100">
            {profile.achievements.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-bold text-brand-900">{a.title}</p>
                  <p className="text-xs text-brand-900/60">{a.issuer ?? ''}</p>
                </div>
                <button type="button" onClick={async () => { await profileService.deleteAchievement(a.id); await load(); }} className="text-xs text-rose-600 hover:underline">Remove</button>
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            <input className="input" placeholder="Achievement title" value={newAch.title} onChange={(e) => setNewAch({ ...newAch, title: e.target.value })} />
            <input className="input" placeholder="Issuer (optional)" value={newAch.issuer} onChange={(e) => setNewAch({ ...newAch, issuer: e.target.value })} />
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={async () => {
                if (!newAch.title.trim()) return;
                try {
                  await profileService.addAchievement(newAch);
                  setNewAch({ title: '', issuer: '', description: '' });
                  await load();
                } catch (err) {
                  showToast((err as Error).message, 'error');
                }
              }}
            >
              <Plus className="h-4 w-4" /> Add achievement
            </button>
          </div>
        </section>
      </div>

      <SecuritySettings />
    </div>
  );
}
