import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {card,date} from './Applicant';
import {recruiterJobs,recruiterApps,recruiterOffers,recruiterSubmissions,type JobStatus,type RecruiterJob} from './recruiterData';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

const statusBadge:Record<JobStatus,string>={
 Published:'bg-green-100 text-green-800',
 Draft:'bg-brand-100 text-brand-900',
 Closed:'bg-gray-100 text-gray-700',
};

const jobSchema=z.object({
 title:z.string().trim().min(1,'Enter job title.'),
 department:z.string().trim().min(1,'Enter department.'),
 type:z.string().trim().min(1,'Select job type.'),
 place:z.string().trim().min(1,'Enter location.'),
 exp:z.string().trim().min(1,'Enter experience range.'),
 deadline:z.string().trim().min(1,'Select application deadline.'),
 skillsText:z.string().trim().min(1,'Enter at least one skill (comma-separated).'),
 about:z.string().trim().min(1,'Enter role summary.'),
 dutiesText:z.string().trim().min(1,'Enter at least one responsibility.'),
 eligibility:z.string().trim().min(1,'Enter eligibility criteria.'),
});
type JobForm=z.infer<typeof jobSchema>;

export function RecruiterDashboard(){
 const openJobs=recruiterJobs.filter(j=>j.status==='Published').length;
 const pendingReviews=recruiterApps.filter(a=>a.stage<=1).length;
 const pendingEvals=recruiterSubmissions.filter(s=>s.status==='Waiting for evaluation').length;
 const activeOffers=recruiterOffers.filter(o=>o.status==='Pending').length;
 const stats:[string,number,string][]=[
  ['Open jobs',openJobs,'/recruiter/jobs'],
  ['Total applications',recruiterApps.length,'/recruiter/applications'],
  ['Pending reviews',pendingReviews,'/recruiter/applications'],
  ['Pending evaluations',pendingEvals,'/recruiter/submissions'],
  ['Active offers',activeOffers,'/recruiter/offers'],
 ];
 const jobById=(id:string)=>recruiterJobs.find(j=>j.id===id);
 return <div className="mt-4 space-y-6">
  <section className="rounded-xl bg-gradient-to-r from-brand-900 to-brand-600 p-6 text-white">
   <h2 className="text-xl font-extrabold">Recruiter workspace</h2>
   <p className="mt-1">Manage open roles, review applicants, and track hiring decisions in one place.</p>
   <div className="mt-4 flex flex-wrap gap-3">
    <Link className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-100" to="/recruiter/jobs">Manage jobs</Link>
    <Link className="rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10" to="/recruiter/applications">Review applications</Link>
   </div>
  </section>
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
   {stats.map(([l,n,to])=><Link key={l} to={to} className={`${card} hover:border-brand-600`}><b className="block text-3xl">{n}</b>{l}</Link>)}
  </div>
  <div className="grid gap-4 lg:grid-cols-2">
   <section className={card}>
    <h2 className="font-extrabold">Recent applications</h2>
    <ul className="mt-3 space-y-2">
     {recruiterApps.slice(0,4).map(a=><li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span><b>{a.name}</b> — {jobById(a.jobId)?.title}</span>
      <Link className="link" to={`/recruiter/candidates/${a.id}`}>View</Link>
     </li>)}
    </ul>
   </section>
   <section className={card}>
    <h2 className="font-extrabold">Active job deadlines</h2>
    <ul className="mt-3 space-y-2">
     {recruiterJobs.filter(j=>j.status==='Published').sort((a,b)=>a.deadline.localeCompare(b.deadline)).map(j=>
      <li key={j.id} className="flex items-center justify-between gap-2 text-sm">
       <Link className="link" to="/recruiter/jobs">{j.title}</Link>
       <span>{date(j.deadline)}</span>
      </li>)}
    </ul>
   </section>
  </div>
 </div>;
}

