import React, { useState, useEffect, useRef } from 'react';

const features = [
  {
    title: 'Application Portal',
    description: 'Candidates browse available positions, review role criteria, and submit their resumes through a centralized portal.',
  },
  {
    title: 'Real-time Progress Tracking',
    description: 'Applicants monitor every hiring stage from initial submission through shortlisting, assessment, and selection.',
  },
  {
    title: 'Requisition Configuration',
    description: 'Administrators create, configure, and publish open positions along with specific skills and evaluation criteria.',
  },
];

function MockPanel({ index }) {
  if (index === 0) {
    return (
      <div className="yg-mock-frame">
        <div className="yg-mock-top">
          <span className="yg-mock-pill">Open Positions</span>
          <span className="yg-mock-muted">Centralized Applicant Portal</span>
        </div>
        <div className="yg-mock-list">
          {[
            ['Frontend Developer', 'React · TypeScript · Full-time', 'Apply'],
            ['Backend Developer', 'Python · FastAPI · PostgreSQL', 'Apply'],
            ['UI/UX Design Intern', 'Figma · Prototyping · Remote', 'Apply'],
          ].map(([role, meta, cta]) => (
            <div className="yg-mock-item" key={role}>
              <div>
                <strong>{role}</strong>
                <small>{meta}</small>
              </div>
              <span className="yg-mock-btn">{cta}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="yg-mock-frame">
        <div className="yg-mock-top">
          <span className="yg-mock-pill">Application Timeline</span>
          <span className="yg-mock-muted">Frontend Developer</span>
        </div>
        <div className="yg-timeline">
          {[
            ['1. Application & Resume Submission', 'Completed', true],
            ['2. AI-Driven Resume Shortlisting', 'Completed', true],
            ['3. Practical Project Assessment', 'In progress', false],
            ['4. Automated Project Evaluation', 'Upcoming', false],
            ['5. Structured Onboarding', 'Upcoming', false],
          ].map(([label, state, done]) => (
            <div className={'yg-step ' + (done ? 'is-done' : '')} key={label}>
              <span className="yg-step-dot" />
              <span className="yg-step-label">{label}</span>
              <span className="yg-step-state">{state}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="yg-mock-frame">
      <div className="yg-mock-top">
        <span className="yg-mock-pill">Requisition Builder</span>
        <span className="yg-mock-muted">Administrator Controls</span>
      </div>
      <div className="yg-form-preview">
        <div className="yg-field"><span>Role Title</span><strong>Backend Developer</strong></div>
        <div className="yg-field"><span>Required Skills</span><strong>Python, FastAPI, PostgreSQL</strong></div>
        <div className="yg-field"><span>Evaluation Criteria</span><strong>API design, DB modeling, unit tests</strong></div>
        <div className="yg-field"><span>Project Brief</span><strong>Shipment Status REST API (.zip)</strong></div>
      </div>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState(null);
  const [animated, setAnimated] = useState(false);
  const [hovered, setHovered] = useState(false);
  const current = useRef(0);
  const timer = useRef();
  const hover = useRef(false);
  const exitTimer = useRef();

  function schedule(ms = 5000) {
    clearTimeout(timer.current);
    if (!hover.current) {
      timer.current = setTimeout(() => {
        select((current.current + 1) % 3);
        schedule();
      }, ms);
    }
  }

  function select(i) {
    clearTimeout(exitTimer.current);
    if (i !== current.current) {
      setPrevious(current.current);
      current.current = i;
      setActive(i);
      setAnimated(true);
      exitTimer.current = setTimeout(() => setPrevious(null), 500);
    }
    schedule();
  }

  useEffect(() => {
    schedule();
    return () => {
      clearTimeout(timer.current);
      clearTimeout(exitTimer.current);
    };
  }, []);

  function enter(i) {
    hover.current = true;
    setHovered(true);
    clearTimeout(timer.current);
    select(i);
  }
  function leave() {
    hover.current = false;
    setHovered(false);
    schedule(4000);
  }
  function key(e, i) {
    let next = i;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % 3;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i + 2) % 3;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 2;
    else return;
    e.preventDefault();
    select(next);
    document.getElementById('capture-tab-' + next)?.focus();
  }

  return (
    <section id="workflow" className="capture-section" aria-labelledby="capture-heading">
      <main id="universal-capture">
        <div className="eyebrow">
          <img
            src="https://assets.21st.dev/42nd/studio/3d6c00421735b0a14e5847238429374a845b463c5521b1a89d675c57db056355/assets/capture.svg"
            alt=""
          />
          <span>Stage 1 · Application &amp; Resume Submission</span>
        </div>
        <h1 id="capture-heading">
          Streamline job discovery and resume intake,
          <br className="desktop-break" /> all on one centralized portal
        </h1>
        <div className="feature-tabs">
          <div className="tab-list" role="tablist" aria-label="Application portal features" aria-orientation="vertical">
            {features.map((f, i) => (
              <button
                key={f.title}
                id={'capture-tab-' + i}
                role="tab"
                aria-selected={active === i}
                aria-controls={'capture-panel-' + i}
                tabIndex={active === i ? 0 : -1}
                className={'feature-card ' + (active === i ? 'selected' : '')}
                onMouseEnter={() => enter(i)}
                onMouseLeave={leave}
                onClick={() => select(i)}
                onKeyDown={(e) => key(e, i)}
              >
                <span className="card-inner">
                  <strong>{f.title}</strong>
                  <span className="description">{f.description}</span>
                </span>
                <span className={'tab-line ' + (hovered ? 'hidden' : '')} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={'visuals ' + (active === 2 ? 'rules-view' : '')}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                id={'capture-panel-' + i}
                role="tabpanel"
                aria-labelledby={'capture-tab-' + i}
                aria-hidden={active !== i}
                className={'visual-pane pane-' + i + ' ' + (active === i ? 'active ' + (animated ? 'entering' : 'initial') : previous === i ? 'leaving' : 'inactive')}
              >
                <MockPanel index={i} />
              </div>
            ))}
          </div>
        </div>
        <MobileCarousel />
      </main>
    </section>
  );
}

function MobileCarousel() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const start = useRef(null);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setSlide((s) => (s + 1) % 3), 4500);
    return () => clearTimeout(t);
  }, [slide, paused]);

  function swipeEnd(e) {
    if (start.current === null) return;
    let delta = e.clientX - start.current;
    if (Math.abs(delta) > 35) setSlide((s) => Math.max(0, Math.min(2, s + (delta < 0 ? 1 : -1))));
    start.current = null;
  }

  return (
    <div
      className="mobile-carousel"
      role="region"
      aria-label="Application portal carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="mobile-window"
        onPointerDown={(e) => {
          start.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={swipeEnd}
      >
        <div className="mobile-track" style={{ transform: `translateX(-${slide * 100}%)` }}>
          {features.map((f, i) => (
            <div className="mobile-slide" key={f.title} aria-hidden={slide !== i}>
              <div className="yg-mobile-mock">
                <MockPanel index={i} />
              </div>
              <div className="mobile-card">
                <strong>{f.title}</strong>
                <p>{f.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mobile-dots">
        {features.map((f, i) => (
          <button
            key={f.title}
            aria-label={'Show slide ' + (i + 1) + ' of 3'}
            aria-pressed={slide === i}
            onClick={() => setSlide(i)}
            className={slide === i ? 'chosen' : ''}
          />
        ))}
      </div>
    </div>
  );
}
