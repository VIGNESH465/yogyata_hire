import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { icons } from './icons';
import './style.css';

const CAPABILITY_MARQUEE = [
  'Application Portal',
  'Resume Parsing',
  'AI-Driven Shortlisting',
  'Role Criteria Ranking',
  'Project Brief Engine',
  '.zip Archive Upload',
  'Code Structure Analysis',
  'Reviewer Scorecards',
  'Human + AI Evaluation',
  'Offer Generation',
  'Digital Acceptance',
  'Document Verification',
  'Onboarding Checklists',
  'Status Notifications',
  'Role-Based Access',
];

const MENUS = {
  Platform: [
    ['Application & Resume Intake', '#workflow'],
    ['AI Resume Shortlisting', '#shortlisting'],
    ['Practical Assessments', '#assessments'],
    ['Structured Onboarding', '#onboarding'],
  ],
  Roles: [
    ['Administrators (Recruiters)', '#roles'],
    ['Applicants (Candidates)', '#roles'],
    ['Candidate Portal', '/candidate/dashboard'],
    ['Recruiter Portal', '/recruiter/dashboard'],
  ],
  Resources: [
    ['About Yogyata', '/about'],
    ['Features / How It Works', '/features'],
    ['Implementation Roadmap', '#roadmap'],
    ['Frequently Asked Questions', '#faq'],
    ['Candidate Sign Up', '/register/candidate'],
    ['Request Recruiter Access', '/register/recruiter'],
  ],
};

function SmartLink({ to, children, ...props }) {
  if (to.startsWith('#')) {
    return (
      <a href={to} {...props}>
        {children}
      </a>
    );
  }
  return (
    <RouterLink to={to} {...props}>
      {children}
    </RouterLink>
  );
}

function YogyataWordmark() {
  return (
    <span className="yg-brand-mark">
      <span className="yg-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none" width="18" height="18">
          <path
            d="M8.5 7.5L16 16.5L23.5 7.5"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 16.5V25"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="23.5" cy="7.5" r="2.2" fill="#DBEAFE" />
        </svg>
      </span>
      <span className="yg-brand-text">Yogyata</span>
    </span>
  );
}

function CTA() {
  return (
    <div className="ctas">
      <SmartLink to="/register/candidate" className="primary">
        Get started
      </SmartLink>
      <SmartLink to="/login" className="secondary">
        Sign in to portal
      </SmartLink>
    </div>
  );
}

const featureText = [
  'Collect applications and resumes through one centralized applicant portal.',
  'Shortlist faster with AI-driven parsing, summaries, and role-based ranking.',
  'Assess practical engineering skill through .zip project evaluations.',
  'Move selected hires directly into offers, verification, and onboarding.',
];
const hashes = ['workflow', 'shortlisting', 'assessments', 'onboarding'];

