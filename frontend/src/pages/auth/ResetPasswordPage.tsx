import { Link } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';

export function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Password reset unavailable
      </h1>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p className="text-xs leading-relaxed text-amber-900/80">
          Token-based email password reset is disabled because external email delivery is turned off for this MVP. Signed-in users can change their password directly in <strong>Profile &amp; Settings</strong>.
        </p>
      </div>
      <Link to="/login" className="btn mt-6 w-full">
        Return to sign in
      </Link>
    </AuthLayout>
  );
}
