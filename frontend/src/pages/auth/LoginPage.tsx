import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ArrowRight, User, Briefcase, AlertCircle, Info } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { UserRole } from '../../types';
import { cn } from '../../utils/cn';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, demoSignInAs } = useAuth();
  const { showToast } = useToast();

  const initialRole = (location.state as { role?: UserRole } | null)?.role ?? 'candidate';
  const [role, setRole] = useState<UserRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: role === 'recruiter' ? 'priya.menon@nimbuslabs.in' : 'aarav.nair@example.com',
      password: '',
    },
  });

  const switchRole = (next: UserRole) => {
    setRole(next);
    setServerError('');
    setValue('email', next === 'recruiter' ? 'priya.menon@nimbuslabs.in' : 'aarav.nair@example.com');
  };

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const user = await login({ ...values, role });
      showToast(`Welcome back, ${user.name}`, 'success', `Signed in to the ${user.role} portal.`);
      navigate(`/${user.role}/dashboard`, { replace: true });
    } catch (err) {
      setServerError((err as Error).message);
    }
  });

  const handleQuickDemo = (targetRole: UserRole) => {
    demoSignInAs(targetRole);
    showToast('Demo session started', 'info', `Viewing ${targetRole} portal with sample data.`);
    navigate(`/${targetRole}/dashboard`);
  };

  return (
    <AuthLayout>
      <div>
        <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
          Sign in to Yogyata
        </h1>
        <p className="mt-2 text-sm text-brand-900/65">
          Choose your role to enter the separate candidate or recruiter workspace.
        </p>

        {/* Role Selector */}
        <div
          role="group"
          aria-label="Select portal role"
          className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-brand-100 bg-brand-50 p-1.5"
        >
          {(['candidate', 'recruiter'] as UserRole[]).map((r) => {
            const active = role === r;
            const Icon = r === 'candidate' ? User : Briefcase;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => switchRole(r)}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold capitalize transition-all',
                  active
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-brand-900/60 hover:text-brand-900',
                )}
              >
                <Icon className="h-4 w-4" />
                {r}
              </button>
            );
          })}
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-brand-900">
              {role === 'recruiter' ? 'Work email' : 'Email address'}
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
                placeholder="Enter any password for demo"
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
            {isSubmitting ? 'Signing in…' : `Sign in as ${role}`}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        {/* Demo Preview Note */}
        <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
          <div className="flex items-start gap-2.5 text-xs text-brand-900/75">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <div>
              <p className="font-semibold text-brand-900">Quick demo access</p>
              <p className="mt-0.5">
                Mock authentication is active. Jump directly into either portal to evaluate the workflows (use password <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">wrongpass</code> to test error state).
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('candidate')}
              className="btn-secondary py-2 text-xs"
            >
              Candidate Demo
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('recruiter')}
              className="btn-secondary py-2 text-xs"
            >
              Recruiter Demo
            </button>
          </div>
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
