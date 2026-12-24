import {useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {jobs,apps,stages,date,card} from './Applicant';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

const need=(m:string)=>z.string().trim().min(1,m);
const schema=z.object({
 name:need('Enter your full name.'),email:z.string().email('Enter a valid email address.'),
 phone:z.string().regex(/^\+?[\d ]{10,15}$/,'Enter a valid phone number.'),
 education:need('Enter your education.'),skills:need('Enter at least one skill.'),experience:need('Enter your experience, or "Fresher".')});
type Data=z.infer<typeof schema>;
const fields:[keyof Data,string][]=[['name','Full name'],['email','Email'],['phone','Phone'],['education','Education (degree, college, year)'],['skills','Skills'],['experience','Experience']];
const jobOf=(id?:string)=>jobs.find(j=>j.id===id);

export function Apply(){
 const {id}=useParams(), job=jobOf(id);
 const [file,setFile]=useState<File>(),[fileErr,setFileErr]=useState(''),[review,setReview]=useState<Data>(),[done,setDone]=useState(false);
 const {register,handleSubmit,formState:{errors}}=useForm<Data>({resolver:zodResolver(schema)});
 if(!job)return <p className={`${card} mt-4`}>This job was not found. <Link className="link" to="/applicant/jobs">Browse jobs</Link></p>;
 if(done||apps.some(a=>a.jobId===job.id))return <p role="status" className={`${card} mt-4`}>{done?'Application submitted (demo).':'You have already applied for this job.'} <Link className="link" to="/applicant/applications">View my applications</Link></p>;
 const choose=(f?:File)=>{const bad=!!f&&(!/\.(pdf|docx?)$/i.test(f.name)||f.size>5*1024*1024);setFileErr(bad?'Choose a PDF or Word file up to 5 MB.':'');setFile(bad?undefined:f);};
 const next=handleSubmit(d=>{if(!file){setFileErr(e=>e||'Attach your resume.');return;}setReview(d);});
 const submit=()=>{apps.push({id:String(101+apps.length),jobId:job.id,applied:new Date().toLocaleDateString('en-CA'),stage:0});setDone(true);};
 return <div className={`${card} mt-4 max-w-2xl`}>
  <h2 className="mb-4 text-xl font-extrabold">{review?'Review your application':`Apply for ${job.title}`}</h2>
  <form onSubmit={next} noValidate hidden={!!review} className="space-y-4">
   {fields.map(([n,l])=><label key={n} className="block text-sm font-semibold">{l}<input {...register(n)} className="input mt-1 font-normal"/>
    {errors[n]&&<span className="mt-1 block text-xs font-normal text-red-600">{errors[n]?.message}</span>}</label>)}
   <label className="block text-sm font-semibold">Resume<input type="file" accept=".pdf,.doc,.docx" className="mt-1 block w-full text-sm font-normal" onChange={e=>choose(e.target.files?.[0])}/></label>
   {file&&<p className="text-sm">Selected: {file.name} ({Math.ceil(file.size/1024)} KB)</p>}
   {fileErr&&<p role="alert" className="text-sm text-red-600">{fileErr}</p>}
   <button className="btn">Review application</button></form>
  {review&&<><dl className="space-y-3">{fields.map(([n,l])=><div key={n}><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">{l}</dt><dd className="text-sm">{review[n]}</dd></div>)}<div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-900/60">Resume</dt><dd className="text-sm">{file?.name}</dd></div></dl>
   <div className="mt-4 flex gap-4"><button className="btn" onClick={submit}>Submit application</button><button className="link text-sm" onClick={()=>setReview(undefined)}>Edit details</button></div></>}
 </div>;
}

export function Applications(){
 const loading=useInitialLoad();
 const [q,setQ]=useState(''),[stageFilter,setStageFilter]=useState(''),[page,setPage]=useState(1);
 if(loading)return <LoadingState label="Loading your applications..."/>;
 const shown=apps.filter(a=>{
  const j=jobOf(a.jobId);
  const text=`${j?.title??''} ${j?.company??''}`.toLowerCase();
  return text.includes(q.trim().toLowerCase())&&(stageFilter===''||a.stage===Number(stageFilter));
 });
 const perPage=4,totalPages=Math.max(1,Math.ceil(shown.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=shown.slice((curPage-1)*perPage,curPage*perPage);
 return <div className="mt-4 space-y-4">
  <div className="flex flex-col gap-3 sm:flex-row">
   <input className="input" aria-label="Search my applications" placeholder="Search job title or company" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/>
   <select aria-label="Filter by stage" className="input sm:w-48" value={stageFilter} onChange={e=>{setStageFilter(e.target.value);setPage(1);}}>
    <option value="">All stages</option>
    {stages.map((s,i)=><option key={s} value={String(i)}>{s}</option>)}
   </select>
  </div>
  {!shown.length&&<p className={card}>{apps.length?'No applications match your filter.':'You have not applied to any jobs yet.'} <Link className="link" to="/applicant/jobs">Browse jobs</Link></p>}
  <div className="space-y-3">{paged.map(a=>{const j=jobOf(a.jobId)!;return <article key={a.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
   <div><h2 className="font-extrabold">{j.title}</h2><p className="text-sm">{j.company} · Applied {date(a.applied)}</p></div>
   <div className="flex items-center gap-3">
    <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold">{stages[a.stage]}</span>
    <Link className="link text-sm" to={`/applicant/applications/${a.id}`}>View details</Link>
   </div>
  </article>;})}</div>
  <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
 </div>;
}

export function ApplicationDetails(){
 const {id}=useParams(), a=apps.find(x=>x.id===id);
 if(!a)return <p className={`${card} mt-4`}>This application was not found. <Link className="link" to="/applicant/applications">View my applications</Link></p>;
 const j=jobOf(a.jobId)!;
 return <div className={`${card} mt-4 max-w-2xl`}><Link className="link text-sm" to="/applicant/applications">← Back to applications</Link>
  <h2 className="mt-3 text-xl font-extrabold">{j.title}</h2><p className="text-sm">{j.company} · Applied {date(a.applied)}</p>
  <ol className="mt-4">{stages.map((s,i)=><li key={s} aria-current={i===a.stage?'step':undefined} className={`border-l-4 py-3 pl-4 text-sm ${i<=a.stage?'border-brand-600 font-semibold':'border-brand-100 opacity-60'}`}>{s}{i===a.stage&&' (current)'}</li>)}</ol></div>;
}
