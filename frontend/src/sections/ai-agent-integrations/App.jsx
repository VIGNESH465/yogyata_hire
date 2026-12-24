import { useEffect, useRef, useState } from 'react';

const features = [
  {
    title: 'Project Brief Assignment',
    description: 'Shortlisted candidates receive a real-world project brief with clear requirements, deliverables, and deadlines.',
  },
  {
    title: '.zip Archive Submission',
    description: 'Candidates build functional applications using AI-assisted workflows and upload their packaged .zip source code.',
  },
  {
    title: 'Automated Project Evaluation',
    description: 'Yogyata inspects code structure, quality, and requirement adherence to produce a structured reviewer scorecard.',
  },
];

function AmbientBackground() {
  return (
    <div className="ambient" aria-hidden="true">
      <svg className="blue-glow" width="1997" height="1791" viewBox="0 0 1997 1791">
        <defs>
          <filter id="blue-blur" x="0" y="0" width="1997" height="1791" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="285.858" />
          </filter>
        </defs>
        <path opacity=".3" filter="url(#blue-blur)" d="M572 572H1101.5C1280.16 572 1425 716.836 1425 895.5C1425 1074.16 1280.16 1219 1101.5 1219H572V572Z" fill="#93C5FD" />
      </svg>
      <svg className="green-glow" width="2110" height="1792" viewBox="0 0 2110 1792">
        <defs>
          <filter id="green-blur" x="0" y="0" width="2110" height="1792" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="285.858" />
          </filter>
        </defs>
        <path opacity=".2" filter="url(#green-blur)" d="M572 896C572 717.06 717.06 572 896 572L1538 572V1220H896C717.06 1220 572 1074.94 572 896Z" fill="#60A5FA" />
      </svg>
    </div>
  );
}

