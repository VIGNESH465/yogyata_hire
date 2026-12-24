export default function App() {
  return (
    <main>
      <section className="promotion" aria-labelledby="promotion-title">
        <div className="promotion-card">
          <div className="promotion-content">
            <h2 id="promotion-title">Watch Collaborate 2026 on demand now!</h2>
            <p>Did you miss the live airing of Collaborate 2026? We’ve got you covered. Bring the ultimate work delivery conference straight to your computer at your own pace. Watch now and discover how you can move your team’s status to “transformation delivered.”</p>
            <a className="watch-button" href="https://www.wrike.com/collaborate/conference/">Watch now</a>
          </div>
          <div className="promotion-art" aria-hidden="true">
            <img src="https://assets.21st.dev/42nd/studio/600874df9688dac215db5dfe27e46e4dc97b68ebe776ffc01628132a1dd880e9/assets/collaborate.svg" alt="" />
          </div>
        </div>
      </section>
    </main>
  );
}
