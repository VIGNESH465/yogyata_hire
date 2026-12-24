import {useState,useRef,useEffect} from 'react';

const teams=[
 {title:'Product management',points:['Centralize communications','Design custom fields for your workspace','Create team-specific workflows'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/product.webp',href:'https://www.wrike.com/teams/product-management/'},
 {title:'Marketing and creative',points:['Manage cross-functional campaigns','Streamline asset requests','Visualize team workloads'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/marketing.webp',href:'https://www.wrike.com/marketing/'},
 {title:'Professional services',points:['Consolidate projects and clients','Track billable hours','Monitor budgets and resources'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/services.webp',href:'https://www.wrike.com/professional-services-management/'},
 {title:'Project management',points:['Align strategy and OKRs','Execute projects and programs','Standardize processes'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/project.webp',href:'https://www.wrike.com/project-management-office/'},
 {title:'IT and engineering',points:['Streamline IT and engineering ops','Automate service requests','Deliver results with momentum'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/it.webp',href:'https://www.wrike.com/teams/it-project-management/'},
 {title:'Operations',points:['Accelerate approvals','Standardize workflows with templates','Automate repetitive tasks'],image:'https://assets.21st.dev/42nd/studio/df22af03cd379114aa109aecccbabab3dc964ccaca11fbfc7e1e650e64350b46/assets/operations.webp',href:'https://www.wrike.com/teams/business-operations/'}
];
function Arrow(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m10 13 5-5-5-5M14 8H0" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>}
export default function App(){
 const rail=useRef(null),view=useRef(null),gesture=useRef(null),moved=useRef(false);
 const [offset,setOffset]=useState(0),[max,setMax]=useState(0),[dragging,setDragging]=useState(false),[step,setStep]=useState(310.84);
 useEffect(()=>{const measure=()=>{const r=rail.current,v=view.current;setMax(Math.max(0,r.scrollWidth-v.clientWidth-(window.innerWidth<768?16:24)));setStep(r.firstElementChild.getBoundingClientRect().width+(window.innerWidth<768?16:24));setOffset(0)};measure();const observer=new ResizeObserver(measure);observer.observe(view.current);return ()=>observer.disconnect()},[]);
 const clamp=n=>Math.max(0,Math.min(max,n));
 const jump=dir=>setOffset(n=>clamp(n+dir*(window.innerWidth>=1024?max:step)));
 const down=e=>{if(e.button!==0)return;gesture.current={x:e.clientX,offset};moved.current=false;};
 const move=e=>{const g=gesture.current;if(!g)return;const delta=g.x-e.clientX;if(Math.abs(delta)>5){moved.current=true;setDragging(true);e.currentTarget.setPointerCapture(e.pointerId);setOffset(clamp(g.offset+delta));}};
 const up=e=>{const g=gesture.current;if(!g)return;gesture.current=null;setDragging(false);if(moved.current){const delta=g.x-e.clientX;setOffset(clamp(window.innerWidth>=1024?(Math.abs(delta)>40?(delta>0?max:0):g.offset):Math.round(offset/step)*step));}};
 return <main><section className="solutions" aria-labelledby="solutions-title">
 <div className="intro"><h1 id="solutions-title">Every team has work that agents can&nbsp;handle</h1><p>Wrike provides the intelligence layer agents need to take on repeatable work, so your best people can focus on what only they can&nbsp;do.</p></div>
 <div className="carousel" ref={view} role="region" aria-label="Solutions for teams" onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();jump(1)}if(e.key==='ArrowLeft'){e.preventDefault();jump(-1)}}}>
 <div className="viewport" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{gesture.current=null;setDragging(false)}}>
 <div ref={rail} className={'rail'+(dragging?' dragging':'')} style={{transform:`translate3d(${-offset}px,0,0)`}}>
 {teams.map((team,i)=><a className="card" href={team.href} key={team.title} draggable="false" aria-label={team.title} onClick={e=>{if(moved.current)e.preventDefault()}} onFocus={()=>{if(i>=4)setOffset(max);if(i===0)setOffset(0)}}>
 <div className="card-content"><h2>{team.title}</h2><ul>{team.points.map(p=><li key={p}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 6 2.5 2.5L10 3"/></svg>{p}</li>)}</ul></div>
 <div className="card-footer"><span className="learn">Learn more <Arrow/></span><img src={team.image} alt="" draggable="false" width="288" height="173"/></div>
 </a>)}
 </div></div>
 <div className={'edge left '+(offset>1?'shown':'')} /><div className={'edge right '+(offset<max-1?'shown':'')}/>
 <button className="nav previous" aria-label="Previous template" disabled={offset<1} onClick={()=>jump(-1)}><Arrow/></button><button className="nav next" aria-label="Next template" disabled={offset>=max-1} onClick={()=>jump(1)}><Arrow/></button>
 <div className="pagination" aria-label="Choose solution">{teams.map((t,i)=><button key={t.title} aria-label={"Show "+t.title} aria-current={Math.min(5,Math.round(offset/step))===i?"true":undefined} onClick={()=>setOffset(clamp(i*step))}/>)}</div>
 </div>
 <a className="all-solutions" href="https://www.wrike.com/solutions/">See all solutions <Arrow/></a>
 </section></main>
}
