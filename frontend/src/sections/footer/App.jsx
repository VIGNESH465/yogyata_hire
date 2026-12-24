import { Link } from 'react-router-dom';
import columns from './footer-data.json';
import icons from './icons.json';

const socials = [
  ['LinkedIn', '#footer'],
  ['Twitter', '#footer'],
  ['YouTube', '#footer'],
  ['GitHub', '#footer'],
];

export default function App() {
  return (
    <footer id="footer" className="section--footer">
      <div className="glows" aria-hidden="true">
        <img className="blue-glow" src="https://assets.21st.dev/42nd/studio/68ea51b578680172a4dd076002c374f9b41e4ad027b568fa5efa24b2ba5ece72/assets/blue-glow.svg" alt="" />
        <img className="green-glow" src="https://assets.21st.dev/42nd/studio/68ea51b578680172a4dd076002c374f9b41e4ad027b568fa5efa24b2ba5ece72/assets/green-glow.svg" alt="" />
      </div>
      <div className="main-container">
        <div className="footer-layout">
          <div className="contact-column">
            <a className="contact" href="mailto:hello@yogyata.example">
              <span className="mail-icon">
                <img src="https://assets.21st.dev/42nd/studio/68ea51b578680172a4dd076002c374f9b41e4ad027b568fa5efa24b2ba5ece72/assets/mail.svg" alt="" />
              </span>
              <span>hello@yogyata.example</span>
            </a>
            <div className="socials">
              {socials.map(([label, href], i) => (
                <a className="social" key={label} href={href} aria-label={`${label} placeholder`}>
                  <span dangerouslySetInnerHTML={{ __html: icons[i] }} />
                </a>
              ))}
            </div>
          </div>
          <nav className="link-columns" aria-label="Footer">
            {columns.map((c) => (
              <div className="link-column" key={c.title}>
                <h2>{c.title}</h2>
                <div className="links">
                  {c.links.map((l) => {
                    const inner = (
                      <>
                        {l.text}
                        <span className={l.animated ? 'underline animated' : 'underline'} />
                      </>
                    );
                    return (
                      <div className="link-row" key={l.text}>
                        {l.href.startsWith('/') ? (
                          <Link className="footer-link" to={l.href}>
                            {inner}
                          </Link>
                        ) : (
                          <a className="footer-link" href={l.href}>
                            {inner}
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      </div>
      <div className="copyright-wrapper">
        <div className="copyright">
          <Link to="/" aria-label="Yogyata Homepage" className="yg-footer-brand">
            <span className="yg-footer-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none" width="16" height="16">
                <path d="M8.5 7.5L16 16.5L23.5 7.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16 16.5V25" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </span>
            <span>Yogyata</span>
          </Link>
          <p>© 2026 Yogyata. All rights reserved. Frontend preview.</p>
        </div>
      </div>
    </footer>
  );
}
