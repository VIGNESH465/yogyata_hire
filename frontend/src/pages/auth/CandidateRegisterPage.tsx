import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, CheckCircle2, ArrowLeft, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { authService } from '../../services/authService';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.'),
    email: z.string().email('Enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

type FormValues = z.infer<typeof schema>;

export function CandidateRegisterPage() {
  const [params] = useSearchParams();
  const [showPw, setShowPw] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: params.get('email') ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      await authService.register({
        full_name: values.name,
        email: values.email,
        password: values.password,
        role: 'candidate',
      });
      setSuccessMessage('Your candidate account has been created. You can now sign in.');
    } catch (err) {
      setServerError((err as Error).message || 'Registration failed. Please try again.');
    }
  });

  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Create your candidate account
      </h1>
      <p className="mt-2 text-sm text-brand-900/65">
        Register to browse open jobs, upload your resume, complete assessments, and track offers.
      </p>

      {successMessage ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold">{successMessage}</p>
          <Link to="/login" className="btn mt-4 w-full">
            Continue to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="cand-name" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Full name
            </label>
            <input id="cand-name" {...register('name')} className="input" placeholder="Your full name" />
            {errors.name && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="cand-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Email address
            </label>
            <input id="cand-email" type="email" {...register('email')} className="input" placeholder="you@example.com" />
            {errors.email && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <div>
            <label htmlFor="cand-password" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Password
            </label>
            <div className="relative">
              <input
                id="cand-password"
                type={showPw ? 'text' : 'password'}
                {...register('password')}
                className="input pr-11"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPw((prev) => !prev)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-brand-900/45 hover:text-brand-900"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="cand-confirm" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Confirm password
            </label>
            <input
              id="cand-confirm"
              type={showPw ? 'text' : 'password'}
              {...register('confirmPassword')}
              className="input"
              placeholder="Re-enter your password"
            />
            {errors.confirmPassword && (
              <p role="alert" className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
            )}
          </div>
          {serverError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}
          <button type="submit" disabled={isSubmitting} className="btn w-full py-3">
            {isSubmitting ? 'Creating account…' : 'Create candidate account'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
