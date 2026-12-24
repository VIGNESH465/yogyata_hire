import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {card,date} from './Applicant';
import {
 decisionHistory,onboardingRecords,recruiterApps,recruiterJobs,recruiterOffers,recruiterProfile,updateRecruiterProfile,
 type DecisionOutcome,type DecisionRecord,type DocStatus,type OfferStatus,type OnboardingRecord,type RecruiterOffer,
} from './recruiterData';
import {LoadingState,Pagination,useInitialLoad} from './RecruiterUI';

const jobTitle=(jobId:string)=>recruiterJobs.find(j=>j.id===jobId)?.title??'Unknown role';

const outcomeBadge:Record<DecisionOutcome,string>={
 Selected:'bg-green-100 text-green-800',
 Shortlisted:'bg-brand-100 text-brand-900',
 Hold:'bg-yellow-100 text-yellow-800',
 Rejected:'bg-red-100 text-red-800',
};

const offerBadge:Record<OfferStatus,string>={
 Pending:'bg-brand-100 text-brand-900',
 Accepted:'bg-green-100 text-green-800',
 Declined:'bg-red-100 text-red-800',
 Withdrawn:'bg-gray-100 text-gray-700',
};

const docBadge:Record<DocStatus,string>={
 Verified:'bg-green-100 text-green-800',
 Uploaded:'bg-brand-100 text-brand-900',
 Pending:'bg-gray-100 text-gray-700',
 'Needs re-upload':'bg-red-100 text-red-800',
};

