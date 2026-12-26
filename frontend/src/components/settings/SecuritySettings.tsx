import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  CheckCircle2,
  XCircle,
  Info,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';

const PREFS_KEY = 'yogyata_demo_security_prefs_v1';

interface SecurityPrefs {
  lastPasswordChangedAt: string | null;
  securityAlerts: boolean;
}

const DEFAULT_PREFS: SecurityPrefs = {
  lastPasswordChangedAt: null,
  securityAlerts: true,
};

function readPrefs(): SecurityPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SecurityPrefs>;
    return {
      lastPasswordChangedAt:
        typeof parsed.lastPasswordChangedAt === 'string' ? parsed.lastPasswordChangedAt : null,
      securityAlerts: parsed.securityAlerts !== false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: SecurityPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Preference persistence is best-effort in demo mode.
  }
}

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[a-z]/, 'Include a lowercase letter.')
      .regex(/[A-Z]/, 'Include an uppercase letter.')
      .regex(/\d/, 'Include a number.')
      .regex(/[^A-Za-z0-9]/, 'Include a symbol.'),
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from your current password.',
  });

type FormValues = z.infer<typeof schema>;

const DEFAULT_FORM: FormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

interface PasswordFieldProps {
  id: string;
  label: string;
  error?: string;
  visible: boolean;
  onToggle: () => void;
  autoComplete: string;
  placeholder: string;
  registration: UseFormRegisterReturn;
}

