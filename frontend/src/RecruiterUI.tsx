import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Bell,ChevronDown,LogOut,User} from 'lucide-react';
import {card} from './Applicant';
import {recruiterProfile} from './recruiterData';

export function useInitialLoad(ms=180){
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  const t=setTimeout(()=>setLoading(false),ms);
  return ()=>clearTimeout(t);
 },[ms]);
 return loading;
}

export function LoadingState({label='Loading...'}:{label?:string}){
 return <div role="status" className={`${card} mt-4 space-y-3`}>
  <p className="text-sm font-semibold">{label}</p>
  <div className="h-3 w-2/3 animate-pulse rounded bg-brand-100"/>
  <div className="h-3 w-1/2 animate-pulse rounded bg-brand-100"/>
 </div>;
}

export function Pagination({page,totalPages,onChange}:{page:number;totalPages:number;onChange:(p:number)=>void}){
 if(totalPages<=1)return null;
 return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
  <span>Page {page} of {totalPages}</span>
  <div className="flex gap-2">
   <button type="button" disabled={page<=1} onClick={()=>onChange(page-1)}
    className="rounded-lg border border-brand-100 bg-white px-3 py-1.5 font-semibold hover:border-brand-600 disabled:opacity-50">
    Previous
   </button>
   <button type="button" disabled={page>=totalPages} onClick={()=>onChange(page+1)}
    className="rounded-lg border border-brand-100 bg-white px-3 py-1.5 font-semibold hover:border-brand-600 disabled:opacity-50">
    Next
   </button>
  </div>
 </nav>;
}

interface Notice{id:string;text:string;to:string;read:boolean}

const initialNotices:Record<'applicant'|'recruiter',Notice[]>={
 applicant:[
  {id:'n1',text:'Shortlisted for Frontend Developer at Nimbus Labs',to:'/applicant/applications',read:false},
  {id:'n2',text:'Project assessment due 30 Dec 2026',to:'/applicant/assessments',read:false},
 ],
 recruiter:[
  {id:'r1',text:'New submission from Meera Krishnan awaits evaluation',to:'/recruiter/submissions',read:false},
  {id:'r2',text:'Divya Sharma applied for Backend Developer',to:'/recruiter/candidates/204',read:false},
  {id:'r3',text:'Offer for Rohan Deshmukh expires 10 Jan 2027',to:'/recruiter/offers',read:true},
 ],
};

export function PortalTopBar({role,title}:{role:'applicant'|'recruiter';title:string}){
 const [notices,setNotices]=useState<Notice[]>(()=>initialNotices[role]);
 const [bellOpen,setBellOpen]=useState(false);
 const [userOpen,setUserOpen]=useState(false);
 const unread=notices.filter(n=>!n.read).length;
 const userName=role==='recruiter'?recruiterProfile.Name:'Sample Candidate';
 const userSub=role==='recruiter'?recruiterProfile.Role:'Candidate';

 const markAll=()=>setNotices(prev=>prev.map(n=>({...n,read:true})));
 const markOne=(id:string)=>{
  setNotices(prev=>prev.map(n=>n.id===id?{...n,read:true}:n));
  setBellOpen(false);
 };

 return <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-brand-100/80 pb-4">
  <div>
   <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{role} portal</p>
   <h1 className="text-2xl font-extrabold capitalize sm:text-3xl">{title}</h1>
  </div>
  <div className="relative flex items-center gap-3">
   <div className="relative">
    <button type="button" aria-label="Notifications" aria-expanded={bellOpen}
     onClick={()=>{setBellOpen(!bellOpen);setUserOpen(false);}}
     className="relative rounded-lg border border-brand-100 bg-white p-2.5 hover:border-brand-600">
     <Bell size={18} aria-hidden="true"/>
     {unread>0&&<span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-xs font-bold text-white">{unread}</span>}
    </button>
    {bellOpen&&<div role="region" aria-label="Notification centre" className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-brand-100 bg-white p-4 shadow-lg sm:w-80">
     <div className="flex items-center justify-between gap-2 pb-2">
      <b className="text-sm">Notifications</b>
      {unread>0&&<button type="button" className="link text-xs" onClick={markAll}>Mark all read</button>}
     </div>
     {!notices.length?<p className="py-3 text-sm opacity-75">No notifications.</p>:(
      <ul className="space-y-2">
       {notices.map(n=><li key={n.id} className={`rounded-lg p-2.5 text-sm ${n.read?'bg-brand-50/50':'bg-brand-100/70 font-semibold'}`}>
        <Link to={n.to} onClick={()=>markOne(n.id)} className="block hover:underline">{n.text}</Link>
       </li>)}
      </ul>
     )}
    </div>}
   </div>

   <div className="relative">
    <button type="button" aria-expanded={userOpen}
     onClick={()=>{setUserOpen(!userOpen);setBellOpen(false);}}
     className="flex items-center gap-2 rounded-lg border border-brand-100 bg-white px-3 py-2 text-sm font-semibold hover:border-brand-600">
     <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{userName[0]}</span>
     <span className="hidden sm:inline">{userName}</span>
     <ChevronDown size={16} aria-hidden="true"/>
    </button>
    {userOpen&&<div role="menu" className="absolute right-0 z-20 mt-2 w-52 rounded-2xl border border-brand-100 bg-white p-2 shadow-lg">
     <div className="border-b border-brand-100 px-3 py-2 text-xs">
      <b className="block text-sm">{userName}</b>
      <span className="opacity-75">{userSub}</span>
     </div>
     <Link role="menuitem" to={`/${role}/profile`} onClick={()=>setUserOpen(false)}
      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-50">
      <User size={15} aria-hidden="true"/>My profile
     </Link>
     <Link role="menuitem" to="/login" onClick={()=>setUserOpen(false)}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-brand-50">
      <LogOut size={15} aria-hidden="true"/>Log out
     </Link>
    </div>}
   </div>
  </div>
 </div>;
}
