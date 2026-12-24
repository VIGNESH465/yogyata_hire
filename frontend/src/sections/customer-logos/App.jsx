const logos = [
  { name: 'AVEVA', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-aveva.svg' },
  { name: 'Lyft', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-lyft.svg' },
  { name: 'Schneider Electric', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-schneider-electric.svg' },
  { name: 'ABB', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-abb.svg' },
  { name: 'NVIDIA', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-nvidia.svg' },
  { name: 'JLR', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/customer-logo-jlr.svg' },
  { name: 'Ogilvy', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-oglivy.svg' },
  { name: 'Siemens', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-siemens.svg' },
  { name: 'T-Mobile', src: 'https://assets.21st.dev/42nd/studio/d19d0c7a11cba94d652e0dc0e447c459a45b5fb390fc672e0e5c45deea7fce9b/assets/1440-logoroll-logo-tmobile.svg' },
];

export default function App() {
  return <main><section className="customer-logos" aria-label="Our customers">
    <div className="container">
      <p className="caption">Trusted by 20,000+ organizations worldwide</p>
      <div className="logo-window"><div className="logo-track">
        {[0, 1, 2].map(copy => <div className="logo-group" key={copy} aria-hidden={copy > 0 ? true : undefined}>
          {logos.map(logo => <div className="logo" key={logo.name}>
            <img src={logo.src} alt={copy === 0 ? logo.name : ''} draggable="false" />
          </div>)}
        </div>)}
      </div></div>
    </div>
  </section></main>;
}
