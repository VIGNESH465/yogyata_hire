import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, CheckCircle2, ArrowLeft, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { authService } from '../../services/authService';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.'),
    company: z.string().trim().min(2, 'Enter your organization name.'),
    roleTitle: z.string().trim().min(2, 'Enter your job title.'),
    email: z.string().email('Enter a valid work email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

type FormValues = z.infer<typeof schema>;

export function RecruiterRegisterPage() {
  const [showPw, setShowPw] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      await authService.register({
        full_name: values.name,
        email: values.email,
        password: values.password,
        role: 'recruiter',
        company_name: values.company,
        job_title: values.roleTitle,
      });
      setSubmittedMsg(
        `Access request submitted for ${values.company}. Your recruiter account is pending administrator approval before you can post jobs or review candidates.`,
      );
    } catch (err) {
      setServerError((err as Error).message || 'Could not submit recruiter registration.');
    }
  });

  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Request recruiter access
      </h1>
      <p className="mt-2 text-sm text-brand-900/65">
        Recruiter accounts are verified by a platform administrator before full workspace access is enabled.
      </p>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-brand-200 bg-brand-50/80 p-3.5 text-xs text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <p>
          You will be able to sign in and view your approval status immediately, while job posting and applicant review unlock after admin approval.
        </p>
      </div>

      {submittedMsg ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold">{submittedMsg}</p>
          <Link to="/login" className="btn mt-4 w-full">
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="rec-name" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Full name
            </label>
            <input id="rec-name" {...register('name')} className="input" placeholder="Your full name" />
            {errors.name && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="rec-company" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Company name
            </label>
            <input id="rec-company" {...register('company')} className="input" placeholder="Organization name" />
            {errors.company && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.company.message}</p>}
          </div>
          <div>
            <label htmlFor="rec-title" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Role / title
            </label>
            <input id="rec-title" {...register('roleTitle')} className="input" placeholder="Talent Acquisition Lead" />
            {errors.roleTitle && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.roleTitle.message}</p>}
          </div>
          <div>
            <label htmlFor="rec-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Work email
            </label>
            <input id="rec-email" type="email" {...register('email')} className="input" placeholder="name@company.com" />
            {errors.email && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <div>
            <label htmlFor="rec-password" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Password
            </label>
            <div className="relative">
              <input
                id="rec-password"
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
            <label htmlFor="rec-confirm" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Confirm password
            </label>
            <input
              id="rec-confirm"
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
            {isSubmitting ? 'Submitting request…' : 'Submit recruiter request'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
