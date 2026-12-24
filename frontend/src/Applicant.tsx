import {useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

// Sample data: replace with API calls during backend integration.
export const jobs=[
 {id:'1',title:'Frontend Developer',company:'Nimbus Labs',type:'Full-time',place:'Chennai',skills:['React','TypeScript','Tailwind CSS'],deadline:'2027-01-15',exp:'0–2 years',about:'Build the web interface of our analytics product.',duties:['Build reusable React components','Make screens work on mobile and desktop'],eligibility:'Degree in computer science or related field, or equivalent project work.'},
 {id:'2',title:'Backend Developer',company:'Kite Systems',type:'Full-time',place:'Bengaluru',skills:['Python','FastAPI','PostgreSQL'],deadline:'2027-01-20',exp:'1–3 years',about:'Design APIs for a logistics platform.',duties:['Write and test APIs','Model database tables'],eligibility:'Degree in engineering or equivalent experience.'},
 {id:'3',title:'UI/UX Design Intern',company:'Lotus Studio',type:'Internship',place:'Remote',skills:['Figma','Prototyping'],deadline:'2027-01-05',exp:'No experience needed',about:'Help design mobile and web screens.',duties:['Create wireframes','Join user research sessions'],eligibility:'Students and recent graduates with a portfolio.'}];
export const stages=['Applied','Under review','Shortlisted','Assessment','Decision'];
// In-memory sample applications; a page refresh resets them.
export const apps=[{id:'101',jobId:'1',applied:'2026-12-14',stage:2},{id:'102',jobId:'2',applied:'2026-12-18',stage:1}];
export const date=(d:string)=>new Date(d+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
export const card='rounded-2xl border border-brand-100/90 bg-white p-6 shadow-[0_1px_3px_rgba(30,17,69,0.04),0_8px_24px_-8px_rgba(30,17,69,0.06)] transition-shadow duration-200 hover:shadow-[0_4px_12px_rgba(30,17,69,0.06),0_12px_28px_-8px_rgba(109,59,235,0.1)]';
const Tags=({list}:{list:string[]})=><p className="mt-2 flex flex-wrap gap-2">{list.map(s=><span key={s} className="rounded-full bg-brand-100 px-3 py-1 text-xs font-medium">{s}</span>)}</p>;

export function Dashboard(){
 const loading=useInitialLoad();
 if(loading)return <LoadingState label="Loading dashboard..."/>;
 const count=(n:number)=>apps.filter(a=>a.stage===n).length;
 const stats=[['Total applications',apps.length],['Under review',count(1)],['Shortlisted',count(2)],['Pending assessments',1]];
 return <div className="mt-4 space-y-6">
  <section className="rounded-2xl bg-gradient-to-r from-brand-900 to-brand-600 p-6 text-white shadow-md">
   <h2 className="text-xl font-extrabold">Welcome back</h2><p className="mt-1 text-sm text-brand-100">Your profile is 70% complete. Complete your profile to stand out to recruiters.</p>
   <progress value={70} max={100} aria-label="Profile completion" className="mt-3 h-2 w-full max-w-sm accent-white"/></section>
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{stats.map(([l,n])=><Link key={l} to={l==='Pending assessments'?'/applicant/assessments':'/applicant/applications'} className={`${card} hover:border-brand-600`}><b className="block text-3xl">{n}</b><span className="text-sm">{l}</span></Link>)}</div>
  <div className="grid gap-4 lg:grid-cols-2">
   <section className={card}><h2 className="font-extrabold">Recent activity</h2><ul className="mt-3 space-y-2 text-sm">
    <li>Shortlisted for <b>Frontend Developer</b>, 21 Dec</li><li>Applied to <b>Backend Developer</b>, 18 Dec</li></ul></section>
   <section className={card}><h2 className="font-extrabold">Upcoming deadlines</h2><ul className="mt-3 space-y-2 text-sm">{[...jobs].sort((a,b)=>a.deadline.localeCompare(b.deadline)).map(j=>
    <li key={j.id} className="flex items-center justify-between gap-2"><Link className="link" to={`/applicant/jobs/${j.id}`}>{j.title}</Link><span>{date(j.deadline)}</span></li>)}</ul></section></div></div>;
}

export function Jobs(){
 const loading=useInitialLoad();
 const [q,setQ]=useState(''),[type,setType]=useState(''),[place,setPlace]=useState(''),[page,setPage]=useState(1);
 if(loading)return <LoadingState label="Loading jobs..."/>;
 const shown=jobs.filter(j=>[j.title,j.company,...j.skills].join(' ').toLowerCase().includes(q.trim().toLowerCase())&&(!type||j.type===type)&&(!place||j.place===place));
 const perPage=4,totalPages=Math.max(1,Math.ceil(shown.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=shown.slice((curPage-1)*perPage,curPage*perPage);
 const pick=(label:string,value:string,set:(v:string)=>void,key:'type'|'place')=>
  <select aria-label={label} className="input sm:w-44" value={value} onChange={e=>{set(e.target.value);setPage(1);}}><option value="">{label}</option>{[...new Set(jobs.map(j=>j[key]))].map(o=><option key={o}>{o}</option>)}</select>;
 return <div className="mt-4 space-y-4">
  <div className="flex flex-col gap-3 sm:flex-row"><input className="input" aria-label="Search jobs" placeholder="Search title, company or skill" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/>{pick('All job types',type,setType,'type')}{pick('All locations',place,setPlace,'place')}</div>
  {!shown.length&&<p className={card}>No jobs match. Try another search or clear the filters.</p>}
  <div className="grid gap-4 lg:grid-cols-2">{paged.map(j=>{
   const applied=apps.some(a=>a.jobId===j.id);
   return <article key={j.id} className={card}>
    <div className="flex items-start justify-between gap-2">
     <div><h2 className="text-lg font-extrabold">{j.title}</h2><p className="text-sm">{j.company}, {j.place} ({j.type})</p></div>
     {applied&&<span className="rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800">Applied</span>}
    </div>
    <Tags list={j.skills}/>
    <p className="my-3 text-sm">Apply by {date(j.deadline)}</p><Link className="btn" to={`/applicant/jobs/${j.id}`}>View details</Link></article>;
  })}</div>
  <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
 </div>;
}

export function JobDetails(){
 const {id}=useParams(), j=jobs.find(x=>x.id===id);
 if(!j)return <p className={`${card} mt-4`}>This job was not found. <Link className="link" to="/applicant/jobs">Browse jobs</Link></p>;
 const applied=apps.some(a=>a.jobId===j.id);
 return <article className={`${card} mt-4 max-w-3xl space-y-4`}>
  <Link className="link text-sm" to="/applicant/jobs">← Back to jobs</Link>
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 className="text-xl font-extrabold">{j.title}</h2><p className="text-sm">{j.company}, {j.place} ({j.type})</p></div>
   {applied&&<span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">Already applied</span>}
  </div>
  <p className="text-sm">{j.about}</p>
  <div><h3 className="font-extrabold">Responsibilities</h3><ul className="mt-1 list-disc pl-5 text-sm">{j.duties.map(d=><li key={d}>{d}</li>)}</ul></div>
  <div><h3 className="font-extrabold">Required skills</h3><Tags list={j.skills}/></div>
  <div><h3 className="font-extrabold">Eligibility</h3><p className="text-sm">{j.eligibility}</p></div>
  <p className="text-sm">Experience: {j.exp}<br/>Apply by {date(j.deadline)}</p>
  {applied?<Link className="link inline-block" to="/applicant/applications">View my application</Link>
   :<Link className="btn" to={`/applicant/apply/${j.id}`}>Apply now</Link>}
 </article>;
}
