import {useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {card,date} from './Applicant';
import {recruiterApps,recruiterEvaluations,recruiterJobs,recruiterStages,recruiterSubmissions,type CandidateApplication} from './recruiterData';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

const jobTitle=(jobId:string)=>recruiterJobs.find(j=>j.id===jobId)?.title??'Unknown role';

export function RecruiterApplications(){
 const loading=useInitialLoad();
 const [q,setQ]=useState(''),[jobId,setJobId]=useState(''),[stage,setStage]=useState(''),[page,setPage]=useState(1);
 const shown=recruiterApps.filter(a=>{
  const text=[a.name,a.email,a.education,...a.skills].join(' ').toLowerCase();
  return text.includes(q.trim().toLowerCase())&&(!jobId||a.jobId===jobId)&&(stage===''||a.stage===Number(stage));
 });
 const perPage=4,totalPages=Math.max(1,Math.ceil(shown.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=shown.slice((curPage-1)*perPage,curPage*perPage);
 if(loading)return <LoadingState label="Loading applications..."/>;
 return <div className="mt-4 space-y-4">
  <div className="flex flex-col gap-3 sm:flex-row">
   <input className="input" aria-label="Search applications" placeholder="Search candidate, email or skill" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/>
   <select aria-label="Filter by job" className="input sm:w-52" value={jobId} onChange={e=>{setJobId(e.target.value);setPage(1);}}>
    <option value="">All jobs</option>
    {recruiterJobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}
   </select>
   <select aria-label="Filter by stage" className="input sm:w-44" value={stage} onChange={e=>{setStage(e.target.value);setPage(1);}}>
    <option value="">All stages</option>
    {recruiterStages.map((s,i)=><option key={s} value={String(i)}>{s}</option>)}
   </select>
  </div>
  {!shown.length&&<p className={card}>No applications match. Try clearing the search or filters.</p>}
  <div className="space-y-3">
   {paged.map(a=><article key={a.id} className={`${card} flex flex-wrap items-center justify-between gap-4`}>
    <div>
     <h2 className="font-extrabold">{a.name}</h2>
     <p className="text-sm">{jobTitle(a.jobId)} · Applied {date(a.applied)}</p>
     <p className="mt-2 flex flex-wrap gap-1.5">{a.skills.map(s=><span key={s} className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs">{s}</span>)}</p>
    </div>
    <div className="flex flex-wrap items-center gap-3">
     <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold">Match: {a.screeningScore}%</span>
     <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-semibold">{recruiterStages[a.stage]}</span>
     <Link className="link" to={`/recruiter/candidates/${a.id}`}>View candidate</Link>
    </div>
   </article>)}
  </div>
  <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
 </div>;
}

export function CandidateDetails(){
 const loading=useInitialLoad();
 const {id}=useParams();
 const app=recruiterApps.find(a=>a.id===id);
 const [stage,setStage]=useState(app?.stage??0);
 const [note,setNote]=useState(app?.recruiterNote??'');
 const [msg,setMsg]=useState('');

 if(loading)return <LoadingState label="Loading candidate profile..."/>;
 if(!app)return <p className={`${card} mt-4`}>Candidate application not found. <Link className="link" to="/recruiter/applications">Back to applications</Link></p>;

 const sub=recruiterSubmissions.find(s=>s.applicationId===app.id);
 const ev=recruiterEvaluations.find(e=>e.applicationId===app.id);

 const updateStage=(next:number)=>{
  app.stage=next;
  setStage(next);
  setMsg(`Stage updated to "${recruiterStages[next]}".`);
 };

 const saveNote=()=>{
  app.recruiterNote=note;
  setMsg('Recruiter note saved (demo).');
 };

 return <div className="mt-4 max-w-4xl space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <Link className="link text-sm" to="/recruiter/applications">← Back to applications</Link>
   <div className="flex flex-wrap gap-3 text-sm">
    <Link className="link" to="/recruiter/comparison">Compare candidates</Link>
    <Link className="link" to="/recruiter/selection">Record decision</Link>
   </div>
  </div>

  <section className={card}>
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex items-center gap-3.5">
     <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white shadow-sm">{app.name[0]}</span>
     <div>
      <h2 className="text-xl font-extrabold">{app.name}</h2>
      <p className="text-sm text-brand-900/70">{jobTitle(app.jobId)} · Applied {date(app.applied)}</p>
     </div>
    </div>
    <span className="rounded-full bg-brand-100 px-3.5 py-1 text-sm font-semibold">{recruiterStages[stage]}</span>
   </div>
   <dl className="mt-5 grid gap-4 border-t border-brand-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Email</dt><dd className="mt-0.5 font-medium">{app.email}</dd></div>
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Phone</dt><dd className="mt-0.5 font-medium">{app.phone}</dd></div>
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Education</dt><dd className="mt-0.5 font-medium">{app.education}</dd></div>
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Experience</dt><dd className="mt-0.5 font-medium">{app.experience}</dd></div>
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Resume</dt><dd className="mt-0.5 font-medium">{app.resumeName}</dd></div>
    <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">AI match (support)</dt><dd className="mt-0.5 font-medium">{app.screeningScore}% — <Link className="link" to="/recruiter/screening">Breakdown</Link></dd></div>
   </dl>
   <div className="mt-4">
    <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Skills</h3>
    <p className="mt-2 flex flex-wrap gap-2">{app.skills.map(s=><span key={s} className="rounded-full bg-brand-100 px-3 py-1 text-xs font-medium">{s}</span>)}</p>
   </div>
  </section>

  <div className="grid gap-5 lg:grid-cols-2">
   <section className={`${card} space-y-3`}>
    <div className="flex items-center justify-between gap-2">
     <h3 className="font-extrabold">AI screening summary</h3>
     <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold">Decision support only</span>
    </div>
    <p className="text-sm">{app.screeningSummary}</p>
    <div className="grid gap-3 pt-1 text-sm sm:grid-cols-2">
     <div><b className="text-xs uppercase tracking-wide text-brand-900/70">Strengths</b><ul className="mt-1 list-disc pl-4">{app.strengths.map(s=><li key={s}>{s}</li>)}</ul></div>
     <div><b className="text-xs uppercase tracking-wide text-brand-900/70">Gaps to verify</b><ul className="mt-1 list-disc pl-4">{app.gaps.map(g=><li key={g}>{g}</li>)}</ul></div>
    </div>
   </section>

   <section className={`${card} space-y-3`}>
    <h3 className="font-extrabold">Assessment &amp; evaluation</h3>
    {!sub?<p className="text-sm text-brand-900/70">No project submission uploaded yet.</p>:(
     <div className="space-y-2 text-sm">
      <p><b>File:</b> {sub.fileName}</p>
      <p><b>Submitted:</b> {sub.submittedAt}</p>
      <p><b>Status:</b> {sub.status}</p>
      {ev?<p className="pt-1">{ev.summary} <Link className="link" to="/recruiter/evaluations">View scorecard</Link></p>
       :<Link className="link inline-block pt-1" to="/recruiter/submissions">Evaluate submission</Link>}
     </div>
    )}
   </section>
  </div>

  <section className={`${card} space-y-3`}>
   <h3 className="font-extrabold">Pipeline stage</h3>
   <div className="flex flex-wrap gap-2">
    {recruiterStages.map((s,i)=><button key={s} type="button" onClick={()=>updateStage(i)}
     className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors ${i===stage?'bg-brand-600 text-white shadow-sm':'border border-brand-100 hover:border-brand-600'}`}>
     {s}
    </button>)}
   </div>
  </section>

  <section className={`${card} space-y-3`}>
   <label className="block font-extrabold">Recruiter notes
    <textarea rows={3} className="input mt-2 font-normal" placeholder="Add interview or resume notes..." value={note} onChange={e=>setNote(e.target.value)}/>
   </label>
   <div className="flex flex-wrap items-center gap-4">
    <button type="button" className="btn" onClick={saveNote}>Save note</button>
    <Link className="link text-sm" to="/recruiter/selection">Record selection decision</Link>
   </div>
   {msg&&<p role="status" className="text-sm font-semibold text-brand-600">{msg}</p>}
  </section>
 </div>;
}

export function RecruiterScreening(){
 const [jobId,setJobId]=useState('');
 const shown=recruiterApps.filter(a=>!jobId||a.jobId===jobId).sort((a,b)=>b.screeningScore-a.screeningScore);
 return <div className="mt-4 space-y-4">
  <div className="rounded-xl border border-brand-100 bg-brand-100/60 p-4 text-sm">
   <b>Decision support only:</b> AI screening scores highlight skill and experience alignment to assist your review. Final shortlisting and hiring decisions remain with the recruiter.
  </div>
  <div className="flex flex-wrap items-center justify-between gap-3">
   <select aria-label="Filter screening by job" className="input sm:w-64" value={jobId} onChange={e=>setJobId(e.target.value)}>
    <option value="">All jobs</option>
    {recruiterJobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}
   </select>
   <Link className="link" to="/recruiter/comparison">Compare candidates side-by-side</Link>
  </div>
  {!shown.length&&<p className={card}>No screening results available for this job yet.</p>}
  <div className="grid gap-4 lg:grid-cols-2">
   {shown.map(a=><article key={a.id} className={`${card} space-y-4`}>
    <div className="flex items-start justify-between gap-3">
     <div>
      <h2 className="text-lg font-extrabold">{a.name}</h2>
      <p className="text-sm">{jobTitle(a.jobId)} · {recruiterStages[a.stage]}</p>
     </div>
     <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-extrabold">{a.screeningScore}/100</span>
    </div>
    <p className="text-sm">{a.screeningSummary}</p>
    <div className="space-y-2">
     {a.screeningBreakdown.map(b=><div key={b.criterion} className="text-sm">
      <div className="flex justify-between font-semibold"><span>{b.criterion}</span><span>{b.score}%</span></div>
      <progress className="mt-1 block h-2 w-full" value={b.score} max={100}/>
      <p className="mt-0.5 text-xs opacity-80">{b.note}</p>
     </div>)}
    </div>
    <div className="grid gap-3 text-sm sm:grid-cols-2">
     <div><h3 className="font-extrabold">Strengths</h3><ul className="mt-1 list-disc pl-4">{a.strengths.map(s=><li key={s}>{s}</li>)}</ul></div>
     <div><h3 className="font-extrabold">Gaps to verify</h3><ul className="mt-1 list-disc pl-4">{a.gaps.map(g=><li key={g}>{g}</li>)}</ul></div>
    </div>
    <Link className="link inline-block text-sm" to={`/recruiter/candidates/${a.id}`}>Open candidate details</Link>
   </article>)}
  </div>
 </div>;
}

export function RecruiterComparison(){
 const jobsWithApps=recruiterJobs.filter(j=>recruiterApps.some(a=>a.jobId===j.id));
 const [jobId,setJobId]=useState(jobsWithApps[0]?.id??'');
 const pool=recruiterApps.filter(a=>a.jobId===jobId);
 const [selected,setSelected]=useState<string[]>(pool.slice(0,2).map(a=>a.id));

 const changeJob=(nextId:string)=>{
  setJobId(nextId);
  setSelected(recruiterApps.filter(a=>a.jobId===nextId).slice(0,2).map(a=>a.id));
 };

 const toggle=(id:string)=>{
  setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<3?[...prev,id]:prev);
 };

 const compared:CandidateApplication[]=pool.filter(a=>selected.includes(a.id));
 const evalScore=(appId:string)=>{
  const ev=recruiterEvaluations.find(e=>e.applicationId===appId);
  if(!ev)return 'Not evaluated';
  const avg=Math.round(ev.scores.reduce((sum,[,n])=>sum+n,0)/ev.scores.length);
  return `${avg}/100`;
 };

 return <div className="mt-4 space-y-4">
  <div className="flex flex-wrap items-center gap-3">
   <select aria-label="Select job to compare" className="input sm:w-64" value={jobId} onChange={e=>changeJob(e.target.value)}>
    {jobsWithApps.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}
   </select>
   <span className="text-sm">Select up to 3 candidates to compare ({selected.length}/3 selected).</span>
  </div>

  <div className="flex flex-wrap gap-2">
   {pool.map(a=>{
    const active=selected.includes(a.id);
    return <button key={a.id} type="button" onClick={()=>toggle(a.id)}
     className={`rounded-full px-4 py-1.5 text-sm font-semibold ${active?'bg-brand-600 text-white':'border border-brand-100 bg-white hover:border-brand-600'}`}>
     {a.name} ({a.screeningScore}%)
    </button>;
   })}
  </div>

  {compared.length<2?<p className={card}>Select at least 2 candidates above to view a side-by-side comparison.</p>:(
   <div className="overflow-x-auto rounded-2xl border border-brand-100 bg-white shadow-sm">
    <table className="w-full min-w-[600px] border-collapse text-left text-sm">
     <thead>
      <tr className="border-b border-brand-100 bg-brand-50">
       <th className="p-4 font-extrabold">Criteria</th>
       {compared.map(c=><th key={c.id} className="p-4 font-extrabold">
        <Link className="link" to={`/recruiter/candidates/${c.id}`}>{c.name}</Link>
       </th>)}
      </tr>
     </thead>
     <tbody className="divide-y divide-brand-100">
      <tr><td className="p-4 font-semibold">Current stage</td>{compared.map(c=><td key={c.id} className="p-4">{recruiterStages[c.stage]}</td>)}</tr>
      <tr><td className="p-4 font-semibold">AI screening (support)</td>{compared.map(c=><td key={c.id} className="p-4 font-semibold">{c.screeningScore}/100</td>)}</tr>
      <tr><td className="p-4 font-semibold">Project evaluation</td>{compared.map(c=><td key={c.id} className="p-4">{evalScore(c.id)}</td>)}</tr>
      <tr><td className="p-4 font-semibold">Experience</td>{compared.map(c=><td key={c.id} className="p-4">{c.experience}</td>)}</tr>
      <tr><td className="p-4 font-semibold">Education</td>{compared.map(c=><td key={c.id} className="p-4">{c.education}</td>)}</tr>
      <tr><td className="p-4 font-semibold">Skills</td>{compared.map(c=><td key={c.id} className="p-4">{c.skills.join(', ')}</td>)}</tr>
      <tr><td className="p-4 font-semibold">Strengths</td>{compared.map(c=><td key={c.id} className="p-4">{c.strengths.join('; ')}</td>)}</tr>
      <tr><td className="p-4 font-semibold">Gaps to verify</td>{compared.map(c=><td key={c.id} className="p-4">{c.gaps.join('; ')}</td>)}</tr>
     </tbody>
    </table>
   </div>
  )}
 </div>;
}