export function RecruiterSelection(){
 const loading=useInitialLoad();
 const [history,setHistory]=useState<DecisionRecord[]>([...decisionHistory]);
 const [page,setPage]=useState(1);
 const [appId,setAppId]=useState(recruiterApps[0]?.id??'');
 const [outcome,setOutcome]=useState<DecisionOutcome>('Shortlisted');
 const [reason,setReason]=useState('');
 const [err,setErr]=useState('');
 const [msg,setMsg]=useState('');

 const recordDecision=(e:React.FormEvent)=>{
  e.preventDefault();
  if(!reason.trim()){setErr('Enter a reason for this decision.');return;}
  const app=recruiterApps.find(a=>a.id===appId);
  if(!app)return;
  const stageMap:Record<DecisionOutcome,number>={Shortlisted:2,Hold:1,Selected:4,Rejected:4};
  app.stage=stageMap[outcome];
  const entry:DecisionRecord={
   id:`d${Date.now()}`,
   applicationId:app.id,
   candidateName:app.name,
   jobTitle:jobTitle(app.jobId),
   outcome,
   reason:reason.trim(),
   decidedBy:recruiterProfile.Name,
   decidedAt:new Date().toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}),
  };
  decisionHistory.unshift(entry);
  setHistory([...decisionHistory]);
  setPage(1);
  setReason('');
  setErr('');
  setMsg(`Recorded "${outcome}" for ${app.name}.`);
 };
 const perPage=4,totalPages=Math.max(1,Math.ceil(history.length/perPage)),curPage=Math.min(page,totalPages);
 const paged=history.slice((curPage-1)*perPage,curPage*perPage);
 if(loading)return <LoadingState label="Loading selection history..."/>;

 return <div className="mt-4 grid gap-6 lg:grid-cols-2">
  <section className={card}>
   <h2 className="text-xl font-extrabold">Record selection decision</h2>
   <form onSubmit={recordDecision} className="mt-4 space-y-4">
    <label className="block text-sm font-semibold">Candidate
     <select className="input mt-1 font-normal" value={appId} onChange={e=>setAppId(e.target.value)}>
      {recruiterApps.map(a=><option key={a.id} value={a.id}>{a.name} — {jobTitle(a.jobId)}</option>)}
     </select>
    </label>
    <label className="block text-sm font-semibold">Decision
     <select className="input mt-1 font-normal" value={outcome} onChange={e=>setOutcome(e.target.value as DecisionOutcome)}>
      <option value="Shortlisted">Shortlisted</option>
      <option value="Hold">Hold</option>
      <option value="Selected">Selected</option>
      <option value="Rejected">Rejected</option>
     </select>
    </label>
    <label className="block text-sm font-semibold">Decision rationale
     <textarea rows={3} className="input mt-1 font-normal" placeholder="Summarize interview, screening, or project feedback..." value={reason} onChange={e=>{setReason(e.target.value);setErr('');}}/>
    </label>
    {err&&<p role="alert" className="text-sm text-red-600">{err}</p>}
    {msg&&<p role="status" className="text-sm font-semibold text-brand-600">{msg}</p>}
    <button className="btn">Save decision</button>
   </form>
  </section>

  <section className={card}>
   <h2 className="text-xl font-extrabold">Decision history</h2>
   {!history.length?<p className="mt-3 text-sm opacity-80">No selection decisions recorded yet.</p>:(
   <ul className="mt-4 space-y-3">
    {paged.map(h=><li key={h.id} className="rounded-xl border border-brand-100 p-4">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <Link className="link font-extrabold" to={`/recruiter/candidates/${h.applicationId}`}>{h.candidateName}</Link>
      <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${outcomeBadge[h.outcome]}`}>{h.outcome}</span>
     </div>
     <p className="text-xs opacity-80">{h.jobTitle} · {h.decidedBy} · {h.decidedAt}</p>
     <p className="mt-2 text-sm">{h.reason}</p>
    </li>)}
   </ul>)}
   <Pagination page={curPage} totalPages={totalPages} onChange={setPage}/>
  </section>
 </div>;
}

const offerSchema=z.object({
 applicationId:z.string().trim().min(1,'Select a candidate.'),
 compensation:z.string().trim().min(1,'Enter compensation package.'),
 expiresAt:z.string().trim().min(1,'Select an expiry date.'),
 notes:z.string().trim(),
});
type OfferForm=z.infer<typeof offerSchema>;

export function RecruiterOffers(){
 const loading=useInitialLoad();
 const [offers,setOffers]=useState<RecruiterOffer[]>([...recruiterOffers]);
 const [creating,setCreating]=useState(false);
 const [msg,setMsg]=useState('');
 const {register,handleSubmit,reset,formState:{errors}}=useForm<OfferForm>({
  resolver:zodResolver(offerSchema),
  defaultValues:{applicationId:recruiterApps[0]?.id??'',compensation:'₹6,00,000 per year',expiresAt:'2027-01-15',notes:''},
 });

 const sendOffer=handleSubmit(v=>{
  const app=recruiterApps.find(a=>a.id===v.applicationId);
  if(!app)return;
  const created:RecruiterOffer={
   id:`o${Date.now()}`,
   applicationId:app.id,
   candidateName:app.name,
   jobTitle:jobTitle(app.jobId),
   compensation:v.compensation,
   expiresAt:v.expiresAt,
   sentAt:new Date().toLocaleDateString('en-CA'),
   status:'Pending',
   notes:v.notes,
  };
  recruiterOffers.unshift(created);
  setOffers([...recruiterOffers]);
  setCreating(false);
  reset();
  setMsg(`Offer sent to ${app.name} (demo).`);
 });

 const withdraw=(id:string)=>{
  const o=recruiterOffers.find(x=>x.id===id);
  if(!o)return;
  o.status='Withdrawn';
  setOffers([...recruiterOffers]);
  setMsg(`Offer for ${o.candidateName} withdrawn.`);
 };
 if(loading)return <LoadingState label="Loading offers..."/>;

 return <div className="mt-4 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <p className="text-sm">Create, track, and manage candidate job offers.</p>
   <button className="btn" onClick={()=>{setCreating(!creating);setMsg('');}}>{creating?'Close form':'Create offer'}</button>
  </div>
  {msg&&<p role="status" className="rounded-lg bg-brand-100 p-3 text-sm font-semibold">{msg}</p>}

  {creating&&<form onSubmit={sendOffer} noValidate className={`${card} max-w-2xl space-y-4`}>
   <h2 className="text-xl font-extrabold">Send new offer</h2>
   <label className="block text-sm font-semibold">Candidate
    <select {...register('applicationId')} className="input mt-1 font-normal">
     {recruiterApps.map(a=><option key={a.id} value={a.id}>{a.name} — {jobTitle(a.jobId)}</option>)}
    </select>
   </label>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="block text-sm font-semibold">Compensation<input {...register('compensation')} className="input mt-1 font-normal"/>{errors.compensation&&<span className="text-xs font-normal text-red-600">{errors.compensation.message}</span>}</label>
    <label className="block text-sm font-semibold">Offer expires<input type="date" {...register('expiresAt')} className="input mt-1 font-normal"/>{errors.expiresAt&&<span className="text-xs font-normal text-red-600">{errors.expiresAt.message}</span>}</label>
   </div>
   <label className="block text-sm font-semibold">Notes<textarea rows={2} {...register('notes')} className="input mt-1 font-normal"/></label>
   <div className="flex gap-4">
    <button className="btn">Send offer</button>
    <button type="button" className="link" onClick={()=>setCreating(false)}>Cancel</button>
   </div>
  </form>}

  {!offers.length&&<p className={card}>No offers sent yet. Click "Create offer" to send one.</p>}
  <div className="grid gap-4 lg:grid-cols-2">
   {offers.map(o=><article key={o.id} className={`${card} space-y-3`}>
    <div className="flex items-start justify-between gap-3">
     <div>
      <h2 className="text-lg font-extrabold">{o.candidateName}</h2>
      <p className="text-sm">{o.jobTitle}</p>
     </div>
     <span className={`rounded-full px-3 py-1 text-xs font-semibold ${offerBadge[o.status]}`}>{o.status}</span>
    </div>
    <p className="text-sm">Compensation: <b>{o.compensation}</b><br/>Sent: {date(o.sentAt)} · Expires: {date(o.expiresAt)}</p>
    {o.notes&&<p className="text-sm opacity-80">{o.notes}</p>}
    <div className="flex flex-wrap gap-4 text-sm">
     <Link className="link" to={`/recruiter/candidates/${o.applicationId}`}>Candidate details</Link>
     {o.status==='Pending'&&<button className="link text-red-700" onClick={()=>withdraw(o.id)}>Withdraw offer</button>}
    </div>
   </article>)}
  </div>
 </div>;
}

export function RecruiterOnboarding(){
 const loading=useInitialLoad();
 const [records,setRecords]=useState<OnboardingRecord[]>([...onboardingRecords]);
 const [msg,setMsg]=useState('');

 const updateDoc=(recordId:string,docName:string,status:DocStatus)=>{
  const rec=onboardingRecords.find(r=>r.id===recordId);
  const doc=rec?.docs.find(d=>d.name===docName);
  if(!doc)return;
  doc.status=status;
  setRecords(onboardingRecords.map(r=>({...r,docs:[...r.docs]})));
  setMsg(`${docName} marked as "${status}".`);
 };
 if(loading)return <LoadingState label="Loading onboarding records..."/>;

 return <div className="mt-4 max-w-3xl space-y-4">
  {!records.length&&<p className={card}>No candidates are currently in onboarding.</p>}
  {msg&&<p role="status" className="rounded-lg bg-brand-100 p-3 text-sm font-semibold">{msg}</p>}
  {records.map(r=>{
   const verified=r.docs.filter(d=>d.status==='Verified').length;
   return <section key={r.id} className={`${card} space-y-4`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="text-xl font-extrabold">{r.candidateName}</h2>
      <p className="text-sm">{r.jobTitle} · Joining {date(r.startDate)}</p>
     </div>
     <span className="text-sm font-semibold">{verified} of {r.docs.length} verified</span>
    </div>
    <progress aria-label="Onboarding verification progress" className="h-2 w-full" value={verified} max={r.docs.length}/>
    <div className="space-y-3">
     {r.docs.map(d=><div key={d.name} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 p-4">
      <div>
       <h3 className="font-extrabold">{d.name}</h3>
       <p className="text-sm">{d.fileName?`File: ${d.fileName}`:'No file uploaded yet'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
       <span className={`rounded-full px-3 py-1 text-xs font-semibold ${docBadge[d.status]}`}>{d.status}</span>
       {d.fileName&&d.status!=='Verified'&&<button className="btn py-1.5 text-xs" onClick={()=>updateDoc(r.id,d.name,'Verified')}>Verify</button>}
       {d.fileName&&d.status!=='Needs re-upload'&&<button className="link text-xs" onClick={()=>updateDoc(r.id,d.name,'Needs re-upload')}>Request re-upload</button>}
      </div>
     </div>)}
    </div>
   </section>;
  })}
 </div>;
}

export function RecruiterProfile(){
 const [data,setData]=useState({...recruiterProfile});
 const [draft,setDraft]=useState({...recruiterProfile});
 const [edit,setEdit]=useState(false);
 const [msg,setMsg]=useState('');

 const save=()=>{
  if(Object.values(draft).some(v=>!v.trim())){setMsg('Fill in every field.');return;}
  updateRecruiterProfile(draft);
  setData(draft);
  setEdit(false);
  setMsg('Profile saved (demo).');
 };

 return <div className={`${card} mt-4 max-w-2xl space-y-4`}>
  {(Object.keys(data) as (keyof typeof data)[]).map(k=><label key={k} className="block text-sm font-semibold">{k}
   {edit?<input className="input mt-1 text-base font-normal" value={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/>
   :<span className="block text-base font-normal">{data[k]}</span>}
  </label>)}
  {msg&&<p role="status" className="text-sm font-semibold text-brand-600">{msg}</p>}
  {edit?<div className="flex gap-4">
   <button className="btn" onClick={save}>Save profile</button>
   <button className="link" onClick={()=>{setDraft(data);setEdit(false);setMsg('');}}>Cancel</button>
  </div>:<button className="btn" onClick={()=>{setEdit(true);setMsg('');}}>Edit profile</button>}
 </div>;
}
