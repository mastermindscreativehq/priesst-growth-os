const MEDAL = ['🥇', '🥈', '🥉']

export function TopOpportunities({ signals }) {
  return (
    <section className="top-opportunities">
      <h2 className="section-title">
        <span className="section-title-accent">▲</span> Top Opportunities
      </h2>
      <div className="top-grid">
        {signals.map((s, i) => (
          <div key={s.id} className="top-card">
            <div className="top-card-header">
              <span className="top-medal">{MEDAL[i]}</span>
              <span className="platform-badge">{s.platform}</span>
              <span className="top-score">{s.finalScore.toFixed(1)}</span>
            </div>
            <p className="top-hook">"{s.hook}"</p>
            <p className="top-idea">{s.contentIdea}</p>
            <div className="top-tags">
              <span className="emotion-tag">{s.emotion}</span>
              <span className="topic-tag">{s.topic}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
