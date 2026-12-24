import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../../components/ui/BrandLogo';
import { useToast } from '../../../context/ToastContext';

export function FooterSection() {
  const [email, setEmail] = useState('');
  const { showToast } = useToast();

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      showToast('Enter a valid email address', 'error');
      return;
    }
    showToast('Subscribed (demo)', 'success', 'Newsletter signup is mocked in this frontend preview.');
    setEmail('');
  };

  return (
    <footer className="border-t border-white/10 bg-surface-dark pb-10 pt-16 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <Link to="/" aria-label="Yogyata home" className="inline-block">
              <BrandLogo dark size="md" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-100/70">
              AI-powered recruitment, practical candidate assessment, and employee onboarding platform built for transparent, skill-first hiring.
            </p>
            <div className="mt-5 flex items-center gap-3 text-xs text-brand-200/60">
              {['LinkedIn', 'X', 'GitHub'].map((social) => (
                <a
                  key={social}
                  href="#footer"
                  onClick={(e) => {
                    e.preventDefault();
                    showToast(`${social} link placeholder`, 'info', 'Social links can be connected during deployment.');
                  }}
                  className="rounded-lg border border-white/15 px-3 py-1.5 font-medium transition-colors hover:border-brand-400 hover:text-white"
                >
                  {social}
                </a>
              ))}
            </div>
          </div>

          {/* Link Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-brand-200/60">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-brand-50/80">
                <li><a href="#home" className="hover:text-white">About Yogyata</a></li>
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#lifecycle" className="hover:text-white">Hiring Lifecycle</a></li>
                <li><a href="#how-it-works" className="hover:text-white">Assessments</a></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-brand-200/60">
                Portals
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-brand-50/80">
                <li><Link to="/register/candidate" className="hover:text-white">Candidate Resources</Link></li>
                <li><Link to="/register/recruiter" className="hover:text-white">Recruiter Resources</Link></li>
                <li><Link to="/login" className="hover:text-white">Login</Link></li>
                <li><Link to="/forgot-password" className="hover:text-white">Reset Access</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-brand-200/60">
                Company
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-brand-50/80">
                <li>
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      showToast('Contact placeholder', 'info', 'hello@yogyata.example (demo contact address)');
                    }}
                    className="hover:text-white"
                  >
                    Contact
                  </a>
                </li>
                <li><a href="#trust" className="hover:text-white">Privacy Policy</a></li>
                <li><a href="#trust" className="hover:text-white">Terms &amp; Conditions</a></li>
              </ul>
            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold text-white">Product updates</h3>
            <p className="mt-2 text-xs leading-relaxed text-brand-100/65">
              Preview newsletter signup (demo only — no emails are sent).
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Newsletter email"
                className="h-10 rounded-xl border border-white/20 bg-white/10 px-3.5 text-sm text-white placeholder:text-brand-200/50 focus:border-brand-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 rounded-xl border border-brand-400 bg-transparent text-sm font-semibold text-brand-200 transition-colors hover:bg-brand-600 hover:text-white"
              >
                Subscribe
              </button>
            </form>
          </div>
        </div>

        <div
          id="footer"
          className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-brand-200/60 sm:flex-row"
        >
          <p>© 2026 Yogyata. All rights reserved. Frontend demo preview.</p>
          <p>Built with React, TypeScript, Vite &amp; Tailwind CSS.</p>
        </div>
      </div>
    </footer>
  );
}
