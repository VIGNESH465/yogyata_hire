import {useState} from 'react';
import {Link} from 'react-router-dom';
import {card,date} from './Applicant';
import {LoadingState,useInitialLoad} from './RecruiterUI';

// Sample data held in memory; a page refresh resets it.
const task={title:'Task tracker web app',job:'Frontend Developer, Nimbus Labs',due:'2026-12-30',
 about:'Build a small app where a user can add, complete and delete tasks.',
 needs:['Use React and TypeScript','Work on mobile and desktop','Include a README with setup steps','Leave out node_modules from the ZIP']};
let sent:{name:string;at:string}|undefined;

export function Assessments(){
 const loading=useInitialLoad();
 const [file,setFile]=useState<File>(),[err,setErr]=useState(''),[done,setDone]=useState(sent);
 if(loading)return <LoadingState label="Loading assessment..."/>;
 const choose=(f?:File)=>{const bad=!!f&&(!/\.zip$/i.test(f.name)||f.size>20*1024*1024);setErr(bad?'Choose a .zip file up to 20 MB.':'');setFile(bad?undefined:f);};
 const submit=()=>{if(!file){setErr(e=>e||'Choose your project ZIP first.');return;}sent={name:file.name,at:new Date().toLocaleString('en-IN')};setDone(sent);};
 return <div className={`${card} mt-4 max-w-2xl space-y-4`}>
  <div><h2 className="text-xl font-extrabold">{task.title}</h2><p className="text-sm">{task.job}. Submit by {date(task.due)}.</p></div>
  <p className="text-sm">Read the requirements, build the project on your computer, then upload it as one ZIP file. You can submit once.</p>
  <p className="text-sm">{task.about}</p>
  <div><h3 className="font-extrabold">Requirements</h3><ul className="mt-1 list-disc pl-5 text-sm">{task.needs.map(n=><li key={n}>{n}</li>)}</ul></div>
  {done?<p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">Project submitted (demo). <Link className="link" to="/applicant/submissions">View submission status</Link></p>:<>
   <label className="block text-sm font-semibold">Project ZIP<input type="file" accept=".zip" className="mt-1 block w-full text-sm font-normal" onChange={e=>choose(e.target.files?.[0])}/></label>
   {file&&<p className="text-sm">Selected: {file.name} ({Math.ceil(file.size/1024)} KB)</p>}
   {err&&<p role="alert" className="text-sm text-red-600">{err}</p>}
   <button className="btn" onClick={submit}>Submit project</button></>}
 </div>;
}

export function Submissions(){
 const loading=useInitialLoad();
 if(loading)return <LoadingState label="Loading submission status..."/>;
 return <div className={`${card} mt-4 max-w-2xl`}>{sent?<div className="space-y-2 text-sm"><h2 className="text-lg font-extrabold">{task.title}</h2>
  <p><b>File:</b> {sent.name}</p><p><b>Submitted:</b> {sent.at}</p>
  <p><span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold">Waiting for evaluation</span></p></div>
  :<p className="text-sm">You haven’t submitted this project yet. <Link className="link" to="/applicant/assessments">Go to the assessment</Link></p>}</div>;
}

export function Evaluations(){
 const loading=useInitialLoad();
 if(loading)return <LoadingState label="Loading evaluation..."/>;
 const scores:[string,number][]=[['Requirements met',85],['Code quality',72],['Project structure',80],['Documentation',60]];
 return <div className="mt-4 max-w-2xl space-y-4">
  <div className="rounded-xl border border-brand-100 bg-brand-100/60 p-4 text-sm"><b>Decision support only:</b> Sample report for an earlier project. It supports the recruiter’s review and does not decide hiring.</div>
  <section className={card}><h2 className="text-xl font-extrabold">Weather dashboard</h2><p className="text-sm font-semibold text-green-800">Status: Evaluated</p>
   <p className="mt-2 text-sm">A working React app with clear component folders. Error handling and documentation need more work.</p></section>
  <section className={card}><h3 className="font-extrabold">Scorecard</h3>{scores.map(([l,n])=><label key={l} className="mt-3 block text-sm">{l}: {n}/100<progress className="mt-1 block h-2 w-full accent-brand-600" value={n} max={100}/></label>)}</section>
  <section className={card}><h3 className="font-extrabold">Code quality findings</h3><ul className="mt-1 list-disc pl-5 text-sm"><li>One component handles both data loading and layout</li><li>Failed requests show a blank screen</li></ul>
   <h3 className="mt-3 font-extrabold">Technical feedback</h3><p className="text-sm">Move data loading into a custom hook and add an error message with a retry button.</p></section>
  <section className={card}><h3 className="font-extrabold">Recruiter feedback</h3><p className="text-sm opacity-75">Not added yet.</p></section></div>;
}
