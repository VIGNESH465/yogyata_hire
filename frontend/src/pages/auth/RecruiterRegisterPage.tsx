import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, CheckCircle2, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { mockRecruiterAccessRequest } from '../../services/mockAuthService';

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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    const res = await mockRecruiterAccessRequest({
      name: values.name,
      company: values.company,
      roleTitle: values.roleTitle,
      email: values.email,
      password: values.password,
    });
    setSubmittedMsg(res.message);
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
        Recruiter workspaces are protected. Submit your organization details for verification before account activation.
      </p>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <span>
          <strong>Approval required:</strong> Self-registration does not immediately grant access to candidate data. An administrator must approve each recruiter workspace request.
        </span>
      </div>

      {submittedMsg ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-emerald-950">Request pending approval (Demo)</h2>
              <p className="mt-1 text-sm text-emerald-800">{submittedMsg}</p>
            </div>
          </div>
          <Link to="/login" className="btn mt-5 w-full">
            Return to login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rec-name" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Full name
              </label>
              <input id="rec-name" {...register('name')} className="input" placeholder="Priya Menon" />
              {errors.name && <p className="mt-1 text-xs font-medium text-rose-600">{errors.name.message}</p>}
            </div>
            <div>
              <label htmlFor="rec-title" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Role / Title
              </label>
              <input id="rec-title" {...register('roleTitle')} className="input" placeholder="Talent Lead" />
              {errors.roleTitle && <p className="mt-1 text-xs font-medium text-rose-600">{errors.roleTitle.message}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="rec-company" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Company / Organization name
            </label>
            <input id="rec-company" {...register('company')} className="input" placeholder="Nimbus Labs" />
            {errors.company && <p className="mt-1 text-xs font-medium text-rose-600">{errors.company.message}</p>}
          </div>

          <div>
            <label htmlFor="rec-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Work email
            </label>
            <input id="rec-email" type="email" {...register('email')} className="input" placeholder="name@company.com" />
            {errors.email && <p className="mt-1 text-xs font-medium text-rose-600">{errors.email.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rec-pw" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Password
              </label>
              <div className="relative">
                <input
                  id="rec-pw"
                  type={showPw ? 'text' : 'password'}
                  {...register('password')}
                  className="input pr-10"
                  placeholder="Min 8 chars"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-brand-900/45"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs font-medium text-rose-600">{errors.password.message}</p>}
            </div>

            <div>
              <label htmlFor="rec-cpw" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Confirm password
              </label>
              <input
                id="rec-cpw"
                type={showPw ? 'text' : 'password'}
                {...register('confirmPassword')}
                className="input"
                placeholder="Re-enter"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="btn w-full py-3">
            {isSubmitting ? 'Submitting request…' : 'Submit access request'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
