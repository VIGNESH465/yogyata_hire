const badges = [
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-top-50-progect-managemenet-products-g2.png', alt: 'G2 Top 50 Project Management Products badge.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-ai-tech-awards-2026.png', alt: 'AI Tech Awards 2026 badge.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-ai-excellence-award-2026.png', alt: 'AI Excellence Award 2026 gold badge.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-capterra-best-value.png', alt: 'Capterra Best Value award badge.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-trustradius-buyers-choice-2026.png', alt: 'TrustRadius Buyers’ Choice 2026 logo.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-idc-saas-csat-award-2026.png', alt: 'IDC SaaS CSAT Award 2026 badge.' },
  { src: 'https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/award-badge-group-security.png', alt: 'Security certifications: BSI, privacy, CSA STAR, and AICPA SOC.' },
];

export default function App() {
  return (
    <main>
      <section className="awards" aria-label="Awards and certifications">
        <div className="awards-row">
          {badges.map(badge => (
            <div className="award" key={badge.src}>
              <img src={badge.src} alt={badge.alt} width="120" height="120" draggable="false" />
            </div>
          ))}
        </div>
        <img className="awards-mobile" src="https://assets.21st.dev/42nd/studio/98ac3a9c9b7130b6ec01104d070bd53bef6047c71c19f4b564de8104bb0be2f8/assets/awards-mobile.png" alt="Wrike awards and security certifications" />
      </section>
    </main>
  );
}
