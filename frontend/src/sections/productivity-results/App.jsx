const phases = [
  {
    badge: 'Phase 1',
    unit: 'Foundation',
    title: 'Core Platform & Resume Screening',
    description:
      'Role-based access control for Administrators and Applicants, job board, application submission portal, resume management, and automated resume parsing, scoring, and shortlisting.',
  },
  {
    badge: 'Phase 2',
    unit: 'Evaluation',
    title: 'Practical Assessment Engine',
    description:
      'Project brief creation and assignment workflows, secure .zip archive upload and validation pipeline, and automated codebase analysis with reviewer scorecard generation.',
  },
  {
    badge: 'Phase 3',
    unit: 'Induction',
    title: 'Onboarding Management',
    description:
      'Offer generation and digital acceptance workflow, document collection and verification checklists, and automated status notifications across all lifecycle stages.',
  },
];

export default function App() {
  return (
    <main id="roadmap">
      <section id="productivity-results" aria-labelledby="results-title">
        <div className="results-inner">
          <h2 id="results-title">Implementation roadmap across three focused phases</h2>
          <div className="results-grid">
            {phases.map((phase) => (
              <article className="result-card" key={phase.badge}>
                <div className="stat-row">
                  <div className="display-stat">{phase.badge}</div>
                  <div className="stat-unit">{phase.unit}</div>
                </div>
                <div className="result-title">{phase.title}</div>
                <p>{phase.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