export function RecruiterJobs(){
 const loading=useInitialLoad();
 const [jobs,setJobs]=useState<RecruiterJob[]>([...recruiterJobs]);
 const [q,setQ]=useState(''),[statusFilter,setStatusFilter]=useState<'All'|JobStatus>('All'),[page,setPage]=useState(1);
 const [mode,setMode]=useState<'list'|'create'|'edit'>('list');
 const [editingId,setEditingId]=useState<string|null>(null);
 const [msg,setMsg]=useState('');

 const {register,handleSubmit,reset,formState:{errors}}=useForm<JobForm>({resolver:zodResolver(jobSchema)});

 const startCreate=()=>{
  setEditingId(null);
  reset({title:'',department:'',type:'Full-time',place:'',exp:'',deadline:'2027-01-31',skillsText:'',about:'',dutiesText:'',eligibility:''});
  setMode('create');
  setMsg('');
 };

 const startEdit=(j:RecruiterJob)=>{
  setEditingId(j.id);
  reset({
   title:j.title,department:j.department,type:j.type,place:j.place,exp:j.exp,deadline:j.deadline,
   skillsText:j.skills.join(', '),about:j.about,dutiesText:j.duties.join('\n'),eligibility:j.eligibility,
  });
  setMode('edit');
  setMsg('');
 };

 const saveJob=(targetStatus:JobStatus)=>handleSubmit(v=>{
  const parsed:Omit<RecruiterJob,'id'|'createdAt'>={
   title:v.title,department:v.department,type:v.type,place:v.place,exp:v.exp,deadline:v.deadline,
   skills:v.skillsText.split(',').map(s=>s.trim()).filter(Boolean),
   about:v.about,
   duties:v.dutiesText.split('\n').map(s=>s.trim()).filter(Boolean),
   eligibility:v.eligibility,
   status:targetStatus,
  };
  if(mode==='edit'&&editingId){
   const idx=recruiterJobs.findIndex(j=>j.id===editingId);
   if(idx>=0)recruiterJobs[idx]={...recruiterJobs[idx],...parsed};
   setMsg(`Updated "${parsed.title}" (${targetStatus.toLowerCase()}).`);
  }else{
   const created:RecruiterJob={id:String(Date.now()),createdAt:new Date().toLocaleDateString('en-CA'),...parsed};
   recruiterJobs.unshift(created);
   setMsg(`Created "${parsed.title}" as ${targetStatus.toLowerCase()}.`);
  }
  setJobs([...recruiterJobs]);
  setMode('list');
 });

 const setStatus=(id:string,next:JobStatus)=>{
  const j=recruiterJobs.find(x=>x.id===id);
  if(!j)return;
  j.status=next;
  setJobs([...recruiterJobs]);
  setMsg(`"${j.title}" marked as ${next.toLowerCase()}.`);
 };

 const shown=jobs.filter(j=>
  (statusFilter==='All'||j.status===statusFilter)&&
  [j.title,j.department,j.place,...j.skills].join(' ').toLowerCase().includes(q.trim().toLowerCase())
 );
 const perPage=4,totalPages=Math.max(1,Math.ceil(shown.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=shown.slice((curPage-1)*perPage,curPage*perPage);

 const appCount=(jobId:string)=>recruiterApps.filter(a=>a.jobId===jobId).length;
 if(loading&&mode==='list')return <LoadingState label="Loading jobs..."/>;

 if(mode!=='list'){
  return <div className={`${card} mt-4 max-w-3xl space-y-4`}>
   <div className="flex items-center justify-between gap-3">
    <h2 className="text-xl font-extrabold">{mode==='create'?'Create job posting':'Edit job posting'}</h2>
    <button type="button" className="link" onClick={()=>setMode('list')}>Back to jobs</button>
   </div>
   <form noValidate className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
     <label className="block text-sm font-semibold">Job title<input {...register('title')} className="input mt-1 font-normal"/>{errors.title&&<span className="text-xs font-normal text-red-600">{errors.title.message}</span>}</label>
     <label className="block text-sm font-semibold">Department<input {...register('department')} className="input mt-1 font-normal"/>{errors.department&&<span className="text-xs font-normal text-red-600">{errors.department.message}</span>}</label>
     <label className="block text-sm font-semibold">Job type<select {...register('type')} className="input mt-1 font-normal"><option>Full-time</option><option>Internship</option><option>Contract</option><option>Part-time</option></select></label>
     <label className="block text-sm font-semibold">Location<input {...register('place')} className="input mt-1 font-normal"/>{errors.place&&<span className="text-xs font-normal text-red-600">{errors.place.message}</span>}</label>
     <label className="block text-sm font-semibold">Experience<input {...register('exp')} placeholder="e.g. 0–2 years" className="input mt-1 font-normal"/>{errors.exp&&<span className="text-xs font-normal text-red-600">{errors.exp.message}</span>}</label>
     <label className="block text-sm font-semibold">Deadline<input type="date" {...register('deadline')} className="input mt-1 font-normal"/>{errors.deadline&&<span className="text-xs font-normal text-red-600">{errors.deadline.message}</span>}</label>
    </div>
    <label className="block text-sm font-semibold">Required skills (comma-separated)<input {...register('skillsText')} placeholder="React, TypeScript, Tailwind CSS" className="input mt-1 font-normal"/>{errors.skillsText&&<span className="text-xs font-normal text-red-600">{errors.skillsText.message}</span>}</label>
    <label className="block text-sm font-semibold">Role summary<textarea rows={3} {...register('about')} className="input mt-1 font-normal"/>{errors.about&&<span className="text-xs font-normal text-red-600">{errors.about.message}</span>}</label>
    <label className="block text-sm font-semibold">Responsibilities (one per line)<textarea rows={3} {...register('dutiesText')} className="input mt-1 font-normal"/>{errors.dutiesText&&<span className="text-xs font-normal text-red-600">{errors.dutiesText.message}</span>}</label>
    <label className="block text-sm font-semibold">Eligibility<input {...register('eligibility')} className="input mt-1 font-normal"/>{errors.eligibility&&<span className="text-xs font-normal text-red-600">{errors.eligibility.message}</span>}</label>
    <div className="flex flex-wrap gap-3 pt-2">
     <button type="button" className="btn" onClick={saveJob('Published')}>Publish job</button>
     <button type="button" className="rounded-lg border border-brand-600 px-4 py-2.5 font-semibold text-brand-600 hover:bg-brand-50" onClick={saveJob('Draft')}>Save as draft</button>
     <button type="button" className="link px-2" onClick={()=>setMode('list')}>Cancel</button>
    </div>
   </form>
  </div>;
 }

 return <div className="mt-4 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div className="flex flex-1 flex-col gap-3 sm:flex-row">
    <input className="input sm:max-w-xs" aria-label="Search recruiter jobs" placeholder="Search title, department or skill" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/>
    <select aria-label="Filter by status" className="input sm:w-44" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value as 'All'|JobStatus);setPage(1);}}>
     <option value="All">All statuses</option>
     <option value="Published">Published</option>
     <option value="Draft">Draft</option>
     <option value="Closed">Closed</option>
    </select>
   </div>
   <button className="btn" onClick={startCreate}>Create job</button>
  </div>
  {msg&&<p role="status" className="rounded-lg bg-brand-100 p-3 text-sm font-semibold">{msg}</p>}
  {!shown.length&&<p className={card}>No jobs match the current filter.</p>}
  <div className="grid gap-4 lg:grid-cols-2">
   {paged.map(j=><article key={j.id} className={card}>
    <div className="flex items-start justify-between gap-3">
     <div>
      <h2 className="text-lg font-extrabold">{j.title}</h2>
      <p className="text-sm">{j.department} · {j.place} ({j.type})</p>
     </div>
     <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge[j.status]}`}>{j.status}</span>
    </div>
    <p className="mt-2 flex flex-wrap gap-2">{j.skills.map(s=><span key={s} className="rounded-full bg-brand-100 px-3 py-1 text-xs">{s}</span>)}</p>
    <p className="mt-3 text-sm">Deadline: {date(j.deadline)} · {appCount(j.id)} applicant(s)</p>
    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
     <button className="link" onClick={()=>startEdit(j)}>Edit</button>
     {j.status!=='Published'&&<button className="link" onClick={()=>setStatus(j.id,'Published')}>Publish</button>}
     {j.status!=='Draft'&&<button className="link" onClick={()=>setStatus(j.id,'Draft')}>Move to draft</button>}
     {j.status!=='Closed'&&<button className="link text-red-700" onClick={()=>setStatus(j.id,'Closed')}>Close</button>}
    </div>
   </article>)}
  </div>
  <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
 </div>;
}
