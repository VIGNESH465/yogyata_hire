import React, { useEffect, useRef, useState } from 'react';

const features = [
  {
    title: 'Automated Resume Parsing',
    text: 'Extract qualifications, skills, education, and relevant experience against defined role criteria in seconds.',
  },
  {
    title: 'AI Qualification Summaries',
    text: 'Review concise, structured candidate summaries highlighting strengths, alignment, and gaps for faster screening.',
  },
  {
    title: 'Criteria-Based Ranking',
    text: 'Rank applicants transparently to assist the hiring team in shortlisting while keeping humans in final control.',
  },
];

function AmbientLight() {
  return (
    <div className="ambient" aria-hidden="true">
      <svg className="cyan" width="1997" height="1791" viewBox="0 0 1997 1791">
        <defs>
          <filter id="cyan-blur" x="0" y="0" width="1997" height="1791" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="285.858" />
          </filter>
        </defs>
        <path opacity=".3" filter="url(#cyan-blur)" d="M572 572H1101.5C1280.16 572 1425 716.836 1425 895.5C1425 1074.16 1280.16 1219 1101.5 1219H572V572Z" fill="#93C5FD" />
      </svg>
      <svg className="green" width="2110" height="1792" viewBox="0 0 2110 1792">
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

function ScreeningMock({ index }) {
  if (index === 0) {
    return (
      <div className="yg-s3-card">
        <div className="yg-s3-head">
          <span>Parsed Resume Snapshot</span>
          <span className="yg-s3-badge">Sample</span>
        </div>
        <div className="yg-s3-chips">
          {['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'REST APIs', 'Git'].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <div className="yg-s3-meta">
          <div><small>Education</small><strong>B.E. Computer Science (2025)</strong></div>
          <div><small>Experience</small><strong>1 year · Frontend Intern &amp; Dev</strong></div>
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="yg-s3-card">
        <div className="yg-s3-head">
          <span>AI Screening Summary</span>
          <span className="yg-s3-badge">Decision Support</span>
        </div>
        <p className="yg-s3-summary">
          High alignment with React, TypeScript, and responsive UI delivery. Practical dashboard experience demonstrated across academic and internship projects.
        </p>
        <div className="yg-s3-split">
          <div className="good"><strong>Strengths</strong><span>Reusable components, strong layout execution</span></div>
          <div className="gap"><strong>Verify in task</strong><span>Automated unit testing coverage</span></div>
        </div>
      </div>
    );
  }
  return (
    <div className="yg-s3-card">
      <div className="yg-s3-head">
        <span>Shortlist Ranking · Frontend Developer</span>
        <span className="yg-s3-badge">3 Sample Profiles</span>
      </div>
      <div className="yg-s3-ranks">
        {[
          ['Aarav Nair', '92% skills · 85% exp', 89],
          ['Meera Krishnan', '74% skills · 72% exp', 76],
          ['Karthik Iyer', '84% skills · 78% exp', 82],
        ].map(([name, meta, score]) => (
          <div className="yg-s3-row" key={name}>
            <div className="yg-s3-row-info">
              <strong>{name}</strong>
              <small>{meta}</small>
            </div>
            <div className="yg-s3-bar-wrap">
              <div className="yg-s3-bar" style={{ width: `${score}%` }} />
            </div>
            <span className="yg-s3-score">{score}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState(1);
  const [shown, setShown] = useState(1);
  const [leaving, setLeaving] = useState(false);
  const activeRef = useRef(1);
  const shownRef = useRef(1);
  const hovered = useRef(false);
  const timer = useRef();
  const transition = useRef();
  const buttons = useRef([]);
  const sceneRef = useRef();

  useEffect(() => {
    const node = sceneRef.current;
    if (!node) return;
    const anim = node.animate(
      [
        { opacity: leaving ? 1 : 0.4, transform: leaving ? 'translateY(0)' : 'translateY(8px)' },
        { opacity: leaving ? 0 : 1, transform: leaving ? 'translateY(-6px)' : 'translateY(0)' },
      ],
      { duration: leaving ? 320 : 420, easing: 'ease-out', fill: 'both' },
    );
    return () => anim.cancel();
  }, [shown, leaving]);

  const select = (index) => {
    activeRef.current = index;
    setActive(index);
    clearTimeout(transition.current);
    if (shownRef.current === index) {
      setLeaving(false);
      return;
    }
    setLeaving(true);
    transition.current = setTimeout(() => {
      shownRef.current = index;
      setShown(index);
      setLeaving(false);
    }, 320);
  };

  const schedule = (delay = 5000) => {
    clearTimeout(timer.current);
    if (hovered.current) return;
    timer.current = setTimeout(() => {
      select((activeRef.current + 1) % 3);
      schedule();
    }, delay);
  };

  useEffect(() => {
    schedule();
    return () => {
      clearTimeout(timer.current);
      clearTimeout(transition.current);
    };
  }, []);

  const enter = (i) => {
    hovered.current = true;
    clearTimeout(timer.current);
    select(i);
  };
  const leave = () => {
    hovered.current = false;
    schedule(4000);
  };
  const click = (i) => {
    select(i);
    schedule();
  };
  const keyboard = (e, i) => {
    i = activeRef.current;
    let next = i;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % 3;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i + 2) % 3;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 2;
    else return;
    e.preventDefault();
    click(next);
    buttons.current[next]?.focus();
  };

  return (
    <main>
      <AmbientLight />
      <section id="shortlisting" aria-labelledby="context-heading">
        <div className="section-inner">
          <div className="eyebrow">
            <img
              src="https://assets.21st.dev/42nd/studio/bed4e9ab9bc4d59eb9d640be8ca2af67000a88fcc0c10022b8d6472629a428cf/assets/asset-0.svg"
              alt=""
            />
            <span>Stage 2 · AI-Driven Resume Shortlisting</span>
          </div>
          <h1 id="context-heading">
            Give your hiring team clear qualification insights from every resume
          </h1>
          <div className="feature-layout">
            <div className="illustration" role="tabpanel" id="feature-panel" aria-labelledby={`feature-tab-${active}`}>
              <div ref={sceneRef} key={shown} className={`scene scene-${shown}`}>
                <ScreeningMock index={shown} />
              </div>
            </div>
            <div className="feature-tabs" role="tablist" aria-label="Resume shortlisting features">
              {features.map((f, i) => (
                <button
                  key={f.title}
                  ref={(e) => (buttons.current[i] = e)}
                  id={`feature-tab-${i}`}
                  role="tab"
                  aria-controls="feature-panel"
                  aria-selected={active === i}
                  tabIndex={active === i ? 0 : -1}
                  className={`feature-card ${active === i ? 'selected' : ''}`}
                  onMouseEnter={() => enter(i)}
                  onMouseLeave={leave}
                  onClick={() => click(i)}
                  onKeyDown={(e) => keyboard(e, i)}
                >
                  <span className="card-inner">
                    <span className="card-title">{f.title}</span>
                    <span className="card-copy">{f.text}</span>
                  </span>
                  <span className="edge" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <div className="mobile-controls">
            <button aria-label="Previous slide" onClick={() => click((active + 2) % 3)}>‹</button>
            {features.map((f, i) => (
              <button
                key={i}
                aria-label={`Show slide ${i + 1} of 3`}
                aria-pressed={active === i}
                className={active === i ? 'current' : ''}
                onClick={() => click(i)}
              />
            ))}
            <button aria-label="Next slide" onClick={() => click((active + 1) % 3)}>›</button>
          </div>
        </div>
      </section>
    </main>
  );
}
