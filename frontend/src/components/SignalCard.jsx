const EMOTION_ICON = {
  hype:  '⚡',
  love:  '♥',
  pain:  '💧',
  flex:  '💎',
  vibe:  '🌊',
}

export function SignalCard({ signal, rank }) {
  const {
    platform, keyword, hook, emotion, topic,
    contentIdea, engagementScore, viralityScore, finalScore, collectedAt,
  } = signal

  const date = new Date(collectedAt).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

  return (
    <div className="signal-card">
      <div className="card-main">

        {/* Top row */}
        <div className="signal-meta">
          <span className="platform-badge">{platform}</span>
          <span className="keyword">#{keyword}</span>
          <span className="emotion-tag">{EMOTION_ICON[emotion]} {emotion}</span>
          <span className="topic-tag">{topic}</span>
          {rank && <span className="rank-badge">#{rank}</span>}
        </div>

        {/* Hook */}
        <p className="hook">"{hook}"</p>

        {/* Content idea */}
        <p className="content-idea">{contentIdea}</p>

        {/* Footer */}
        <div className="signal-footer">
          <span className="collected-at">{date}</span>
        </div>
      </div>

      {/* Scores */}
      <div className="scores">
        <div className="final-score">{finalScore.toFixed(1)}</div>
        <div className="final-score-label">FINAL</div>
        <div className="score-divider" />
        <ScoreRow label="ENG" value={engagementScore} color="green" />
        <ScoreRow label="VRL" value={viralityScore}   color="cyan"  />
      </div>
    </div>
  )
}

function ScoreRow({ label, value, color }) {
  return (
    <div className="score-row">
      <span className="score-label">{label}</span>
      <div className="score-bar-wrap">
        <div className={`score-bar ${color}`} style={{ width: `${value}%` }} />
      </div>
      <span className={`score-value ${color}`}>{value.toFixed(1)}</span>
    </div>
  )
}
