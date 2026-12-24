import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import faqs from './faqs.json';

function Question({ item, index, open, onToggle }) {
  const panel = useRef(null);
  const row = useRef(null);
  const icon = useRef(null);
  const angles = useRef([0, 90]);
  const mounted = useRef(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    const from = [...angles.current];
    const target = open ? [180, 180] : [360, 270];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame;
    function tick(now) {
      const t = reduced ? 1 : Math.min((now - start) / 350, 1);
      const x = t - 1;
      const eased = x * x * (2.70158 * x + 1.70158) + 1;
      angles.current = from.map((v, i) => v + (target[i] - v) * eased);
      if (t === 1 && !open) angles.current = [0, 90];
      [...icon.current.children].forEach((line, i) => { line.style.transform = `rotate(${angles.current[i]}deg)`; });
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setHeight(panel.current.scrollHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel.current.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return <article ref={row} className={`faq${visible ? ' is-visible' : ''}${open ? ' is-open' : ''}`}>
    <button className="faq-toggle" id={`question-${index}`} aria-expanded={open} aria-controls={`answer-${index}`} onClick={onToggle}>
      <span className="question-text">{item.question}</span>
      <span className="plus" aria-hidden="true" ref={icon}><i/><i/></span>
    </button>
    <div className="answer" id={`answer-${index}`} role="region" aria-labelledby={`question-${index}`} aria-hidden={!open} inert={!open ? true : undefined} ref={panel} style={{ height: open ? height : 0 }}>
      <div className="answer-copy" dangerouslySetInnerHTML={{ __html: item.answer }}/>
    </div>
  </article>;
}

export default function App() {
  const [active, setActive] = useState(null);
  const section = useRef(null);
  useEffect(() => {
    const outside = e => { if (!e.target.closest('.faq')) setActive(null); };
    const escape = e => { if (e.key === 'Escape') { setActive(null); section.current?.querySelector('[aria-expanded="true"]')?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, []);
  return <main id="faq"><section className="faq-section" aria-labelledby="faq-title" ref={section}>
    <div className="faq-container">
      <h1 id="faq-title">Frequently Asked Questions</h1>
      <div className="questions">{faqs.map((item, index) => <Question key={item.question} item={item} index={index} open={active === index} onToggle={() => setActive(active === index ? null : index)}/>)}</div>
    </div>
  </section></main>;
}
