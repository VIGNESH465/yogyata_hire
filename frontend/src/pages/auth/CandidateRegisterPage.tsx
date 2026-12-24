import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, CheckCircle2, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { mockCandidateRegister } from '../../services/mockAuthService';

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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: params.get('email') ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    const res = await mockCandidateRegister({
      name: values.name,
      email: values.email,
      password: values.password,
    });
    setSuccessMessage(res.message);
  });

  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Create candidate account
      </h1>
      <p className="mt-2 text-sm text-brand-900/65">
        Discover open roles, track applications, submit practical projects, and view evaluation reports.
      </p>

      {successMessage ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-emerald-950">Registration submitted (Demo)</h2>
              <p className="mt-1 text-sm text-emerald-800">{successMessage}</p>
            </div>
          </div>
          <Link to="/login" className="btn mt-5 w-full">
            Go to login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="cand-name" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Full name
            </label>
            <input id="cand-name" {...register('name')} className="input" placeholder="Your full name" />
            {errors.name && <p className="mt-1 text-xs font-medium text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="cand-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Email address
            </label>
            <input id="cand-email" type="email" {...register('email')} className="input" placeholder="you@example.com" />
            {errors.email && <p className="mt-1 text-xs font-medium text-rose-600">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="cand-pw" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Password
            </label>
            <div className="relative">
              <input
                id="cand-pw"
                type={showPw ? 'text' : 'password'}
                {...register('password')}
                className="input pr-11"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-brand-900/45 hover:text-brand-900"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs font-medium text-rose-600">{errors.password.message}</p>}
          </div>

          <div>
            <label htmlFor="cand-cpw" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Confirm password
            </label>
            <input
              id="cand-cpw"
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
            {isSubmitting ? 'Creating account…' : 'Create candidate account'}
          </button>

          <p className="pt-2 text-center text-sm text-brand-900/65">
            Are you hiring?{' '}
            <Link to="/register/recruiter" className="link">
              Request recruiter access
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
