import { Link } from 'react-router-dom';

const ROLES = [
  {
    label: 'Administrator Portal',
    subtitle: 'Recruiters & Hiring Managers',
    items: [
      ['Requisition Management', 'Create, configure, and publish open positions along with specific evaluation criteria.'],
      ['Candidate Shortlisting', 'Review AI-generated candidate rankings, resume summaries, and qualification insights.'],
      ['Assessment Management', 'Define project briefs, review submitted .zip archives, and examine evaluation scorecards.'],
      ['Onboarding Administration', 'Issue offer letters, verify submitted candidate documentation, and monitor completion.'],
    ],
    ctaLabel: 'Request Recruiter Access',
    ctaTo: '/register/recruiter',
  },
  {
    label: 'Applicant Portal',
    subtitle: 'Candidates',
    items: [
      ['Application Portal', 'Browse open roles, submit resumes, and monitor application progress in real time.'],
      ['Assessment Submission', 'Access assigned project specifications, build the application, and upload the .zip archive.'],
      ['Onboarding Portal', 'Review and accept offers, upload verification documents, and complete onboarding tasks.'],
    ],
    ctaLabel: 'Create Candidate Account',
    ctaTo: '/register/candidate',
  },
];

export default function App() {
  return (
    <main id="roles">
      <section className="integrations-section" aria-labelledby="integrations-title">
        <div className="container">
          <div className="stack">
            <div className="stack intro">
              <h1 id="integrations-title">Dedicated portals for Administrators &amp; Applicants</h1>
              <div className="description">
                <p>
                  Yogyata keeps recruiter and candidate experiences strictly separated — connecting every workflow from job creation and .zip project assessment to onboarding inside one cohesive frontend.
                </p>
              </div>
              <div className="yg-role-actions">
                <Link className="explore-button yg-static-btn" to="/login">
                  Sign In to Portal
                </Link>
              </div>
            </div>

            <div className="yg-roles-grid">
              {ROLES.map((role) => (
                <article className="yg-role-card" key={role.label}>
                  <div className="yg-role-card-head">
                    <h2>{role.label}</h2>
                    <span>{role.subtitle}</span>
                  </div>
                  <ul>
                    {role.items.map(([title, desc]) => (
                      <li key={title}>
                        <strong>{title}</strong>
                        <p>{desc}</p>
                      </li>
                    ))}
                  </ul>
                  <Link className="yg-role-cta" to={role.ctaTo}>
                    {role.ctaLabel} →
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
