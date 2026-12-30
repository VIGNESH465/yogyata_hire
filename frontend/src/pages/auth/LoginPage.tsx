import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ArrowRight, AlertCircle, ShieldCheck } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showToast } = useToast();
  const isAdminIntent = (location.state as { role?: string } | null)?.role === 'admin';

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const user = await login({ email: values.email, password: values.password });
      showToast(`Welcome back, ${user.name}`, 'success', `Signed in as ${user.role}.`);
      if (user.role === 'recruiter' && user.approvalStatus === 'pending') {
        navigate('/recruiter/profile', { replace: true });
      } else {
        navigate(`/${user.role}/dashboard`, { replace: true });
      }
    } catch (err) {
      setServerError((err as Error).message || 'Unable to sign in. Please check your credentials.');
    }
  });

  return (
    <AuthLayout>
      <div>
        <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
          {isAdminIntent ? 'Admin portal sign in' : 'Sign in to Yogyata'}
        </h1>
        <p className="mt-2 text-sm text-brand-900/65">
          {isAdminIntent
            ? 'Sign in with your administrator credentials to manage recruiter approvals and platform users.'
            : 'Sign in with your Candidate, Recruiter, or Administrator account. Your workspace is determined automatically by your verified role.'}
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="input"
              placeholder="name@example.com"
            />
            {errors.email && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="text-sm font-semibold text-brand-900">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                {...register('password')}
                className="input pr-11"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-brand-900/45 hover:bg-brand-50 hover:text-brand-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <button type="submit" disabled={isSubmitting} className="btn w-full py-3">
            {isSubmitting ? 'Signing in…' : 'Sign in'}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/70 p-4 text-xs text-brand-900/75">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p>
            Administrator accounts cannot be created through public registration. Recruiter accounts remain pending until approved by an administrator.
          </p>
        </div>

        <div className="mt-6 space-y-2 border-t border-brand-100 pt-5 text-center text-sm text-brand-900/65">
          <p>
            New candidate?{' '}
            <Link to="/register/candidate" className="link">
              Create candidate account
            </Link>
          </p>
          <p>
            Hiring team?{' '}
            <Link to="/register/recruiter" className="link">
              Request recruiter access
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
