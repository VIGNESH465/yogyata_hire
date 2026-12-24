import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { mockResetPassword } from '../../services/mockAuthService';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export function ResetPasswordPage() {
  const [showPw, setShowPw] = useState(false);
  const [message, setMessage] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async () => {
    const res = await mockResetPassword();
    setMessage(res.message);
  });

  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Reset your password
      </h1>
      <p className="mt-2 text-sm text-brand-900/65">
        Choose a strong new password for your Yogyata account.
      </p>

      {message ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-sm text-emerald-900">{message}</p>
          </div>
          <Link to="/login" className="btn mt-5 w-full">
            Sign in with new password
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="rp-pw" className="mb-1.5 block text-sm font-semibold text-brand-900">
              New password
            </label>
            <div className="relative">
              <input
                id="rp-pw"
                type={showPw ? 'text' : 'password'}
                {...register('password')}
                className="input pr-11"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-brand-900/45"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs font-medium text-rose-600">{errors.password.message}</p>}
          </div>

          <div>
            <label htmlFor="rp-cpw" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Confirm new password
            </label>
            <input
              id="rp-cpw"
              type={showPw ? 'text' : 'password'}
              {...register('confirmPassword')}
              className="input"
              placeholder="Re-enter password"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn w-full py-3">
            {isSubmitting ? 'Saving password…' : 'Save new password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
