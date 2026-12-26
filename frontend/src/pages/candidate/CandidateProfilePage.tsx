import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { FileUpload } from '../../components/common/FileUpload';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { SecuritySettings } from '../../components/settings/SecuritySettings';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { calculateProfileCompletion, formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';
import { deleteDocument, loadDocument, saveDocument } from '../../utils/fileStore';
import { CandidateProfile } from '../../types';

type FieldErrors = Partial<
  Record<'name' | 'email' | 'phone' | 'location' | 'headline' | 'education' | 'skills' | 'portfolioUrl' | 'resume', string>
>;

interface ResumePreview {
  url: string;
  name: string;
  type: string;
  sizeKb: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED = /^[+\d\s().-]+$/;

function validateProfile(profile: CandidateProfile, skillsText: string, hasPendingResume: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const name = profile.name.trim();
  const email = profile.email.trim();
  const phone = profile.phone.trim();
  const location = profile.location.trim();
  const headline = profile.headline.trim();
  const education = profile.education.trim();
  const portfolioUrl = profile.portfolioUrl.trim();

  if (!name) errors.name = 'Full name is required.';
  else if (name.length < 2) errors.name = 'Enter your full name (at least 2 characters).';

  if (!email) errors.email = 'Email address is required.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address, such as name@example.com.';

  if (!phone) {
    errors.phone = 'Phone number is required so recruiters can reach you.';
  } else {
    const digits = phone.replace(/\D/g, '');
    if (!PHONE_ALLOWED.test(phone) || digits.length < 7 || digits.length > 15) {
      errors.phone = 'Enter a valid phone number with 7–15 digits (spaces, +, -, and () allowed).';
    }
  }

  if (!location) errors.location = 'Location is required (city and country).';
  if (!headline) errors.headline = 'Add a short professional headline.';
  if (!education) errors.education = 'Degree or education details are required.';

  const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
  if (parsedSkills.length === 0) errors.skills = 'Add at least one skill so screening can match you to roles.';

  if (portfolioUrl) {
    try {
      const parsed = new URL(portfolioUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        errors.portfolioUrl = 'Portfolio URL must start with http:// or https://.';
      }
    } catch {
      errors.portfolioUrl = 'Enter a valid URL (for example https://github.com/your-name) or leave it blank.';
    }
  }

  if (!profile.resumeName.trim() && !hasPendingResume) {
    errors.resume = 'Upload a resume file (PDF, DOC, or DOCX) so recruiters can review your profile.';
  }

  return errors;
}

function fieldClass(hasError: boolean) {
  return cn('input', hasError && 'border-rose-400 focus:border-rose-500 focus:ring-rose-100');
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 flex items-start gap-1.5 text-xs font-medium text-rose-600">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

export function CandidateProfilePage() {
  const { candidateProfile, updateCandidateProfile } = useAppData();
  const { showToast } = useToast();
  const [form, setForm] = useState(candidateProfile);
  const [skillsText, setSkillsText] = useState(candidateProfile.skills.join(', '));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pendingResume, setPendingResume] = useState<File | null>(null);
  const [resumeError, setResumeError] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ResumePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmRemoveResume, setConfirmRemoveResume] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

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

  const clearError = (key: keyof FieldErrors) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const updateField = <K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearError(key as keyof FieldErrors);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateProfile(form, skillsText, Boolean(pendingResume));
    setErrors(nextErrors);
    setResumeError(nextErrors.resume ?? '');
    const errorCount = Object.keys(nextErrors).length;
    if (errorCount > 0) {
      setStatusMessage('');
      showToast(
        'Please fix the highlighted fields',
        'error',
        `${errorCount} field${errorCount === 1 ? '' : 's'} need attention before saving.`,
      );
      return;
    }

    setSaving(true);
    try {
      const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
      let nextProfile: CandidateProfile = { ...form, skills: parsedSkills };

      if (pendingResume) {
        const previousFileId = candidateProfile.resumeFileId;
        const newFileId = `candidate-resume-${candidateProfile.email || 'demo'}`;
        await saveDocument(newFileId, pendingResume);
        if (previousFileId && previousFileId !== newFileId) {
          await deleteDocument(previousFileId).catch(() => undefined);
        }
        nextProfile = {
          ...nextProfile,
          resumeName: pendingResume.name,
          resumeFileId: newFileId,
          resumeFileType: pendingResume.type || 'application/octet-stream',
          resumeSizeKb: Math.max(1, Math.round(pendingResume.size / 1024)),
          resumeUpdatedAt: new Date().toISOString(),
        };
      }

      updateCandidateProfile(nextProfile);
      setForm(nextProfile);
      setPendingResume(null);
      setErrors({});
      setResumeError('');
      setStatusMessage(
        pendingResume
          ? `Profile saved and ${nextProfile.resumeName} stored in your browser.`
          : 'Profile saved. Your latest details are now visible to the hiring team.',
      );
      showToast(
        pendingResume ? 'Profile and resume saved' : 'Profile saved',
        'success',
        pendingResume
          ? `${nextProfile.resumeName} is now your active resume (stored locally in this browser).`
          : 'Your candidate profile and settings were updated (demo).',
      );
    } catch {
      showToast(
        'Could not store resume',
        'error',
        'Your browser blocked local file storage. Allow IndexedDB storage and try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setForm(candidateProfile);
    setSkillsText(candidateProfile.skills.join(', '));
    setErrors({});
    setResumeError('');
    setPendingResume(null);
    setStatusMessage('');
    showToast('Unsaved changes discarded', 'info', 'Form restored to your last saved profile.');
  };

  const handlePreview = async () => {
    if (!candidateProfile.resumeFileId) {
      showToast(
        'Demo resume has no stored file',
        'info',
        'Upload a PDF, DOC, or DOCX resume to enable preview and download.',
      );
      return;
    }
    setPreviewLoading(true);
    try {
      const doc = await loadDocument(candidateProfile.resumeFileId);
      if (!doc) {
        showToast(
          'Stored resume file not found',
          'error',
          'The browser copy of this resume is missing. Upload it again to restore preview and download.',
        );
        return;
      }
      const url = URL.createObjectURL(doc.blob);
      setPreview({
        url,
        name: doc.name,
        type: doc.type || candidateProfile.resumeFileType || 'application/octet-stream',
        sizeKb: Math.max(1, Math.round(doc.size / 1024)),
      });
    } catch {
      showToast('Could not open resume', 'error', 'Local file storage is unavailable in this browser session.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!candidateProfile.resumeFileId) {
      showToast(
        'Demo resume has no stored file',
        'info',
        'Upload a PDF, DOC, or DOCX resume to enable preview and download.',
      );
      return;
    }
    try {
      const doc = await loadDocument(candidateProfile.resumeFileId);
      if (!doc) {
        showToast('Stored resume file not found', 'error', 'Upload the resume again to restore download.');
        return;
      }
      const url = URL.createObjectURL(doc.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Could not download resume', 'error', 'Local file storage is unavailable in this browser session.');
    }
  };

  const handleRemoveResume = async () => {
    setConfirmRemoveResume(false);
    const previousFileId = candidateProfile.resumeFileId;
    if (previousFileId) {
      await deleteDocument(previousFileId).catch(() => undefined);
    }
    const nextProfile: CandidateProfile = {
      ...candidateProfile,
      resumeName: '',
      resumeFileId: undefined,
      resumeFileType: undefined,
      resumeSizeKb: undefined,
      resumeUpdatedAt: undefined,
    };
    updateCandidateProfile(nextProfile);
    setForm((prev) => ({
      ...prev,
      resumeName: '',
      resumeFileId: undefined,
      resumeFileType: undefined,
      resumeSizeKb: undefined,
      resumeUpdatedAt: undefined,
    }));
    setPendingResume(null);
    setStatusMessage('');
    showToast(
      'Resume removed',
      'info',
      'Upload a resume before saving or applying so recruiters can review your profile.',
    );
  };

  const activeResumeName = candidateProfile.resumeName;
  const hasStoredResume = Boolean(activeResumeName && candidateProfile.resumeFileId);
  const errorList = Object.values(errors).filter(Boolean) as string[];

  return (
    <div className="max-w-4xl space-y-6">
      <form onSubmit={handleSave} noValidate className="space-y-6">
        <PageHeader
          title="Profile & Settings"
          subtitle="Keep your personal details, education, skills, resume, and alerts up to date."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleReset} className="btn-secondary">
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button type="submit" disabled={saving} className="btn disabled:cursor-not-allowed disabled:opacity-60">
                <Save className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          }
        />

        {errorList.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Your profile was not saved yet</p>
              <p className="mt-0.5 text-xs">
                Fix {errorList.length} highlighted field{errorList.length === 1 ? '' : 's'} below and choose Save
                Changes again.
              </p>
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p className="font-semibold">{statusMessage}</p>
          </div>
        )}

        <section className="yg-card p-6">
          <ProgressBar label="Profile completeness" value={completion} showValue tone="brand" />
          <p className="mt-2 text-xs text-brand-900/55">
            Complete profiles are easier for recruiters to review and help screening give more useful feedback.
          </p>
        </section>

        <section className="yg-card space-y-4 p-6">
          <h3 className="font-display text-base font-bold text-brand-900">Personal details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Full name <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-name"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'profile-name-error' : undefined}
                className={fieldClass(Boolean(errors.name))}
              />
              <FieldError id="profile-name-error" message={errors.name} />
            </div>
            <div>
              <label htmlFor="profile-email" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-email"
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'profile-email-error' : undefined}
                className={fieldClass(Boolean(errors.email))}
              />
              <FieldError id="profile-email-error" message={errors.email} />
            </div>
            <div>
              <label htmlFor="profile-phone" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Phone <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-phone"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'profile-phone-error' : undefined}
                className={fieldClass(Boolean(errors.phone))}
                placeholder="+91 98400 11223"
              />
              <FieldError id="profile-phone-error" message={errors.phone} />
            </div>
            <div>
              <label htmlFor="profile-location" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Location <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-location"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                aria-invalid={Boolean(errors.location)}
                aria-describedby={errors.location ? 'profile-location-error' : undefined}
                className={fieldClass(Boolean(errors.location))}
                placeholder="City, Country"
              />
              <FieldError id="profile-location-error" message={errors.location} />
            </div>
          </div>
          <div>
            <label htmlFor="profile-headline" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Headline <span className="text-rose-500">*</span>
            </label>
            <input
              id="profile-headline"
              value={form.headline}
              onChange={(e) => updateField('headline', e.target.value)}
              aria-invalid={Boolean(errors.headline)}
              aria-describedby={errors.headline ? 'profile-headline-error' : undefined}
              className={fieldClass(Boolean(errors.headline))}
              placeholder="Frontend Developer specializing in React & TypeScript"
            />
            <FieldError id="profile-headline-error" message={errors.headline} />
          </div>
          <div>
            <label htmlFor="profile-bio" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Bio
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={form.bio}
              onChange={(e) => updateField('bio', e.target.value)}
              className="input resize-none"
            />
          </div>
        </section>

        <section className="yg-card space-y-4 p-6">
          <h3 className="font-display text-base font-bold text-brand-900">Education, skills &amp; experience</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="profile-education" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Degree <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-education"
                value={form.education}
                onChange={(e) => updateField('education', e.target.value)}
                aria-invalid={Boolean(errors.education)}
                aria-describedby={errors.education ? 'profile-education-error' : undefined}
                className={fieldClass(Boolean(errors.education))}
              />
              <FieldError id="profile-education-error" message={errors.education} />
            </div>
            <div>
              <label htmlFor="profile-college" className="mb-1 block text-xs font-semibold text-brand-900/75">
                College / University
              </label>
              <input
                id="profile-college"
                value={form.college}
                onChange={(e) => updateField('college', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="profile-grad-year" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Graduation year
              </label>
              <input
                id="profile-grad-year"
                value={form.graduationYear}
                onChange={(e) => updateField('graduationYear', e.target.value)}
                className="input"
              />
            </div>
          </div>
          <div>
            <label htmlFor="profile-skills" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Skills (comma-separated) <span className="text-rose-500">*</span>
            </label>
            <input
              id="profile-skills"
              value={skillsText}
              onChange={(e) => {
                setSkillsText(e.target.value);
                clearError('skills');
              }}
              aria-invalid={Boolean(errors.skills)}
              aria-describedby={errors.skills ? 'profile-skills-error' : undefined}
              className={fieldClass(Boolean(errors.skills))}
              placeholder="React, TypeScript, Tailwind CSS"
            />
            <FieldError id="profile-skills-error" message={errors.skills} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-experience" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Experience
              </label>
              <input
                id="profile-experience"
                value={form.experience}
                onChange={(e) => updateField('experience', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="profile-portfolio" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Portfolio URL
              </label>
              <input
                id="profile-portfolio"
                value={form.portfolioUrl}
                onChange={(e) => updateField('portfolioUrl', e.target.value)}
                aria-invalid={Boolean(errors.portfolioUrl)}
                aria-describedby={errors.portfolioUrl ? 'profile-portfolio-error' : undefined}
                className={fieldClass(Boolean(errors.portfolioUrl))}
                placeholder="https://github.com/your-name"
              />
              <FieldError id="profile-portfolio-error" message={errors.portfolioUrl} />
            </div>
          </div>
          <div>
            <label htmlFor="profile-projects" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Projects
            </label>
            <textarea
              id="profile-projects"
              rows={2}
              value={form.projects ?? ''}
              onChange={(e) => updateField('projects', e.target.value)}
              className="input resize-none"
              placeholder="Key technical projects you built…"
            />
          </div>
          <div>
            <label htmlFor="profile-achievements" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Achievements
            </label>
            <textarea
              id="profile-achievements"
              rows={2}
              value={form.achievements ?? ''}
              onChange={(e) => updateField('achievements', e.target.value)}
              className="input resize-none"
              placeholder="Hackathons, awards, certifications, or open-source highlights…"
            />
          </div>
        </section>

        {/* Resume Management */}
        <section className="yg-card space-y-5 p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-brand-900">Resume management</h3>
                <p className="mt-0.5 text-xs text-brand-900/60">
                  Your active resume is attached automatically when you apply.
                </p>
              </div>
            </div>
            {activeResumeName && (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
                  hasStoredResume
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800',
                )}
              >
                {hasStoredResume ? 'Stored locally · Ready to preview' : 'Demo metadata only'}
              </span>
            )}
          </div>

          {activeResumeName ? (
            <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">Active resume</p>
                  <p className="mt-0.5 break-words text-sm font-bold text-brand-900">{activeResumeName}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-brand-900/60">
                    {candidateProfile.resumeFileType && (
                      <span>
                        Type:{' '}
                        {candidateProfile.resumeFileType.includes('pdf')
                          ? 'PDF'
                          : candidateProfile.resumeFileType.includes('word')
                            ? 'Word document'
                            : candidateProfile.resumeFileType}
                      </span>
                    )}
                    {typeof candidateProfile.resumeSizeKb === 'number' && (
                      <span>Size: {candidateProfile.resumeSizeKb} KB</span>
                    )}
                    {candidateProfile.resumeUpdatedAt && (
                      <span>Updated: {formatDateTime(candidateProfile.resumeUpdatedAt)}</span>
                    )}
                  </p>
                  {!hasStoredResume && (
                    <p className="mt-2 text-xs text-amber-800">
                      This seeded demo resume stores file details only. Upload a PDF, DOC, or DOCX file to enable
                      preview and download in this browser.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePreview}
                    disabled={previewLoading}
                    className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {previewLoading ? 'Opening…' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveResume(true)}
                    className="btn-ghost px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/50 p-4 text-sm text-amber-900">
              <p className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                No resume on file. Upload a resume below and save so you can preview it, download it, and attach it
                when applying.
              </p>
            </div>
          )}

          <div>
            <FileUpload
              label={activeResumeName ? 'Replace resume' : 'Upload resume'}
              accept=".pdf,.doc,.docx"
              maxSizeMb={5}
              helperText="PDF, DOC, or DOCX · Max 5 MB · Stored only in this browser"
              selectedFile={pendingResume}
              onSelect={(file) => {
                setPendingResume(file);
                setResumeError('');
                if (file) clearError('resume');
              }}
              error={resumeError}
            />
            {pendingResume && (
              <p className="mt-2 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2 text-xs text-brand-900/75">
                <Upload className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span>
                  <strong>{pendingResume.name}</strong> ({Math.max(1, Math.round(pendingResume.size / 1024))} KB)
                  is selected. Choose <strong>Save Changes</strong> to make it your active resume.
                </span>
              </p>
            )}
          </div>
        </section>

        <section className="yg-card space-y-3 p-6">
          <h3 className="font-display text-base font-bold text-brand-900">Notification preferences</h3>
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
            <span>Email alerts for application stage updates</span>
            <input
              type="checkbox"
              checked={form.emailAlerts}
              onChange={(e) => updateField('emailAlerts', e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
            <span>Assessment deadline reminders</span>
            <input
              type="checkbox"
              checked={form.assessmentReminders}
              onChange={(e) => updateField('assessmentReminders', e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
          </label>
        </section>
      </form>

      <SecuritySettings />

      {/* Resume preview modal */}
      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.name ?? 'Resume preview'}
        subtitle={
          preview
            ? `${preview.sizeKb} KB · Stored locally in this browser (demo)`
            : undefined
        }
        size="xl"
      >
        {preview && (
          <div className="space-y-4">
            {preview.type.includes('pdf') ? (
              <iframe
                src={preview.url}
                title={`Resume preview: ${preview.name}`}
                className="h-[60vh] w-full rounded-xl border border-brand-100 bg-surface-muted"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 p-8 text-center">
                <FileText className="h-10 w-10 text-brand-500" />
                <div>
                  <p className="text-sm font-bold text-brand-900">{preview.name}</p>
                  <p className="mt-1 text-xs text-brand-900/60">
                    In-browser preview is available for PDF resumes. Download this Word document to view it on your
                    device.
                  </p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setPreview(null)} className="btn-secondary">
                Close
              </button>
              <button type="button" onClick={handleDownload} className="btn">
                <Download className="h-4 w-4" />
                Download resume
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmRemoveResume}
        title="Remove active resume?"
        description="This removes your resume details from your profile and deletes the locally stored file. You will need to upload a resume again before saving your profile or applying to jobs."
        confirmLabel="Remove Resume"
        tone="danger"
        onConfirm={handleRemoveResume}
        onCancel={() => setConfirmRemoveResume(false)}
      />
    </div>
  );
}
