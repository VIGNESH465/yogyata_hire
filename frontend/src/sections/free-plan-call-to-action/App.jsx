import React from 'react';
import { Link } from 'react-router-dom';
import './style.css';

export default function App() {
  return (
    <main className="section-shell">
      <section className="free-plan-cta" aria-labelledby="cta-title">
        <div className="cta-content">
          <div className="cta-heading">
            <h1 id="cta-title">Experience merit-based hiring with Yogyata.</h1>
            <p>Screen resumes. Evaluate real .zip projects. Onboard seamlessly.</p>
          </div>
          <div className="cta-actions">
            <Link className="button primary" to="/register/candidate">
              Create candidate account
            </Link>
            <Link className="button secondary" to="/register/recruiter">
              Request recruiter access
            </Link>
          </div>
          <div className="retention">
            <span>Separate portals for Administrators and Applicants with interactive demo workflows.</span>
          </div>
        </div>

        <div className="card card-recording yg-cta-mini" aria-hidden="true">
          <small>Practical Evaluation</small>
          <strong>task-tracker.zip</strong>
          <span>Scorecard: 84 / 100</span>
        </div>
        <div className="card card-summary yg-cta-mini" aria-hidden="true">
          <small>Onboarding Checklist</small>
          <strong>4 / 6 Verified</strong>
          <span>Offer accepted · ID verified</span>
        </div>
      </section>
    </main>
  );
}
