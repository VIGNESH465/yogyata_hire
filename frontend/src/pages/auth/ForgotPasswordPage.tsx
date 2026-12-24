import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { mockForgotPassword } from '../../services/mockAuthService';

const schema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

export function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    const res = await mockForgotPassword(email);
    setMessage(res.message);
  });

  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Forgot your password?
      </h1>
      <p className="mt-2 text-sm text-brand-900/65">
        Enter your registered email address and we will show the password reset confirmation flow.
      </p>

      {message ? (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-sm text-emerald-900">{message}</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/reset-password" className="btn flex-1">
              Preview Reset Password Page
            </Link>
            <Link to="/login" className="btn-secondary">
              Login
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Email address
            </label>
            <input id="fp-email" type="email" {...register('email')} className="input" placeholder="you@example.com" />
            {errors.email && <p className="mt-1 text-xs font-medium text-rose-600">{errors.email.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="btn w-full py-3">
            {isSubmitting ? 'Sending reset link…' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
