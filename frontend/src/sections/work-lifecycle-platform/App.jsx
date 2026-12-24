import React, {useState,useRef,useEffect} from 'react';
import content from './content.json';

// The source's small SVG artwork is kept editable and replayed on each hover.
function Icon({markup}) {
 const [iteration,setIteration]=useState(0);
 return <span className="icon" onMouseEnter={()=>setIteration(i=>i+1)}><span key={iteration} dangerouslySetInnerHTML={{__html:markup}}/></span>;
}
function ProductVideo({slide}) {
 const ref=useRef(null);
 const [paused,setPaused]=useState(false);
 return <div className={"product-media media-"+slide.id}>
  <div className="media-background"/>
  <video ref={ref} src={slide.video} autoPlay loop muted playsInline preload="auto" onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)}/>
  <button className="playback" aria-label={paused?'Play':'Pause'} title={paused?'Play':'Pause'} onClick={()=>{const v=ref.current;if(v.paused)v.play();else v.pause();}}>
   {paused?<svg width="20" height="20" viewBox="0 0 20 20"><path fill="currentColor" d="M5 3L17 10 5 17Z"/></svg>:<svg width="20" height="20" viewBox="0 0 20 20"><path fill="currentColor" d="M4 3H8V17H4ZM12 3H16V17H12Z"/></svg>}
  </button>
 </div>
}
function TrialModal({onClose}) {
 const [notice,setNotice]=useState('');
 useEffect(()=>{const onKey=e=>{if(e.key==='Escape')onClose()};document.addEventListener('keydown',onKey);const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=old}},[onClose]);
 return <div className="modal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="modal" role="dialog" aria-modal="true" aria-labelledby="trial-title">
   <button className="close" title="Close" aria-label="Close" onClick={onClose}>×</button>
   <h2 id="trial-title">Start free trial</h2>
   <p>Free 14-day trial. No credit card required.<br/>Cancel anytime.</p>
   <form onSubmit={e=>{e.preventDefault();setNotice('This preview does not create an account. Visit Wrike to start your trial.')}}>
    <input autoFocus type="email" required aria-label="Enter your business email" placeholder="Enter your business email"/>
    <button className="primary" type="submit">Try Wrike for free</button>
   </form>
   <button className="google" onClick={()=>setNotice('Google sign-in is available on wrike.com.')}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.61-2.42l-3.24-2.51c-.9.6-2.04.97-3.37.97-2.61 0-4.82-1.76-5.61-4.14H3.04v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.9a6 6 0 0 1 0-3.8V7.51H3.04a10 10 0 0 0 0 8.98l3.35-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.96 5.51l3.35 2.59C7.18 7.72 9.39 5.96 12 5.96Z"/></svg> or use Google account</button>
   {notice&&<p className="notice" role="status">{notice} <a href="https://www.wrike.com/free-trial/" target="_blank" rel="noreferrer">Open Wrike →</a></p>}
  </div>
 </div>
}
export default function App(){
 const [active,setActive]=useState(0),[modal,setModal]=useState(false);
 const tabs=useRef([]);
 const select=(index)=>setActive(index);
 return <main>
  <section className="lifecycle" aria-labelledby="lifecycle-title">
   <header className="section-header">
    <h1 id="lifecycle-title">Your work needs more than a task&nbsp;manager</h1>
    <p>Wrike gives humans and agents the context, control, and collaboration needed to see work through to&nbsp;completion.<br/></p>
   </header>
   <nav className="tabs-container" aria-label="Work lifecycle">
    <div className="tabs" role="tablist">{content.tabs.map((tab,i)=><button ref={e=>tabs.current[i]=e} key={i} role="tab" aria-selected={active===i} aria-controls={'panel-'+i} id={'tab-'+i} tabIndex={active===i?0:-1} className={'tab '+(active===i?'active':'')} onClick={()=>select(i)} onKeyDown={e=>{let next;if(e.key==='ArrowRight')next=(i+1)%5;if(e.key==='ArrowLeft')next=(i+4)%5;if(e.key==='Home')next=0;if(e.key==='End')next=4;if(next!==undefined){e.preventDefault();select(next);tabs.current[next].focus();}}}><Icon markup={tab.svg}/><span>{['Ideate','Plan','Deliver','Report','Evolve'][i]}</span></button>)}</div>
   </nav>
   <div className="panels">{content.slides.map((slide,i)=><article key={slide.id} className={'panel '+(active===i?'selected':'')} role="tabpanel" id={'panel-'+i} aria-labelledby={'tab-'+i} aria-hidden={active!==i} inert={active!==i?true:undefined}>
    <div className="feature-info">
     <p className="caption">{slide.caption}</p><h2>{slide.title}</h2><p className="description">{slide.description}</p>
     <div className="chips">{slide.links.map(link=><a key={link.url} className="chip" href={link.url}><Icon markup={link.svg}/><span>{link.text}</span></a>)}</div>
    </div>
    <ProductVideo slide={slide}/>
   </article>)}</div>
   <div className="actions"><button className="primary" onClick={()=>setModal(true)}>Try Wrike for free</button><a className="all-features" href="https://www.wrike.com/features/">See all features <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 13L15 8L10 3M14 8H0" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg></a></div>
  </section>
  {modal&&<TrialModal onClose={()=>setModal(false)}/>}
 </main>
}
