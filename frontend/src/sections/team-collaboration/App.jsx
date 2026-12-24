import { useEffect, useRef, useState } from 'react';

const features = [
  {
    title: 'Digital Offer Workflow',
    description: 'Issue offer letters with compensation and joining timelines so selected candidates can review and accept digitally.',
  },
  {
    title: 'Document Verification',
    description: 'Collect identity, degree, and bank records while tracking uploaded, verified, and pending items before day one.',
  },
  {
    title: 'Role-Based Portals',
    description: 'Administrators manage requisitions and scorecards while Applicants handle submissions, offers, and onboarding tasks.',
  },
];

function OnboardingMock({ index }) {
  if (index === 0) {
    return (
      <div className="yg-s5-card">
        <div className="yg-s5-head">
          <span>Digital Offer Letter</span>
          <span className="yg-s5-pill">Pending Response</span>
        </div>
        <h3>Frontend Developer · Nimbus Labs</h3>
        <div className="yg-s5-grid">
          <div><small>Compensation</small><strong>₹7,20,000 / year</strong></div>
          <div><small>Joining Date</small><strong>1 Feb 2027</strong></div>
        </div>
        <div className="yg-s5-actions">
          <span className="accept">Accept Offer</span>
          <span className="decline">Decline</span>
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="yg-s5-card">
        <div className="yg-s5-head">
          <span>Pre-Joining Verification Checklist</span>
          <span className="yg-s5-pill">4 / 6 Ready</span>
        </div>
        <div className="yg-s5-list">
          {[
            ['Identity Proof', 'Verified'],
            ['Degree Certificate', 'Uploaded'],
            ['Bank Account Details', 'Pending'],
            ['Code of Conduct Policy', 'Verified'],
          ].map(([name, status]) => (
            <div className="yg-s5-item" key={name}>
              <span>{name}</span>
              <strong className={status.toLowerCase()}>{status}</strong>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="yg-s5-card">
      <div className="yg-s5-head">
        <span>Role-Separated Access Control</span>
        <span className="yg-s5-pill">2 Portals</span>
      </div>
      <div className="yg-s5-grid">
        <div className="yg-s5-role">
          <strong>Administrator</strong>
          <small>Requisitions · Shortlisting · Assessment briefs · Onboarding checklists</small>
        </div>
        <div className="yg-s5-role">
          <strong>Applicant</strong>
          <small>Job board · Resume upload · .zip submission · Offer &amp; induction tasks</small>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [entering, setEntering] = useState(true);
  const [revision, setRevision] = useState(0);
  const timer = useRef();
  const transition = useRef();
  const hovered = useRef(false);
  const current = useRef(0);
  const visited = useRef(new Set([0]));
  const [mobile, setMobile] = useState(0);
  const mobilePaused = useRef(false);
  const mobileStopped = useRef(false);
  const drag = useRef(null);

  function schedule(delay = 5000) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      select((current.current + 1) % 3);
      schedule();
    }, delay);
  }
  function select(index) {
    if (current.current === index) return;
    current.current = index;
    visited.current.add(index);
    setActive(index);
    setRevision((r) => r + 1);
    clearTimeout(transition.current);
    setExiting(true);
    transition.current = setTimeout(() => {
      setShown(index);
      setExiting(false);
      setEntering(true);
    }, 500);
  }
  function enter(index) {
    hovered.current = true;
    clearTimeout(timer.current);
    select(index);
  }
  function leave() {
    hovered.current = false;
    schedule(4000);
  }
  function click(index) {
    select(index);
    if (!hovered.current) schedule();
  }
  function keyboard(event, index) {
    let next = index;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % 3;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + 2) % 3;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 2;
    else return;
    event.preventDefault();
    click(next);
    document.getElementById(`feature-tab-${next}`)?.focus();
  }
  useEffect(() => {
    schedule();
    return () => {
      clearTimeout(timer.current);
      clearTimeout(transition.current);
    };
  }, []);
  useEffect(() => {
    const id = setInterval(() => {
      if (!mobilePaused.current && !mobileStopped.current) setMobile((i) => (i + 1) % 3);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  return (
    <main id="onboarding">
      <div className="ambient blue">
        <img src="https://assets.21st.dev/42nd/studio/e9d10511530fcb7f83baaadca60b9bba675a2e1d57074e27a78df728a4eb542f/assets/blue-glow.svg" alt="" />
      </div>
      <div className="ambient green">
        <img src="https://assets.21st.dev/42nd/studio/e9d10511530fcb7f83baaadca60b9bba675a2e1d57074e27a78df728a4eb542f/assets/green-glow.svg" alt="" />
      </div>
      <section id="team-collaboration" aria-labelledby="section-title">
        <div className="container">
          <div className="eyebrow">
            <img src="https://assets.21st.dev/42nd/studio/e9d10511530fcb7f83baaadca60b9bba675a2e1d57074e27a78df728a4eb542f/assets/team-icon.svg" alt="" />
            <span>Stage 5 · Structured Onboarding</span>
          </div>
          <div className="heading">
            <h1 id="section-title">Transition selected candidates smoothly into day one</h1>
            <p>Digital offers, document verification, and onboarding checklists inside one role-separated workspace.</p>
          </div>
          <div className="desktop-tabs">
            <div className="artwork" role="tabpanel" id="feature-panel" aria-labelledby={`feature-tab-${active}`}>
              <div
                key={shown}
                onAnimationEnd={(e) => {
                  if (e.animationName === 'team-collaboration-base-in') setEntering(false);
                }}
                className={`illustration illustration-${shown} ${exiting ? 'exiting' : entering ? 'entering' : ''}`}
              >
                <div className="base">
                  <OnboardingMock index={shown} />
                </div>
              </div>
            </div>
            <div className="tab-list" role="tablist" aria-label="Onboarding features" aria-orientation="vertical">
              {features.map((feature, i) => (
                <button
                  key={feature.title}
                  id={`feature-tab-${i}`}
                  className={`feature-tab ${active === i ? 'active' : ''} ${i === 2 ? 'crm' : ''}`}
                  role="tab"
                  aria-selected={active === i}
                  aria-controls="feature-panel"
                  tabIndex={active === i ? 0 : -1}
                  onMouseEnter={() => enter(i)}
                  onMouseLeave={leave}
                  onClick={() => click(i)}
                  onKeyDown={(e) => keyboard(e, i)}
                >
                  <span className="tab-inner">
                    <strong>{feature.title}</strong>
                    <span>{feature.description}</span>
                  </span>
                  <span key={active === i ? revision : 'inactive'} className={`progress ${active === i ? 'running' : visited.current.has(i) ? 'complete' : ''}`} />
                </button>
              ))}
            </div>
          </div>
          <div
            className="mobile-carousel"
            onMouseEnter={() => (mobilePaused.current = true)}
            onMouseLeave={() => (mobilePaused.current = false)}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch') drag.current = e.clientX;
            }}
            onPointerUp={(e) => {
              const start = drag.current;
              drag.current = null;
              if (start !== null && Math.abs(e.clientX - start) > 35) {
                const step = e.clientX < start ? 1 : 2;
                mobileStopped.current = true;
                setMobile((i) => (i + step) % 3);
              }
            }}
          >
            <div className="mobile-mask">
              <div className="mobile-track" style={{ transform: `translateX(-${mobile * 100}%)` }}>
                {features.map((f, i) => (
                  <article key={f.title}>
                    <OnboardingMock index={i} />
                    <div className="mobile-copy">
                      <strong>{f.title}</strong>
                      <p>{f.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <div className="dots">
              {features.map((f, i) => (
                <button
                  key={f.title}
                  aria-label={`Show slide ${i + 1} of 3`}
                  aria-pressed={mobile === i}
                  className={mobile === i ? 'selected' : ''}
                  onClick={() => {
                    mobileStopped.current = true;
                    setMobile(i);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
