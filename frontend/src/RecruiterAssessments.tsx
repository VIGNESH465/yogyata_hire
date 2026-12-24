import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {card,date} from './Applicant';
import {
 recruiterApps,recruiterAssessments,recruiterEvaluations,recruiterJobs,recruiterSubmissions,
 type CandidateSubmission,type ProjectEvaluation,type RecruiterAssessment,
} from './recruiterData';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

const jobTitle=(jobId:string)=>recruiterJobs.find(j=>j.id===jobId)?.title??'Unknown role';

const assessmentSchema=z.object({
 jobId:z.string().trim().min(1,'Select a job.'),
 title:z.string().trim().min(1,'Enter assessment title.'),
 due:z.string().trim().min(1,'Select a due date.'),
 about:z.string().trim().min(1,'Enter project brief.'),
 needsText:z.string().trim().min(1,'Enter at least one requirement.'),
});
type AssessmentForm=z.infer<typeof assessmentSchema>;

export function RecruiterAssessments(){
 const [list,setList]=useState<RecruiterAssessment[]>([...recruiterAssessments]);
 const [mode,setMode]=useState<'list'|'create'|'edit'>('list');
 const [editingId,setEditingId]=useState<string|null>(null);
 const [msg,setMsg]=useState('');
 const {register,handleSubmit,reset,formState:{errors}}=useForm<AssessmentForm>({resolver:zodResolver(assessmentSchema)});

 const startCreate=()=>{
  setEditingId(null);
  reset({jobId:recruiterJobs[0]?.id??'',title:'',due:'2027-01-10',about:'',needsText:''});
  setMode('create');
  setMsg('');
 };

 const startEdit=(a:RecruiterAssessment)=>{
  setEditingId(a.id);
  reset({jobId:a.jobId,title:a.title,due:a.due,about:a.about,needsText:a.needs.join('\n')});
  setMode('edit');
  setMsg('');
 };

 const onSave=handleSubmit(v=>{
  const parsed={
   jobId:v.jobId,title:v.title,due:v.due,about:v.about,
   needs:v.needsText.split('\n').map(s=>s.trim()).filter(Boolean),
  };
  if(mode==='edit'&&editingId){
   const idx=recruiterAssessments.findIndex(x=>x.id===editingId);
   if(idx>=0)recruiterAssessments[idx]={...recruiterAssessments[idx],...parsed};
   setMsg(`Updated "${parsed.title}".`);
  }else{
   recruiterAssessments.unshift({id:`a${Date.now()}`,...parsed});
   setMsg(`Created "${parsed.title}".`);
  }
  setList([...recruiterAssessments]);
  setMode('list');
 });

 if(mode!=='list'){
  return <div className={`${card} mt-4 max-w-2xl space-y-4`}>
   <div className="flex items-center justify-between gap-3">
    <h2 className="text-xl font-extrabold">{mode==='create'?'Create assessment':'Edit assessment'}</h2>
    <button type="button" className="link" onClick={()=>setMode('list')}>Back to assessments</button>
   </div>
   <form onSubmit={onSave} noValidate className="space-y-4">
    <label className="block text-sm font-semibold">Job role
     <select {...register('jobId')} className="input mt-1 font-normal">
      {recruiterJobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}
     </select>
     {errors.jobId&&<span className="text-xs font-normal text-red-600">{errors.jobId.message}</span>}
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
     <label className="block text-sm font-semibold">Assessment title<input {...register('title')} className="input mt-1 font-normal"/>{errors.title&&<span className="text-xs font-normal text-red-600">{errors.title.message}</span>}</label>
     <label className="block text-sm font-semibold">Due date<input type="date" {...register('due')} className="input mt-1 font-normal"/>{errors.due&&<span className="text-xs font-normal text-red-600">{errors.due.message}</span>}</label>
    </div>
    <label className="block text-sm font-semibold">Project brief<textarea rows={3} {...register('about')} className="input mt-1 font-normal"/>{errors.about&&<span className="text-xs font-normal text-red-600">{errors.about.message}</span>}</label>
    <label className="block text-sm font-semibold">Requirements (one per line)<textarea rows={4} {...register('needsText')} className="input mt-1 font-normal"/>{errors.needsText&&<span className="text-xs font-normal text-red-600">{errors.needsText.message}</span>}</label>
    <div className="flex gap-4">
     <button className="btn">Save assessment</button>
     <button type="button" className="link" onClick={()=>setMode('list')}>Cancel</button>
    </div>
   </form>
  </div>;
 }

 return <div className="mt-4 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <p className="text-sm">Define take-home project briefs and requirements for each open role.</p>
   <button className="btn" onClick={startCreate}>Create assessment</button>
  </div>
  {msg&&<p role="status" className="rounded-lg bg-brand-100 p-3 text-sm font-semibold">{msg}</p>}
  {!list.length&&<p className={card}>No assessments created yet. Click "Create assessment" to add one.</p>}
  <div className="grid gap-4 lg:grid-cols-2">
   {list.map(a=><article key={a.id} className={`${card} space-y-3`}>
    <div className="flex items-start justify-between gap-3">
     <div>
      <h2 className="text-lg font-extrabold">{a.title}</h2>
      <p className="text-sm">{jobTitle(a.jobId)} · Due {date(a.due)}</p>
     </div>
     <button className="link text-sm" onClick={()=>startEdit(a)}>Edit</button>
    </div>
    <p className="text-sm">{a.about}</p>
    <div>
     <h3 className="text-sm font-extrabold">Requirements</h3>
     <ul className="mt-1 list-disc pl-5 text-sm">{a.needs.map(n=><li key={n}>{n}</li>)}</ul>
    </div>
    <Link className="link inline-block text-sm" to="/recruiter/submissions">View submissions</Link>
   </article>)}
  </div>
 </div>;
}

