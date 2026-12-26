import { useState, type FormEvent } from 'react';
import { Save, Building2, Upload } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { SecuritySettings } from '../../components/settings/SecuritySettings';

export function RecruiterProfilePage() {
  const { recruiterProfile, updateRecruiterProfile } = useAppData();
  const { showToast } = useToast();
  const [form, setForm] = useState(recruiterProfile);
  const [logoPreview, setLogoPreview] = useState<string>('');

  const handleLogo = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Select an image file (PNG, JPG, SVG)', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(String(reader.result ?? ''));
    reader.readAsDataURL(file);
    showToast('Company logo preview updated', 'info', file.name);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      showToast('Name and email are required', 'error');
      return;
    }
    updateRecruiterProfile(form);
    showToast('Recruiter profile saved', 'success', 'Workspace preferences updated (demo).');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title="Recruiter Profile & Settings"
        subtitle="Manage your company logo, hiring lead details, organization profile, and alert preferences."
        actions={
          <button type="submit" className="btn">
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        }
      />

      {/* Company Logo */}
      <section className="yg-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-brand-200 bg-brand-50 text-brand-600">
            {logoPreview ? (
              <img src={logoPreview} alt="Company logo preview" className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-6 w-6" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-brand-900">{form.company}</p>
            <p className="text-xs text-brand-900/60">Company logo (PNG, JPG, SVG · local preview)</p>
          </div>
        </div>
        <label className="btn-secondary cursor-pointer">
          <Upload className="h-4 w-4" />
          Upload Logo
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => handleLogo(e.target.files?.[0])}
          />
        </label>
      </section>

      <section className="yg-card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Full name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Work email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Job title</label>
            <input value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Company</label>
            <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Department</label>
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="input" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Location</label>
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-brand-900/75">Bio</label>
          <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="input resize-none" />
        </div>
      </section>

      <section className="yg-card space-y-3 p-6">
        <h3 className="font-display text-base font-bold text-brand-900">Notification preferences</h3>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
          <span>Notify on new candidate applications</span>
          <input
            type="checkbox"
            checked={form.notifyApplications}
            onChange={(e) => setForm({ ...form, notifyApplications: e.target.checked })}
            className="h-4 w-4 accent-brand-600"
          />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-brand-100 p-3.5 text-sm">
          <span>Notify when project ZIP submissions arrive</span>
          <input
            type="checkbox"
            checked={form.notifySubmissions}
            onChange={(e) => setForm({ ...form, notifySubmissions: e.target.checked })}
            className="h-4 w-4 accent-brand-600"
          />
        </label>
      </section>
      </form>

      <SecuritySettings />
    </div>
  );
}
