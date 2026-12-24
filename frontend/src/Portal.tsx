import {useState} from 'react';
import {Link,NavLink,useLocation,Routes,Route,Navigate} from 'react-router-dom';
import {Dashboard,Jobs,JobDetails} from './Applicant';
import {Apply,Applications,ApplicationDetails} from './Applications';
import {Assessments,Submissions,Evaluations} from './Assessments';
import {Menu,X,LayoutDashboard,Briefcase,FileText,ClipboardList,Upload,BarChart3,Gift,UserCheck,User,ScanSearch,Users,CheckSquare} from 'lucide-react';
import {Offers,Onboarding,Profile} from './Career';
import {RecruiterDashboard,RecruiterJobs} from './RecruiterJobs';
import {RecruiterApplications,CandidateDetails,RecruiterScreening,RecruiterComparison} from './RecruiterCandidates';
import {RecruiterAssessments,RecruiterSubmissions,RecruiterEvaluations} from './RecruiterAssessments';
import {RecruiterSelection,RecruiterOffers,RecruiterOnboarding,RecruiterProfile} from './RecruiterHiring';
import {PortalTopBar} from './RecruiterUI';
import {Logo} from './Logo';
const icons:Record<string,typeof User>={dashboard:LayoutDashboard,jobs:Briefcase,applications:FileText,assessments:ClipboardList,submissions:Upload,evaluations:BarChart3,offers:Gift,onboarding:UserCheck,profile:User,screening:ScanSearch,comparison:Users,selection:CheckSquare};
export const menus={
 applicant:['dashboard','jobs','applications','assessments','submissions','evaluations','offers','onboarding','profile'],
 recruiter:['dashboard','jobs','applications','screening','comparison','assessments','submissions','evaluations','selection','offers','onboarding','profile']};
export default function Portal({role}:{role:keyof typeof menus}){
 const [open,setOpen]=useState(false), {pathname}=useLocation();
  const page=pathname.split('/')[2]||'dashboard';
 const placeholder=<p className="mt-4 rounded-xl bg-white p-6">This screen is not built yet. It comes in the {role==='applicant'?'applicant':'recruiter'} portal stage.</p>;
 return <div className="min-h-screen bg-brand-50 md:flex">
  <header className="flex items-center justify-between bg-brand-900 px-4 py-3.5 text-white shadow-md md:hidden">
   <Link to="/" aria-label="Yogyata home"><Logo dark size="sm"/></Link>
   <button onClick={()=>setOpen(!open)} aria-label="Menu" aria-expanded={open} className="rounded-lg p-1.5 hover:bg-white/10">{open?<X/>:<Menu/>}</button>
  </header>
  <aside className={`${open?'flex':'hidden'} flex-col justify-between bg-gradient-to-b from-brand-900 via-[#190E3B] to-[#120A2C] p-4 text-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto`}>
   <div>
    <div className="mb-6 hidden items-center justify-between px-2 pt-1 md:flex">
     <Link to="/" aria-label="Yogyata home"><Logo dark size="md"/></Link>
     <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-brand-100">{role}</span>
    </div>
    <nav className="space-y-1">{menus[role].map(m=>{const Icon=icons[m];return <NavLink key={m} to={`/${role}/${m}`} onClick={()=>setOpen(false)} className={({isActive})=>`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium capitalize transition-all ${isActive?'bg-brand-600 font-semibold text-white shadow-md shadow-brand-600/30':'text-brand-100/80 hover:bg-white/10 hover:text-white'}`}><Icon size={18} aria-hidden="true"/>{m}</NavLink>;})}</nav>
   </div>
   <Link to="/login" className="mt-6 flex items-center gap-2 rounded-xl border-t border-white/10 px-3.5 pt-4 text-sm font-medium text-brand-100/80 transition-colors hover:text-white">Log out</Link>
  </aside>
  <main className="flex-1 px-4 py-5 sm:px-8 sm:py-6"><div className="mx-auto max-w-6xl"><PortalTopBar role={role} title={page}/>
   {role==='applicant'?<Routes>
    <Route index element={<Navigate to="dashboard" replace/>}/>
    <Route path="dashboard" element={<Dashboard/>}/>
    <Route path="jobs" element={<Jobs/>}/>
    <Route path="jobs/:id" element={<JobDetails/>}/>
    <Route path="apply/:id" element={<Apply/>}/>
    <Route path="offers" element={<Offers/>}/>
    <Route path="onboarding" element={<Onboarding/>}/>
    <Route path="profile" element={<Profile/>}/>
    <Route path="assessments" element={<Assessments/>}/>
    <Route path="submissions" element={<Submissions/>}/>
    <Route path="evaluations" element={<Evaluations/>}/>
    <Route path="applications" element={<Applications/>}/>
    <Route path="applications/:id" element={<ApplicationDetails/>}/>
    <Route path="*" element={placeholder}/>
   </Routes>:<Routes>
    <Route index element={<Navigate to="dashboard" replace/>}/>
    <Route path="dashboard" element={<RecruiterDashboard/>}/>
    <Route path="jobs" element={<RecruiterJobs/>}/>
    <Route path="applications" element={<RecruiterApplications/>}/>
    <Route path="candidates" element={<Navigate to="/recruiter/applications" replace/>}/>
    <Route path="candidates/:id" element={<CandidateDetails/>}/>
    <Route path="screening" element={<RecruiterScreening/>}/>
    <Route path="comparison" element={<RecruiterComparison/>}/>
    <Route path="assessments" element={<RecruiterAssessments/>}/>
    <Route path="submissions" element={<RecruiterSubmissions/>}/>
    <Route path="evaluations" element={<RecruiterEvaluations/>}/>
    <Route path="selection" element={<RecruiterSelection/>}/>
    <Route path="offers" element={<RecruiterOffers/>}/>
    <Route path="onboarding" element={<RecruiterOnboarding/>}/>
    <Route path="profile" element={<RecruiterProfile/>}/>
    <Route path="*" element={placeholder}/>
   </Routes>}</div></main></div>;
}