function Svg({ html, ...props }) {
  return <span {...props} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function App() {
  const [menu, setMenu] = useState(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const f = (e) => {
      if (e.key === 'Escape') {
        setMenu(null);
        setMobile(false);
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  return (
    <div id="reconstruction">
      <div className="atmosphere" />
      <header onMouseLeave={() => setMenu(null)}>
        <SmartLink to="/" className="brand" aria-label="Yogyata Homepage">
          <YogyataWordmark />
        </SmartLink>
        <button
          className="hamburger"
          onClick={() => setMobile(!mobile)}
          aria-label="Toggle navigation"
          aria-expanded={mobile}
        >
          {mobile ? '✕' : '☰'}
        </button>
        <nav className={mobile ? 'mobile-open' : ''}>
          {Object.entries(MENUS).map(([name, items]) => (
            <div
              className="nav-item"
              key={name}
              onMouseEnter={() => setMenu(name)}
            >
              <button
                type="button"
                aria-expanded={menu === name}
                onClick={() => setMenu(menu === name ? null : name)}
                onFocus={() => setMenu(name)}
              >
                {name}
              </button>
              {menu === name && (
                <div className="dropdown">
                  {items.map(([text, to]) => (
                    <SmartLink
                      to={to}
                      key={text}
                      onClick={() => {
                        setMenu(null);
                        setMobile(false);
                      }}
                    >
                      {text}
                    </SmartLink>
                  ))}
                </div>
              )}
            </div>
          ))}
          <SmartLink
            to="#workflow"
            onMouseEnter={() => setMenu(null)}
            onClick={() => setMobile(false)}
          >
            Workflow
          </SmartLink>
          <SmartLink
            to="#roadmap"
            className="sales"
            onMouseEnter={() => setMenu(null)}
            onClick={() => setMobile(false)}
          >
            Roadmap
          </SmartLink>
        </nav>
        <div className="nav-right">
          <SmartLink to="/login" className="signin">
            Sign In
          </SmartLink>
          <SmartLink to="/register/recruiter" className="secondary">
            Recruiter Access
          </SmartLink>
          <SmartLink to="/register/candidate" className="primary">
            Get started
          </SmartLink>
        </div>
      </header>

      <main onClick={() => menu && setMenu(null)}>
        <section className="hero">
          <div className="hero-copy">
            <div className="reviews">
              <a href="#workflow" className="review">
                <span className="yg-pill-dot" />
                Merit-based hiring workflow
              </a>
              <a href="#assessments" className="review">
                <span className="yg-pill-dot" />
                Automated + human evaluation
              </a>
            </div>
            <h1>
              The AI-powered platform for <span>recruitment</span> and onboarding
            </h1>
            <p>
              Yogyata streamlines candidate screening, practical project assessments, and employee induction. Evaluate real engineering work through .zip submissions, structured scorecards, and seamless onboarding.
            </p>
            <CTA />
            <div className="benefits">
              {['Role-based access', 'Practical .zip assessments', 'Structured onboarding'].map((s) => (
                <span key={s}>
                  <span className="yg-check" aria-hidden="true">✓</span>
                  {s}
                </span>
              ))}
            </div>
            <div className="works">
              <span>Built for:</span>
              <span className="yg-role-tag">Administrators</span>
              <span className="yg-role-tag">Recruiters</span>
              <span className="yg-role-tag">Hiring Managers</span>
              <span className="yg-role-tag">Applicants</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="yg-hero-board">
              <div className="yg-board-header">
                <div className="yg-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="yg-board-title">Yogyata · Frontend Developer Pipeline</span>
                <span className="yg-board-badge">Sample Preview</span>
              </div>

              <div className="yg-board-grid">
                <div className="yg-mini-card">
                  <div className="yg-mini-label">AI Resume Shortlisting</div>
                  <div className="yg-mini-score">89% match</div>
                  <div className="yg-progress-track">
                    <div className="yg-progress-fill" style={{ width: '89%' }} />
                  </div>
                  <div className="yg-mini-tags">
                    <span>React</span>
                    <span>TypeScript</span>
                    <span>FastAPI</span>
                  </div>
                </div>

                <div className="yg-mini-card">
                  <div className="yg-mini-label">Practical .zip Archive</div>
                  <div className="yg-mini-file">task-tracker-app.zip</div>
                  <div className="yg-mini-row">
                    <span>Code structure</span>
                    <strong>88 / 100</strong>
                  </div>
                  <div className="yg-mini-row">
                    <span>Requirements met</span>
                    <strong>90 / 100</strong>
                  </div>
                </div>

                <div className="yg-mini-card yg-mini-wide">
                  <div className="yg-mini-label">Structured Onboarding Progress</div>
                  <div className="yg-onboard-steps">
                    <span className="done">✓ Offer accepted</span>
                    <span className="done">✓ ID proof verified</span>
                    <span className="pending">○ Bank details pending</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="yg-flyover-card">
              <span className="yg-fly-eyebrow">Decision support</span>
              <strong>Reviewer Scorecard Ready</strong>
              <p>AI summarizes code quality &amp; requirements; recruiters decide final selection.</p>
            </div>
          </div>

          <h2 className="trusted">End-to-end capabilities built into Yogyata</h2>
          <div className="marquee">
            <div className="marquee-track">
              {[0, 1].map((n) => (
                <div className="logo-set" key={n}>
                  {CAPABILITY_MARQUEE.map((label) => (
                    <span className="yg-marquee-pill" key={`${n}-${label}`}>
                      {label}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="overview" id="overview">
          <div className="badges">
            <a href="#workflow">
              <Svg html={icons[0]} />
              Objective, merit-based workflow
            </a>
            <a href="#roles">
              <Svg html={icons[1]} />
              Role-based access control
            </a>
          </div>
          <h2>
            Everything your hiring team and applicants
            <br className="desktop" /> need from application to induction
          </h2>
          <p>
            Move beyond static resumes and theoretical exercises with practical project evaluation and structured onboarding.
          </p>
          <div className="feature-grid">
            {featureText.map((t, i) => (
              <a className="feature-card" key={t} href={`#${hashes[i]}`}>
                <div className="feature-icon">
                  <Svg html={icons[i + 2]} />
                </div>
                <div>{t}</div>
              </a>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