function AssessmentMock({ index }) {
  if (index === 0) {
    return (
      <div className="yg-s4-card">
        <div className="yg-s4-head">
          <span>Project Brief · Frontend Developer</span>
          <span className="yg-s4-tag">Active</span>
        </div>
        <h3>Task Tracker Web Application</h3>
        <p>Build a responsive task manager using React &amp; TypeScript with filtering, persistence, and a clear README.</p>
        <ul>
          <li>Exclude node_modules from your .zip package</li>
          <li>Include responsive mobile &amp; desktop layouts</li>
          <li>Document setup steps and architecture choices</li>
        </ul>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="yg-s4-card">
        <div className="yg-s4-head">
          <span>.zip Archive Upload</span>
          <span className="yg-s4-tag">Validated</span>
        </div>
        <div className="yg-s4-drop">
          <div className="yg-s4-zip">ZIP</div>
          <strong>aarav-task-tracker.zip</strong>
          <span>1.4 MB · Ready for automated &amp; human evaluation</span>
        </div>
        <div className="yg-s4-note">
          Single archive validation checks file extension, size limits, and required project structure.
        </div>
      </div>
    );
  }
  return (
    <div className="yg-s4-card">
      <div className="yg-s4-head">
        <span>Evaluation Scorecard</span>
        <span className="yg-s4-tag">84 / 100</span>
      </div>
      {[
        ['Requirements met', 90],
        ['Code structure', 88],
        ['Implementation quality', 82],
        ['Documentation', 74],
      ].map(([label, val]) => (
        <div className="yg-s4-score-row" key={label}>
          <div><span>{label}</span><strong>{val}/100</strong></div>
          <div className="yg-s4-track"><div className="yg-s4-fill" style={{ width: `${val}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState(null);
  const current = useRef(0);
  const timer = useRef();
  const cleanup = useRef();
  const hovered = useRef(false);
  const buttons = useRef([]);
  const touchStart = useRef(null);

  const mobile = () => window.matchMedia('(max-width: 767px)').matches;
  function schedule(delay = 5000) {
    clearTimeout(timer.current);
    if (!hovered.current) timer.current = setTimeout(() => select((current.current + 1) % 3), delay);
  }
  function select(index) {
    clearTimeout(timer.current);
    if (index !== current.current) {
      setPrevious(current.current);
      current.current = index;
      setActive(index);
      clearTimeout(cleanup.current);
      cleanup.current = setTimeout(() => setPrevious(null), 500);
    }
    schedule(mobile() ? 4000 : 5000);
  }
  useEffect(() => {
    schedule(mobile() ? 4000 : 5000);
    return () => {
      clearTimeout(timer.current);
      clearTimeout(cleanup.current);
    };
  }, []);
  function enter(index) {
    hovered.current = true;
    clearTimeout(timer.current);
    select(index);
  }
  function leave() {
    hovered.current = false;
    schedule(4000);
  }
  function key(event, index) {
    let next;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % 3;
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + 2) % 3;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = 2;
    if (next !== undefined) {
      event.preventDefault();
      select(next);
      buttons.current[next]?.focus();
    }
  }

  return (
    <main id="assessments" className="integrations">
      <AmbientBackground />
      <section className="section-content" aria-labelledby="section-heading">
        <div className="eyebrow">
          <img
            src="https://assets.21st.dev/42nd/studio/2a4f4bdbb959fe2c6d4a5174c0b37377cdac1703bba45f546ea047d397b3bb8a/assets/source-0.svg"
            alt=""
          />
          Stage 3 &amp; 4 · Practical Assessment Engine
        </div>
        <h1 id="section-heading">
          Evaluate candidates on working applications, not static resumes
        </h1>
        <div className="feature-tabs">
          <div className="tab-list" role="tablist" aria-label="Practical assessment features" aria-orientation="vertical">
            {features.map((feature, index) => (
              <button
                key={feature.title}
                ref={(e) => (buttons.current[index] = e)}
                id={'tab-' + index}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-controls={'panel-' + index}
                tabIndex={index === active ? 0 : -1}
                className={'feature-tab ' + (active === index ? 'selected' : '')}
                onMouseEnter={() => enter(index)}
                onMouseLeave={leave}
                onClick={() => select(index)}
                onKeyDown={(e) => key(e, index)}
              >
                <span className="tab-inner">
                  <span className="tab-title">{feature.title}</span>
                  <span className="tab-description">{feature.description}</span>
                </span>
                <span className="tab-progress" key={active === index ? 'progress-active' : 'progress-inactive'} />
              </button>
            ))}
          </div>
          <div className="artwork">
            {features.map((feature, index) => (
              <div
                key={index}
                role="tabpanel"
                id={'panel-' + index}
                aria-labelledby={'tab-' + index}
                aria-hidden={index !== active}
                className={'art-panel panel-' + index + ' ' + (index === active ? 'entering' : index === previous ? 'leaving' : 'hidden')}
              >
                <AssessmentMock index={index} />
              </div>
            ))}
          </div>
          <div
            className="mobile-carousel"
            onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStart.current === null) return;
              const delta = e.changedTouches[0].clientX - touchStart.current;
              if (Math.abs(delta) > 40) select((current.current + (delta < 0 ? 1 : 2)) % 3);
              touchStart.current = null;
            }}
            onMouseEnter={() => {
              hovered.current = true;
              clearTimeout(timer.current);
            }}
            onMouseLeave={leave}
          >
            <div className="mobile-track" style={{ transform: `translateX(calc(-${active * 100}% - ${active * 20}px))` }}>
              {features.map((f, i) => (
                <article key={f.title} className="mobile-slide">
                  <AssessmentMock index={i} />
                  <div className="mobile-caption">
                    <strong>{f.title}</strong>
                    <p>{f.description}</p>
                  </div>
                </article>
              ))}
            </div>
            <div className="carousel-controls">
              <div className="dots">
                {features.map((f, i) => (
                  <button
                    key={f.title}
                    aria-label={'Show slide ' + (i + 1) + ' of 3'}
                    aria-pressed={i === active}
                    onClick={() => select(i)}
                    className={i === active ? 'active' : ''}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
