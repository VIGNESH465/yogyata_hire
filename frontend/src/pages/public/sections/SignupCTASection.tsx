import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function SignupCTASection() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address to continue.');
      return;
    }
    setError('');
    navigate(`/register/candidate?email=${encodeURIComponent(email.trim())}`);
  };

  return (
    <section className="relative overflow-hidden bg-surface-dark py-20 text-white sm:py-28">
      {/* Subtle geometric ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-brand-600/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-sky-400/20 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[48px]">
          Ready to build a clearer hiring experience?
        </h2>
        <p className="mt-4 text-base text-brand-100/80 sm:text-lg">
          Join as a candidate to discover skill-first roles, or request recruiter access to organize your hiring workflow.
        </p>

        <form onSubmit={onSubmit} noValidate className="mx-auto mt-9 max-w-xl">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your email address"
              aria-label="Email address"
              className="h-[54px] flex-1 rounded-xl border border-white/20 bg-white px-4 text-base text-brand-900 placeholder:text-brand-900/45 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/50"
            />
            <button
              type="submit"
              className="inline-flex h-[54px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-500 px-7 text-base font-semibold text-white transition-all hover:bg-brand-400"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2.5 text-left text-xs font-medium text-rose-300">
              {error}
            </p>
          )}
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-sm text-brand-200/85">
          <Link to="/register/recruiter" className="font-semibold underline underline-offset-4 hover:text-white">
            Request Recruiter Access
          </Link>
          <span aria-hidden="true" className="text-white/25">•</span>
          <Link to="/login" className="font-semibold underline underline-offset-4 hover:text-white">
            Sign in to existing account
          </Link>
        </div>
      </div>
    </section>
  );
}