export function RecruiterSubmissions(){
 const loading=useInitialLoad();
 const [subs,setSubs]=useState<CandidateSubmission[]>([...recruiterSubmissions]);
 const [statusFilter,setStatusFilter]=useState<'All'|CandidateSubmission['status']>('All');
 const [page,setPage]=useState(1);
 const [msg,setMsg]=useState('');

 const appOf=(id:string)=>recruiterApps.find(a=>a.id===id);
 const assessOf=(id:string)=>recruiterAssessments.find(a=>a.id===id);

 const evaluateSubmission=(sub:CandidateSubmission)=>{
  const app=appOf(sub.applicationId);
  const assess=assessOf(sub.assessmentId);
  if(!app||!assess)return;
  sub.status='Evaluated';
  if(!recruiterEvaluations.some(e=>e.submissionId===sub.id)){
   recruiterEvaluations.unshift({
    id:`e${Date.now()}`,
    submissionId:sub.id,
    applicationId:app.id,
    jobId:app.jobId,
    title:`${assess.title} — ${app.name}`,
    summary:'Functional submission meeting core requirements. Component organization is clear; add automated tests and edge-case handling.',
    scores:[['Requirements met',84],['Code quality',76],['Project structure',82],['Documentation',74]],
    findings:['Form validation covers happy path only','README setup steps are clear and reproducible'],
    technicalFeedback:'Add error boundary states and unit tests for primary user flows.',
    recruiterFeedback:'',
   });
  }
  setSubs([...recruiterSubmissions]);
  setMsg(`Evaluated ${app.name}'s submission (demo).`);
 };

 const shown=subs.filter(s=>statusFilter==='All'||s.status===statusFilter);
 const perPage=4,totalPages=Math.max(1,Math.ceil(shown.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=shown.slice((curPage-1)*perPage,curPage*perPage);
 if(loading)return <LoadingState label="Loading submissions..."/>;

 return <div className="mt-4 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <select aria-label="Filter submissions by status" className="input sm:w-56" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value as 'All'|CandidateSubmission['status']);setPage(1);}}>
    <option value="All">All statuses</option>
    <option value="Waiting for evaluation">Waiting for evaluation</option>
    <option value="Evaluated">Evaluated</option>
   </select>
   <Link className="link" to="/recruiter/evaluations">Go to project evaluations</Link>
  </div>
  {msg&&<p role="status" className="rounded-lg bg-brand-100 p-3 text-sm font-semibold">{msg}</p>}
  {!shown.length&&<p className={card}>No submissions match this status.</p>}
  <div className="space-y-3">
   {paged.map(s=>{
    const app=appOf(s.applicationId);
    const assess=assessOf(s.assessmentId);
    return <article key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-4`}>
     <div>
      <h2 className="font-extrabold">{app?.name??'Candidate'} — {assess?.title??'Assessment'}</h2>
      <p className="text-sm">{app?jobTitle(app.jobId):''} · File: {s.fileName} · Submitted {s.submittedAt}</p>
     </div>
     <div className="flex flex-wrap items-center gap-3">
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.status==='Evaluated'?'bg-green-100 text-green-800':'bg-brand-100 text-brand-900'}`}>{s.status}</span>
      {s.status==='Waiting for evaluation'
       ?<button className="btn py-2 text-sm" onClick={()=>evaluateSubmission(s)}>Run evaluation</button>
       :<Link className="link text-sm" to="/recruiter/evaluations">View evaluation</Link>}
     </div>
    </article>;
   })}
  </div>
  <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
 </div>;
}

export function RecruiterEvaluations(){
 const [evals,setEvals]=useState<ProjectEvaluation[]>([...recruiterEvaluations]);
 const [jobId,setJobId]=useState('');
 const [drafts,setDrafts]=useState<Record<string,string>>(()=>
  Object.fromEntries(recruiterEvaluations.map(e=>[e.id,e.recruiterFeedback]))
 );
 const [savedId,setSavedId]=useState('');
 const [errId,setErrId]=useState('');

 const saveFeedback=(id:string)=>{
  const ev=recruiterEvaluations.find(e=>e.id===id);
  if(!ev)return;
  const text=(drafts[id]??'').trim();
  if(!text){setErrId(id);setSavedId('');return;}
  ev.recruiterFeedback=text;
  setEvals([...recruiterEvaluations]);
  setErrId('');
  setSavedId(id);
 };

 const shown=evals.filter(e=>!jobId||e.jobId===jobId);

 return <div className="mt-4 space-y-4">
  <div className="rounded-xl border border-brand-100 bg-brand-100/60 p-4 text-sm">
   <b>Decision support only:</b> Project evaluation scorecards and code quality findings assist recruiter review and do not automate hiring decisions.
  </div>
  <select aria-label="Filter evaluations by job" className="input sm:w-64" value={jobId} onChange={e=>setJobId(e.target.value)}>
   <option value="">All jobs</option>
   {recruiterJobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}
  </select>
  {!shown.length&&<p className={card}>No evaluations available for this filter.</p>}
  <div className="space-y-4">
   {shown.map(ev=><article key={ev.id} className={`${card} max-w-3xl space-y-4`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="text-xl font-extrabold">{ev.title}</h2>
      <p className="text-sm">{jobTitle(ev.jobId)}</p>
     </div>
     <Link className="link text-sm" to={`/recruiter/candidates/${ev.applicationId}`}>Candidate profile</Link>
    </div>
    <p className="text-sm">{ev.summary}</p>
    <div>
     <h3 className="font-extrabold">Scorecard</h3>
     {ev.scores.map(([l,n])=><label key={l} className="mt-2 block text-sm">{l}: {n}/100
      <progress className="mt-1 block h-2 w-full" value={n} max={100}/>
     </label>)}
    </div>
    <div>
     <h3 className="font-extrabold">Code quality findings</h3>
     <ul className="mt-1 list-disc pl-5 text-sm">{ev.findings.map(f=><li key={f}>{f}</li>)}</ul>
     <h3 className="mt-3 font-extrabold">Technical feedback</h3>
     <p className="text-sm">{ev.technicalFeedback}</p>
    </div>
    <div className="space-y-2 border-t border-brand-100 pt-3">
     <label className="block text-sm font-extrabold">Recruiter feedback
      <textarea rows={2} className="input mt-1 font-normal" placeholder="Add your evaluation summary..."
       value={drafts[ev.id]??''} onChange={e=>setDrafts({...drafts,[ev.id]:e.target.value})}/>
     </label>
     <div className="flex items-center gap-4">
      <button type="button" className="btn py-2 text-sm" onClick={()=>saveFeedback(ev.id)}>Save feedback</button>
      {errId===ev.id&&<span role="alert" className="text-sm text-red-600">Enter feedback before saving.</span>}
      {savedId===ev.id&&<span role="status" className="text-sm font-semibold text-brand-600">Feedback saved (demo).</span>}
     </div>
    </div>
   </article>)}
  </div>
 </div>;
}
