import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Link,Navigate} from 'react-router-dom';
import Auth from './Auth';
import Portal from './Portal';
import {Logo} from './Logo';
import './index.css';
// Placeholder only: swap in your existing landing page component here.
const Landing=()=><div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-50 via-white to-brand-100/60">
 <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
  <Link to="/" aria-label="Yogyata home"><Logo size="md"/></Link>
  <nav className="flex items-center gap-3">
   <Link className="text-sm font-semibold text-brand-900/80 transition-colors hover:text-brand-600" to="/login">Log in</Link>
   <Link className="btn px-4 py-2" to="/register/candidate">Get started</Link>
  </nav>
 </header>
 <main className="grid flex-1 place-items-center p-6">
  <div className="w-full max-w-lg rounded-3xl border border-brand-100 bg-white p-8 shadow-[0_12px_40px_-12px_rgba(30,17,69,0.12)] sm:p-10">
   <Logo size="lg"/>
   <h1 className="mt-5 text-4xl font-extrabold tracking-tight">Yogyata</h1>
   <p className="mt-2 text-sm text-brand-900/70">From first application to first day at work — recruitment, assessments, and onboarding in one workspace.</p>
   <div className="mt-6 flex flex-wrap gap-3">
    <Link className="btn px-6" to="/login">Log in</Link>
    <Link className="rounded-xl border border-brand-100 bg-white px-5 py-2.5 text-sm font-semibold text-brand-900 shadow-sm transition-colors hover:border-brand-600" to="/register/candidate">Candidate sign up</Link>
    <Link className="rounded-xl border border-brand-100 bg-white px-5 py-2.5 text-sm font-semibold text-brand-900 shadow-sm transition-colors hover:border-brand-600" to="/register/recruiter">Recruiter access</Link>
   </div>
  </div>
 </main>
</div>;
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes>
 <Route path="/" element={<Landing/>}/>
 <Route path="/login" element={<Auth key="l" kind="login"/>}/>
 <Route path="/register/candidate" element={<Auth key="c" kind="candidate"/>}/>
 <Route path="/register/recruiter" element={<Auth key="r" kind="recruiter"/>}/>
 <Route path="/forgot-password" element={<Auth key="f" kind="forgot"/>}/>
 <Route path="/reset-password" element={<Auth key="p" kind="reset"/>}/>
 <Route path="/applicant/*" element={<Portal role="applicant"/>}/>
 <Route path="/recruiter/*" element={<Portal role="recruiter"/>}/>
 <Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></BrowserRouter>);