function PasswordField({
  id,
  label,
  error,
  visible,
  onToggle,
  autoComplete,
  placeholder,
  registration,
}: PasswordFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-brand-900/75">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...registration}
          className={cn('input pr-11', error && 'border-rose-400')}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-brand-900/50 hover:bg-brand-50 hover:text-brand-900"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function SecuritySettings() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<SecurityPrefs>(readPrefs);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_FORM,
    mode: 'onChange',
  });

  const newPassword = watch('newPassword') ?? '';
  const currentPassword = watch('currentPassword') ?? '';

  const checks = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'Uppercase and lowercase letters', ok: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword) },
    { label: 'At least one number', ok: /\d/.test(newPassword) },
    { label: 'At least one symbol', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const strengthLabel = score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong';
  const strengthColor =
    score <= 1 ? 'bg-rose-500' : score === 2 ? 'bg-amber-500' : score === 3 ? 'bg-sky-500' : 'bg-emerald-500';

  const onSubmit = handleSubmit(() => {
    // Demo-only: entered passwords are intentionally never stored or transmitted.
    const next: SecurityPrefs = { ...prefs, lastPasswordChangedAt: new Date().toISOString() };
    setPrefs(next);
    savePrefs(next);
    reset(DEFAULT_FORM);
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    showToast(
      'Password change simulated (demo)',
      'success',
      'Demo preview only — no password was stored or sent to a server.',
    );
  });

  const handleSignOutAll = () => {
    setConfirmSignOut(false);
    showToast('Signed out of all local sessions', 'success', 'Browser demo session cleared.');
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <section className="yg-card space-y-6 p-6" aria-labelledby="security-settings-heading">
      <div className="flex flex-col gap-3 border-b border-brand-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3
            id="security-settings-heading"
            className="flex items-center gap-2 font-display text-base font-bold text-brand-900"
          >
            <KeyRound className="h-4 w-4 text-brand-600" />
            Password &amp; account security
          </h3>
          <p className="mt-1 text-xs text-brand-900/60">
            Manage your sign-in credentials and active sessions.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
          <Info className="h-3.5 w-3.5" />
          Demo preview — not connected to a real auth server
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Change password */}
        <form onSubmit={onSubmit} noValidate className="space-y-4 lg:col-span-7">
          <div>
            <h4 className="text-sm font-bold text-brand-900">Change password</h4>
            <p className="mt-0.5 text-xs text-brand-900/60">
              Passwords are validated in the browser for demonstration and are never stored.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <PasswordField
                id="security-current-password"
                label="Current password"
                error={errors.currentPassword?.message}
                visible={showCurrent}
                onToggle={() => setShowCurrent((v) => !v)}
                autoComplete="current-password"
                placeholder="Enter your current password"
                registration={register('currentPassword')}
              />
            </div>
            <PasswordField
              id="security-new-password"
              label="New password"
              error={errors.newPassword?.message}
              visible={showNew}
              onToggle={() => setShowNew((v) => !v)}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              registration={register('newPassword')}
            />
            <PasswordField
              id="security-confirm-password"
              label="Confirm new password"
              error={errors.confirmPassword?.message}
              visible={showConfirm}
              onToggle={() => setShowConfirm((v) => !v)}
              autoComplete="new-password"
              placeholder="Re-enter new password"
              registration={register('confirmPassword')}
            />
          </div>

          {/* Strength meter */}
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-900/70">
              <span>Password strength</span>
              <span>{newPassword ? strengthLabel : 'Enter a new password'}</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    index < score ? strengthColor : 'bg-brand-100',
                  )}
                />
              ))}
            </div>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {checks.map((check) => (
                <li
                  key={check.label}
                  className={cn(
                    'flex items-center gap-1.5 text-xs',
                    check.ok ? 'text-emerald-700' : 'text-brand-900/55',
                  )}
                >
                  {check.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {check.label}
                </li>
              ))}
              <li
                className={cn(
                  'flex items-center gap-1.5 text-xs',
                  newPassword && newPassword !== currentPassword ? 'text-emerald-700' : 'text-brand-900/55',
                )}
              >
                {newPassword && newPassword !== currentPassword ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                Different from current password
              </li>
            </ul>
          </div>

          <button type="submit" className="btn">
            Update Password (Demo)
          </button>
        </form>

        {/* Account security summary */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
              Account security
            </p>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-brand-900/55">Last password change</dt>
                <dd className="text-right font-semibold text-brand-900">
                  {prefs.lastPasswordChangedAt ? formatDateTime(prefs.lastPasswordChangedAt) : 'Not changed in this demo'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-brand-900/55">Signed in as</dt>
                <dd className="text-right font-semibold text-brand-900">{user?.email ?? 'Demo user'}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-brand-900/55">Role</dt>
                <dd className="text-right font-semibold capitalize text-brand-900">{user?.role ?? '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-brand-100 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
              <MonitorSmartphone className="h-3.5 w-3.5 text-brand-600" />
              Active sessions
            </p>
            <div className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50/40 p-3">
              <div>
                <p className="text-xs font-semibold text-brand-900">This browser</p>
                <p className="mt-0.5 text-[11px] text-brand-900/55">
                  Local demo session · {user?.name ?? 'Demo user'}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                Current
              </span>
            </div>
            <p className="mt-2 text-[11px] text-brand-900/50">
              Session tracking is simulated locally; no real sessions exist without a backend.
            </p>
          </div>

          <div className="rounded-xl border border-brand-100 bg-white p-4">
            <label className="flex items-start justify-between gap-4 text-sm">
              <span>
                <span className="block text-xs font-semibold text-brand-900">Security alert emails</span>
                <span className="mt-0.5 block text-[11px] text-brand-900/55">
                  Saved as a local demo preference only.
                </span>
              </span>
              <input
                type="checkbox"
                checked={prefs.securityAlerts}
                onChange={(e) => {
                  const next = { ...prefs, securityAlerts: e.target.checked };
                  setPrefs(next);
                  showToast(
                    'Security alert preference saved',
                    'info',
                    'Stored locally in this browser (demo).',
                  );
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="btn-secondary w-full text-rose-700 hover:border-rose-300 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out of all sessions
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out of all sessions?"
        description="You will be signed out of this browser and returned to the login page. In this demo, only the local browser session exists."
        confirmLabel="Sign out"
        tone="danger"
        onConfirm={handleSignOutAll}
        onCancel={() => setConfirmSignOut(false)}
      />
    </section>
  );
}
