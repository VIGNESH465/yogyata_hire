import { useState, type FormEvent } from 'react';
import { FileText, Upload, Save } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { calculateProfileCompletion } from '../../utils/format';

export function CandidateProfilePage() {
  const { candidateProfile, updateCandidateProfile } = useAppData();
  const { showToast } = useToast();
  const [form, setForm] = useState(candidateProfile);
  const [skillsText, setSkillsText] = useState(candidateProfile.skills.join(', '));

  const completion = calculateProfileCompletion([
    form.name,
    form.email,
    form.phone,
    form.location,
    form.headline,
    form.education,
    form.college,
    skillsText,
    form.experience,
    form.projects,
    form.achievements,
    form.resumeName,
  ]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      showToast('Missing required fields', 'error', 'Name and email cannot be empty.');
      return;
    }
    const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
    updateCandidateProfile({ ...form, skills: parsedSkills });
    showToast('Profile saved', 'success', 'Your candidate profile and settings were updated (demo).');
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="Keep your personal details, education, skills, resume, and alerts up to date."
        actions={
          <button type="submit" className="btn">
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        }
      />

      <section className="yg-card p-6">
        <ProgressBar label="Profile completeness" value={completion} showValue tone="brand" />
      </section>

      <section className="yg-card space-y-4 p-6">
        <h3 className="font-display text-base font-bold text-brand-900">Personal details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Full name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Headline</label>
          <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className="input" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Bio</label>
          <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="input resize-none" />
        </div>
      </section>

      <section className="yg-card space-y-4 p-6">
        <h3 className="font-display text-base font-bold text-brand-900">Education, skills &amp; experience</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Degree</label>
            <input value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">College / University</label>
            <input value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Graduation year</label>
            <input value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Skills (comma-separated)</label>
          <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className="input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Experience</label>
            <input value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Portfolio URL</label>
            <input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className="input" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Projects</label>
          <textarea rows={2} value={form.projects ?? ''} onChange={(e) => setForm({ ...form, projects: e.target.value })} className="input resize-none" placeholder="Key technical projects you built…" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Achievements</label>
          <textarea rows={2} value={form.achievements ?? ''} onChange={(e) => setForm({ ...form, achievements: e.target.value })} className="input resize-none" placeholder="Hackathons, awards, certifications, or open-source highlights…" />
        </div>
      </section>

      <section className="yg-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-brand-900">Active Resume</p>
            <p className="text-xs text-brand-900/60">{form.resumeName}</p>
          </div>
        </div>
        <label className="btn-secondary cursor-pointer">
          <Upload className="h-4 w-4" />
          Replace Resume
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setForm({ ...form, resumeName: f.name });
                showToast('Resume selected', 'info', `Click Save Changes to keep ${f.name}.`);
              }
            }}
          />
        </label>
      </section>

      <section className="yg-card space-y-3 p-6">
        <h3 className="font-display text-base font-bold text-brand-900">Account settings</h3>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
          <span>Email alerts for application stage updates</span>
          <input
            type="checkbox"
            checked={form.emailAlerts}
            onChange={(e) => setForm({ ...form, emailAlerts: e.target.checked })}
            className="h-4 w-4 accent-brand-600"
          />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
          <span>Assessment deadline reminders</span>
          <input
            type="checkbox"
            checked={form.assessmentReminders}
            onChange={(e) => setForm({ ...form, assessmentReminders: e.target.checked })}
            className="h-4 w-4 accent-brand-600"
          />
        </label>
      </section>
    </form>
  );
}
