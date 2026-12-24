import { useEffect, useRef } from 'react';
import { integrations } from './integrations';

function IntegrationRow({ items, reverse }) {
  const track = useRef(null);
  const state = useRef({ position: 0, paused: false, drag: null, moved: false, timer: null });
  useEffect(() => {
    const element = track.current;
    const s = state.current;
    const paint = () => { element.style.transform = `translate3d(${s.position}px,0,0)`; };
    const tick = () => {
      clearTimeout(s.timer);
      if (s.paused || window.innerWidth < 768) return;
      const width = element.querySelector('.bubble-set').getBoundingClientRect().width;
      if (Math.abs(s.position) >= width) {
        s.position += s.position < 0 ? width : -width;
        element.style.transition = 'none';
        paint();
        void element.offsetWidth;
      }
      element.style.transition = 'transform 1s linear';
      s.position += reverse ? 10 : -10;
      paint();
      s.timer = setTimeout(tick, 1000);
    };
    s.resume = tick;
    tick();
    return () => clearTimeout(s.timer);
  }, [reverse]);
  const pause = () => { const s = state.current; s.paused = true; clearTimeout(s.timer); };
  const resume = () => { const s = state.current; if (s.drag) return; s.paused = false; s.resume(); };
  const down = (event) => {
    if (event.button !== 0 || window.innerWidth < 768) return;
    pause();
    const s = state.current;
    s.moved = false;
    s.drag = { x: event.clientX, position: s.position };
  };
  const move = (event) => {
    const s = state.current;
    if (!s.drag) return;
    const delta = event.clientX - s.drag.x;
    if (Math.abs(delta) > 5) {
      s.moved = true;
      track.current.setPointerCapture(event.pointerId);
      track.current.classList.add('dragging');
      track.current.style.transition = 'transform .1s linear';
      s.position = s.drag.position + delta;
      track.current.style.transform = `translate3d(${s.position}px,0,0)`;
    }
  };
  const up = () => { state.current.drag = null; track.current.classList.remove('dragging'); };
  return <div className="row-window">
    <div className="bubble-track" ref={track} onMouseEnter={pause} onMouseLeave={resume}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onDragStart={e => e.preventDefault()}>
      {[-1, 0, 1, 2].map(copy => <div className={`bubble-set copy-${copy}`} key={copy} aria-hidden={copy !== 0 ? true : undefined}>
        {items.map(item => <span className="bubble-shell" key={item.name}>
          <a className="bubble" href={item.href} tabIndex={copy === 0 ? 0 : -1}
            aria-label={item.name} onClick={event => { if (state.current.moved) event.preventDefault(); }}
            onFocus={pause} onBlur={resume}>
            <img src={item.src} width="24" height="24" alt="" draggable="false" />
            <span>{item.name}</span>
          </a>
        </span>)}
      </div>)}
    </div>
  </div>;
}
export default function App() {
  return <main>
    <section className="integrations-section" aria-labelledby="integrations-title">
      <header className="section-header">
        <h2 id="integrations-title">Connect the tools you love with 400+&nbsp;integrations</h2>
        <p>Wrike Integrate easily syncs Wrike with almost any app your business uses and automates processes both outside and inside our&nbsp;platform.</p>
      </header>
      <div className="integrations">
        {integrations.map((items, i) => <IntegrationRow key={i} items={items} reverse={i === 1} />)}
      </div>
    </section>
  </main>;
}
