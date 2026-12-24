import {useState} from 'react';
import {card} from './Applicant';
import {LoadingState,useInitialLoad} from './RecruiterUI';

// Sample data held in memory; a page refresh resets it.
let offer='Pending';
const uploaded:Record<string,string>={};
let profile:Record<string,string>={Name:'Sample Candidate',Email:'candidate@example.com',Education:'B.E., 2026',Skills:'React, HTML, CSS',Experience:'Fresher',Resume:'resume.pdf'};

export function Offers(){
 const loading=useInitialLoad();
 const [status,setStatus]=useState(offer),[ask,setAsk]=useState('');
 if(loading)return <LoadingState label="Loading offers..."/>;
 const confirm=()=>{offer=ask;setStatus(ask);setAsk('');};
 return <div className={`${card} mt-4 max-w-2xl space-y-3`}>
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><h2 className="text-xl font-extrabold">Frontend Developer, Nimbus Labs</h2><p className="text-xs opacity-75">Sample offer</p></div>
   <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status==='Accepted'?'bg-green-100 text-green-800':status==='Declined'?'bg-red-100 text-red-800':'bg-brand-100 text-brand-900'}`}>{status}</span>
  </div>
  <p className="text-sm">Compensation: <b>₹6,00,000 per year</b><br/>Offer expires: 10 Jan 2027</p>
  {status!=='Pending'?<p role="status" className="rounded-xl bg-brand-100 p-4 text-sm font-semibold">Offer {status.toLowerCase()} (demo).</p>
  :<div className="flex gap-4 pt-1"><button className="btn" onClick={()=>setAsk('Accepted')}>Accept offer</button><button className="link text-sm" onClick={()=>setAsk('Declined')}>Decline offer</button></div>}
  {ask&&<div role="dialog" aria-modal="true" aria-label="Confirm your answer" className="fixed inset-0 z-30 grid place-items-center bg-brand-900/60 p-4">
   <div className={card}><p className="mb-4 font-semibold">{ask==='Accepted'?'Accept':'Decline'} this offer?</p>
    <div className="flex gap-4"><button className="btn" onClick={confirm}>Confirm</button><button className="link text-sm" autoFocus onClick={()=>setAsk('')}>Cancel</button></div></div></div>}
 </div>;
}

export function Onboarding(){
 const loading=useInitialLoad();
 const docs=['Identity proof','Degree certificate','Bank details','Passport photo'];
 const [files,setFiles]=useState({...uploaded});
 if(loading)return <LoadingState label="Loading onboarding checklist..."/>;
 const count=Object.keys(files).length;
 const add=(d:string,f?:File)=>{if(f){uploaded[d]=f.name;setFiles({...uploaded});}};
 return <div className="mt-4 max-w-2xl space-y-4">
  <section className={card}><h2 className="font-extrabold">{count} of {docs.length} documents uploaded</h2><progress aria-label="Onboarding progress" className="mt-2 h-2 w-full" value={count} max={docs.length}/></section>
  {docs.map(d=><section key={d} className={card}>
   <div className="flex items-center justify-between gap-2">
    <h3 className="font-extrabold">{d}</h3>
    <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${files[d]?'bg-brand-100 text-brand-900':'bg-gray-100 text-gray-700'}`}>{files[d]?'Uploaded':'Pending'}</span>
   </div>
   <p className="mt-1 text-sm">{files[d]?`${files[d]} selected. Waiting for verification.`:'Pending: choose a file.'}</p>
   <input type="file" aria-label={`Upload ${d}`} accept=".pdf,.jpg,.jpeg,.png" className="mt-2 w-full text-sm" onChange={e=>add(d,e.target.files?.[0])}/></section>)}</div>;
}

export function Profile(){
 const loading=useInitialLoad();
 const [data,setData]=useState(profile),[draft,setDraft]=useState(profile),[edit,setEdit]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState('');
 if(loading)return <LoadingState label="Loading profile..."/>;
 const save=()=>{if(Object.values(draft).some(v=>!v.trim())){setErr('Fill in every field.');setMsg('');return;}profile=draft;setData(draft);setEdit(false);setErr('');setMsg('Profile saved (demo).');};
 return <div className={`${card} mt-4 max-w-2xl space-y-4`}>
  {Object.keys(data).map(k=><label key={k} className="block text-sm font-semibold">{k}
   {edit&&k!=='Resume'?<input className="input mt-1 text-base font-normal" value={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/>
   :<span className="block text-base font-normal">{data[k]}</span>}</label>)}
  {err&&<p role="alert" className="text-sm text-red-600">{err}</p>}
  {msg&&<p role="status" className="text-sm font-semibold text-brand-600">{msg}</p>}
  {edit?<div className="flex gap-4"><button className="btn" onClick={save}>Save profile</button><button className="link text-sm" onClick={()=>{setDraft(data);setEdit(false);setMsg('');setErr('');}}>Cancel</button></div>
  :<button className="btn" onClick={()=>{setEdit(true);setMsg('');setErr('');}}>Edit profile</button>}</div>;
}
