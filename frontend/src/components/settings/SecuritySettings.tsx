import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, LogOut, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { clearAuthTokens } from '../../services/api';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[a-z]/, 'Include a lowercase letter.')
      .regex(/[A-Z]/, 'Include an uppercase letter.')
      .regex(/\d/, 'Include a number.'),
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

export function SecuritySettings() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const res = await authService.changePassword(values.currentPassword, values.newPassword);
      reset();
      clearAuthTokens();
      await logout();
      showToast('Password updated', 'success', res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      setServerError((err as Error).message || 'Could not update password.');
    }
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <section className="yg-card space-y-6 p-6" aria-labelledby="security-settings-heading">
      <div className="flex flex-col gap-3 border-b border-brand-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="security-settings-heading" className="font-display text-lg font-extrabold text-brand-900">
            Account Security
          </h3>
          <p className="mt-0.5 text-sm text-brand-900/60">
            Signed in as <strong>{user?.email}</strong>. Changing your password revokes all active refresh tokens.
          </p>
        </div>
        <button type="button" onClick={handleLogout} className="btn-secondary shrink-0 text-xs">
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      <form onSubmit={onSubmit} noValidate className="max-w-lg space-y-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-brand-900">
            <Lock className="h-4 w-4 text-brand-600" />
            Change password
          </span>
          <button
            type="button"
            onClick={() => setShowPw((p) => !p)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
          >
            {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPw ? 'Hide' : 'Show'}
          </button>
        </div>

        <div>
          <label htmlFor="sec-current" className="mb-1 block text-xs font-semibold text-brand-900">
            Current password
          </label>
          <input
            id="sec-current"
            type={showPw ? 'text' : 'password'}
            autoComplete="current-password"
            {...register('currentPassword')}
            className="input"
          />
          {errors.currentPassword && (
            <p className="mt-1 text-xs text-rose-600">{errors.currentPassword.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="sec-new" className="mb-1 block text-xs font-semibold text-brand-900">
            New password
          </label>
          <input
            id="sec-new"
            type={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            {...register('newPassword')}
            className="input"
          />
          {errors.newPassword && (
            <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="sec-confirm" className="mb-1 block text-xs font-semibold text-brand-900">
            Confirm new password
          </label>
          <input
            id="sec-confirm"
            type={showPw ? 'text' : 'password'}
            autoComplete="new-password"
            {...register('confirmPassword')}
            className="input"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
          )}
        </div>

        {serverError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <button type="submit" disabled={isSubmitting} className="btn">
          {isSubmitting ? 'Updating password…' : 'Update password'}
        </button>
      </form>
    </section>
  );
}
