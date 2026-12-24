import {useState,type ReactNode} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Eye,EyeOff} from 'lucide-react';
import {login,submit} from './authService';
import {Logo} from './Logo';

type Kind='login'|'candidate'|'recruiter'|'forgot'|'reset';
type Field=[name:string,label:string,type:string];
const email:Field=['email','Email','email'], pw:Field=['password','Password','password'], confirm:Field=['confirm','Confirm password','password'], full:Field=['name','Full name','text'];
const config:Record<Kind,{title:string;action:string;done:string;fields:Field[]}>={
 login:{title:'Log in to Yogyata',action:'Log in',done:'',fields:[email,pw]},
 candidate:{title:'Create your candidate account',action:'Create account',done:'Account created (demo). You can now log in.',fields:[full,email,pw,confirm]},
 recruiter:{title:'Request recruiter access',action:'Send request',done:'Request sent (demo). An administrator must approve it before you can log in.',fields:[full,['company','Company name','text'],['email','Work email','email'],pw,confirm]},
 forgot:{title:'Forgot your password?',action:'Send reset link',done:'If that email is registered, a reset link will arrive (demo: no email is sent).',fields:[email]},
 reset:{title:'Set a new password',action:'Save password',done:'Password saved (demo). You can now log in.',fields:[pw,confirm]}};

function schema(kind:Kind){
 const shape:Record<string,z.ZodString>={};
 for(const [n,l,t] of config[kind].fields)
  shape[n]=t==='email'?z.string().email('Enter a valid email address.'):t==='password'&&kind!=='login'?z.string().min(8,'Use at least 8 characters.'):z.string().trim().min(1,`Enter ${l.toLowerCase()}.`);
 return z.object(shape).refine(v=>!('confirm' in shape)||v.password===v.confirm,{path:['confirm'],message:'Passwords do not match.'});
}

export function Shell({children}:{children:ReactNode}){
 return <main className="grid min-h-screen lg:grid-cols-2">
  <aside className="hidden flex-col justify-between bg-gradient-to-br from-brand-900 to-brand-600 p-12 text-white lg:flex">
   <Link to="/" aria-label="Yogyata home"><Logo dark size="lg"/></Link>
   <p className="max-w-md text-4xl font-extrabold leading-tight">From first application to first day at work.</p>
   <p className="text-brand-100">Recruitment and onboarding in one place.</p></aside>
  <section className="flex items-center justify-center p-6"><div className="w-full max-w-sm">{children}</div></section></main>;
}

export default function Auth({kind}:{kind:Kind}){
 const c=config[kind], go=useNavigate();
 const [show,setShow]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[role,setRole]=useState('applicant');
 const {register,handleSubmit,formState:{errors,isSubmitting}}=useForm<Record<string,string>>({resolver:zodResolver(schema(kind))});
 const onSubmit=handleSubmit(async v=>{setErr('');
  try{ if(kind==='login'){await login(v.email,v.password);go(`/${role}/dashboard`);}else{await submit(v);setMsg(c.done);} }
  catch(e){setErr((e as Error).message);}});
 return <Shell>
  <Link to="/" aria-label="Yogyata home" className="mb-6 inline-block lg:hidden"><Logo size="md"/></Link>
  <h1 className="mb-6 text-2xl font-extrabold">{c.title}</h1>
  {msg?<p role="status" className="mb-4 rounded-lg bg-green-50 p-4 text-green-800">{msg}</p>:
  <form onSubmit={onSubmit} noValidate className="space-y-4">
   {kind==='login'&&<div className="grid grid-cols-2 gap-1 rounded-lg bg-brand-100 p-1">{['applicant','recruiter'].map(r=>
     <button type="button" key={r} aria-pressed={role===r} onClick={()=>setRole(r)} className={`rounded-md py-2 font-semibold ${role===r?'bg-white':''}`}>{r==='applicant'?'Candidate':'Recruiter'}</button>)}</div>}
   {c.fields.map(([n,l,t])=><label key={n} className="block text-sm font-semibold">{l}
     <span className="relative mt-1 block"><input {...register(n)} type={t==='password'&&show?'text':t} className="input font-normal"/>
     {t==='password'&&<button type="button" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'} className="absolute right-3 top-3">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>}</span>
     {errors[n]&&<span className="mt-1 block font-normal text-red-600">{errors[n]?.message}</span>}</label>)}
   {err&&<p role="alert" className="text-sm text-red-600">{err}</p>}
   <button className="btn w-full" disabled={isSubmitting}>{isSubmitting?'Please wait…':c.action}</button></form>}
  <nav className="mt-6 flex flex-col gap-2 text-sm">
   {kind==='login'?<><Link className="link" to="/forgot-password">Forgot password?</Link><Link className="link" to="/register/candidate">Register as a candidate</Link><Link className="link" to="/register/recruiter">Request recruiter access</Link></>
   :<Link className="link" to="/login">Back to log in</Link>}</nav></Shell>;
}
