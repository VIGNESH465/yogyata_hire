import { Link } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';

export function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <Link to="/login" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to login
      </Link>
      <h1 className="font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
        Password recovery
      </h1>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-2">
          <p className="font-semibold">Automated email password reset is disabled in this MVP.</p>
          <p className="text-xs leading-relaxed text-amber-900/80">
            External email delivery is turned off, so reset links cannot be sent. If you are already signed in, you can update your password directly from <strong>Profile &amp; Settings</strong>. If you are locked out, contact a platform administrator to reset your account.
          </p>
        </div>
      </div>
      <Link to="/login" className="btn mt-6 w-full">
        Return to sign in
      </Link>
    </AuthLayout>
  );
}
