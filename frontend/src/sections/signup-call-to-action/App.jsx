import { useRef, useState } from 'react';

export default function App() {
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const [handoff, setHandoff] = useState('');
  const input = useRef(null);
  const close = () => setHandoff('');
  function submit(e) {
    e.preventDefault();
    if (!email.trim()) setError('Please enter your email.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) setError('Please enter a valid email.');
    else { setHandoff('email'); return; }
    input.current.focus();
  }
  return <main>
    <section className="signup-cta" aria-labelledby="signup-heading">
      <div className="content">
        <img className="decoration decoration-left" src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/left.svg" alt="" />
        <img className="decoration decoration-right" src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/right.svg" alt="" />
        <div className="heading">
          <h1 id="signup-heading">Your most important work deserves more than&nbsp;hype.</h1>
          <p>Join 20,000+ organizations where humans and agents deliver without&nbsp;doubt.</p>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="form-row">
            <div className="form-control">
              <label className={`email-label ${focused ? 'focused' : ''} ${error ? 'has-error' : ''}`}>
                <input ref={input} type="email" name="email" maxLength="255" autoComplete="email" aria-label="Enter your business email" aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined} value={email} placeholder={focused ? 'name@company.com' : ''} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={e => {setEmail(e.target.value); setError('');}} />
                <span className={`floating-label ${focused || email ? 'lifted' : ''}`}>Enter your business email</span>
                {error && <img className="error-icon" src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/error.svg" alt="" />}
              </label>
              {error && <div className="validation" id="email-error" role="alert">{error}</div>}
            </div>
            <button className="submit" type="submit">Try Wrike for free</button>
          </div>
          <button className="google" type="button" onClick={() => setHandoff('google')}><img src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/google.svg" alt="" />or use Google account</button>
        </form>
        <div className="rating"><img src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/star.svg" alt="" /><span>4.5 based on 13,000+ reviews</span><img className="rating-logos" src="https://assets.21st.dev/42nd/studio/c683cf1c5a9d12ab907db80dd0b3a81807d360aefd70d096f88be18384ab14f7/assets/ratings.svg" alt="Review platforms" /></div>
      </div>
    </section>
    {handoff && <div className="modal-backdrop" onClick={close} onKeyDown={e => {if(e.key === 'Escape')close();}}>
      <div className="handoff" role="dialog" aria-modal="true" aria-labelledby="handoff-title" onClick={e => e.stopPropagation()}>
        <button className="close" aria-label="Close" onClick={close} autoFocus>×</button>
        <h2 id="handoff-title">Continue with Wrike</h2>
        <p>{handoff === 'google' ? 'Google sign-in takes place on Wrike’s website.' : 'Your email is ready. Complete your free trial signup on Wrike’s website.'} This standalone demo does not create an account.</p>
        <a href="https://www.wrike.com/" target="_blank" rel="noreferrer">Open Wrike</a>
        <button className="back" onClick={close}>Back to form</button>
      </div>
    </div>}
  </main>;
}
