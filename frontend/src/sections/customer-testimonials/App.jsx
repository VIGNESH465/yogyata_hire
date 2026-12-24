import React, {useState,useRef,useEffect} from 'react';
const testimonials=[
 {name:'Lior Ofer',job:'VP of Infrastructure Specialist Team',company:'NVIDIA',quote:'“Wrike became our tool of excellency for the team”',poster:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nvidia.png',logo:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nvidia.svg',preview:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nvidia-preview.webm',movie:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nvidia.mp4'},
 {name:'Sherrie Besecker',job:'Creative Technology Manager',company:'Syneos Health',quote:'“The most powerful work management platform I’ve seen out there”',poster:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/syneos.png',logo:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/syneos.svg',preview:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/syneos-preview.webm',movie:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/syneos.mp4'},
 {name:'Francis Lalonde',job:'VP of Transportation',company:'Walmart Canada',quote:'“Now we have a single source of the truth, and it’s made us a lot stronger”',poster:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/walmart.png',logo:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/walmart.svg',preview:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/walmart-preview.webm',movie:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/walmart.mp4'},
 {name:'Jeff Hartlieb',job:'Project Director',company:'Nickelodeon',quote:'“With Wrike’s tools, our end product becomes better”',poster:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nickelodeon.png',logo:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nickelodeon.svg',preview:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nickelodeon-preview.webm',movie:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/nickelodeon.mp4'},
 {name:'Kyle Bartlett',job:'Director of Marketing and Advertising',company:'Texas Rangers',quote:'“Without Wrike, I can’t imagine us having to track all the projects that we do”',poster:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/texas.png',logo:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/texas.svg',preview:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/texas-preview.webm',movie:'https://assets.21st.dev/42nd/studio/a4e6d32e8161dd1e4c28571ed86e760459c1c54d8c6a0015251c68ebf4285d1e/assets/texas.mp4'}
];
function Player({item}){
 const video=useRef(null), box=useRef(null),timer=useRef();
 const [paused,setPaused]=useState(false),[muted,setMuted]=useState(false),[time,setTime]=useState(0),[duration,setDuration]=useState(0),[menu,setMenu]=useState(false),[show,setShow]=useState(true),[rate,setRate]=useState(1);
 const reveal=()=>{setShow(true);clearTimeout(timer.current);timer.current=setTimeout(()=>setShow(false),2000)};
 useEffect(()=>{video.current.play().catch(()=>setPaused(true));reveal();return()=>clearTimeout(timer.current)},[]);
 const toggle=()=>{if(video.current.paused)video.current.play();else video.current.pause();reveal()};
 const format=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
 return <div className="player" ref={box} onPointerMove={reveal} onPointerLeave={()=>{if(!paused&&!menu)setShow(false)}}>
 <video ref={video} src={item.movie} playsInline autoPlay onClick={toggle} onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)} onTimeUpdate={e=>setTime(e.target.currentTime)} onLoadedMetadata={e=>setDuration(e.target.duration)} aria-label={`${item.company} customer testimonial`}/>
 {paused&&<button className="big-play" onClick={toggle} aria-label="Play video"><i className="triangle"/></button>}
 <div className={`player-controls ${show||paused||menu?'visible':''}`}>
 <input className="seek" aria-label="Seek video" type="range" min="0" max={duration||1} step="0.1" value={time} onChange={e=>{video.current.currentTime=+e.target.value;setTime(+e.target.value);reveal()}}/>
 <div className="control-row"><button onClick={toggle} aria-label={paused?'Play Video':'Pause Video'}>{paused?'▶':'Ⅱ'}</button><span>{format(time)}</span><button aria-label={muted?'Unmute':'Mute'} onClick={()=>{video.current.muted=!muted;setMuted(!muted)}}>{muted?'♬':'◖))'}</button><button aria-label="Show settings menu" onClick={()=>setMenu(!menu)}>⚙</button><button aria-label="Fullscreen" onClick={()=>{if(document.fullscreenElement)document.exitFullscreen();else box.current.requestFullscreen?.()}}>⛶</button></div>
 </div>
 {menu&&<div className="settings"><label>Playback speed<select aria-label="Playback speed" value={rate} onChange={e=>{setRate(+e.target.value);video.current.playbackRate=+e.target.value}}>{[0.5,0.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n===1?'Normal':n+'×'}</option>)}</select></label><button onClick={()=>setMenu(false)}>Done</button></div>}
 </div>
}
function Card({item,active,onPlay,dragged}){
 const preview=useRef(null);const [hover,setHover]=useState(false);
 const enter=()=>{if(active)return;setHover(true);preview.current?.play().catch(()=>{})};
 const leave=()=>{setHover(false);if(preview.current){preview.current.pause();preview.current.currentTime=0}};
 useEffect(()=>{if(active)leave()},[active]);
 return <article className={'card '+(hover&&!active?'hovered':'')} onMouseEnter={enter} onMouseLeave={leave}>
 {active?<Player item={item}/>:<div className="card-surface" role="button" tabIndex="0" aria-label={`Play video: ${item.company}`} onClick={()=>{if(!dragged.current)onPlay()}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPlay()}}}>
 <img className="poster" src={item.poster} alt={`${item.company} customer testimonial`}/>
 <video className="preview-video" ref={preview} src={item.preview} muted playsInline loop preload="none"/>
 <div className="blur"/>
 <div className="quote"><h3>{item.quote}</h3><div className="author"><div className="author-info"><span>{item.name}</span><span className="job">{item.job}</span></div><img src={item.logo} alt={item.company} width="91" height="50"/></div></div>
 <span className="play-button"><i className="triangle"/><span>Play video</span></span>
 </div>}
 </article>
}
export default function App(){
 const [active,setActive]=useState(-1),[scroll,setScroll]=useState({ratio:0.886154,progress:0});const track=useRef(null),bar=useRef(null),barDrag=useRef(0),drag=useRef(null),dragged=useRef(false);
 const update=()=>{const el=track.current;setScroll({ratio:el.clientWidth/el.scrollWidth,progress:el.scrollLeft/(el.scrollWidth-el.clientWidth||1)})};
 useEffect(()=>{update();window.addEventListener('resize',update);const reset=e=>{if(e.key==='Escape')setActive(-1)};window.addEventListener('keydown',reset);return()=>{window.removeEventListener('resize',update);window.removeEventListener('keydown',reset)}},[]);
 const start=e=>{if(e.button!==0||e.target.closest('.player'))return;drag.current={x:e.clientX,left:track.current.scrollLeft,id:e.pointerId};dragged.current=false};
 const move=e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x;if(Math.abs(dx)>5){dragged.current=true;track.current.setPointerCapture(e.pointerId);track.current.scrollLeft=drag.current.left-dx}};
 const end=()=>{drag.current=null;setTimeout(()=>dragged.current=false,0)};
 const barMove=e=>{const r=bar.current.getBoundingClientRect();track.current.scrollLeft=(e.clientX-r.left-barDrag.current)/(r.width*(1-scroll.ratio))*(track.current.scrollWidth-track.current.clientWidth)};
 return <main className="testimonials"><section className="section-content" aria-labelledby="title"><h2 id="title">Your work, delivered.<br/>20,000+ times over.</h2><div className="carousel"><div className="card-track" ref={track} onScroll={update} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
 {testimonials.map((t,i)=><Card key={t.name} item={t} active={active===i} onPlay={()=>setActive(i)} dragged={dragged}/>)}</div>
 <div className="scrollbar" ref={bar} role="slider" tabIndex="0" aria-label="Testimonials scroll position" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(scroll.progress*100)} onPointerDown={e=>{barDrag.current=e.target.classList.contains("scrollbar-thumb")?e.clientX-e.target.getBoundingClientRect().left:bar.current.clientWidth*scroll.ratio/2;e.currentTarget.setPointerCapture(e.pointerId);barMove(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))barMove(e)}} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();track.current.scrollBy({left:e.key==='ArrowRight'?150:-150,behavior:'smooth'})}if(e.key==='Home')track.current.scrollTo({left:0,behavior:'smooth'});if(e.key==='End')track.current.scrollTo({left:track.current.scrollWidth,behavior:'smooth'})}}><div className="scrollbar-thumb" style={{width:scroll.ratio*100+'%',left:scroll.progress*(1-scroll.ratio)*100+'%'}}/></div></div></section></main>
}
