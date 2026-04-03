import { useSignals }      from '../hooks/useSignals'
import { useProfile }      from '../hooks/useProfile'
import { useContent }      from '../hooks/useContent'
import { useDistribution } from '../hooks/useDistribution'
import { usePerformance }  from '../hooks/usePerformance'
import { useFanSummary }   from '../hooks/useFans'

export function Overview() {
  const { signals }                 = useSignals()
  const { profile, loading: pLoad } = useProfile()
  const { recommendations }         = useContent()
  const { posts }                   = useDistribution()
  const { summary }                 = usePerformance()
  const { summary: fanSummary }     = useFanSummary()

  const top = [...signals].sort((a, b) => b.finalScore - a.finalScore).slice(0, 1)[0]

  return (
    <div>
      <div className="page-header">
        <h2>OVERVIEW</h2>
        <p>System status and artist intelligence summary</p>
      </div>

      {/* Artist identity card */}
      {!pLoad && profile && (
        <div className="overview-artist-card">
          <div className="artist-name">{profile.name}</div>
          {profile.positioning && (
            <div className="artist-positioning">"{profile.positioning}"</div>
          )}
          {profile.bio && (
            <div className="artist-bio">{profile.bio}</div>
          )}
          <div className="artist-meta">
            <div className="artist-meta-item">
              <span className="artist-meta-label">Genre</span>
              <div className="tags-row" style={{ marginTop: 2 }}>
                {profile.genre?.map(g => (
                  <span key={g} className="tag tag-green">{g}</span>
                ))}
              </div>
            </div>
            <div className="artist-meta-item">
              <span className="artist-meta-label">Platforms</span>
              <div className="tags-row" style={{ marginTop: 2 }}>
                {profile.targetPlatforms?.map(p => (
                  <span key={p} className="tag tag-cyan">{p}</span>
                ))}
              </div>
            </div>
            <div className="artist-meta-item">
              <span className="artist-meta-label">Mood</span>
              <div className="tags-row" style={{ marginTop: 2 }}>
                {profile.mood?.map(m => (
                  <span key={m} className="tag tag-dim">{m}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* System stats */}
      <div className="grid-3" style={{ marginBottom: 28 }}>
        <div className="stat-card">
          <span className="stat-label">Signals Tracked</span>
          <span className="stat-value">{signals.length}</span>
          <span className="stat-sub">live intelligence feed</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Content Ideas</span>
          <span className="stat-value cyan">{recommendations.length}</span>
          <span className="stat-sub">AI-generated via Claude</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Posts Scheduled</span>
          <span className="stat-value">{posts.length}</span>
          <span className="stat-sub">in distribution queue</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Fans Captured</span>
          <span className="stat-value" style={{ color: 'var(--cyan)' }}>{fanSummary?.totalFans ?? 0}</span>
          <span className="stat-sub">owned audience</span>
        </div>
      </div>

      {/* Performance snapshot */}
      {summary && (
        <div style={{ marginBottom: 28 }}>
          <div className="section-title">
            <span className="section-title-accent">◈</span> Performance Snapshot
          </div>
          <div className="grid-3">
            <div className="stat-card">
              <span className="stat-label">Avg Performance Score</span>
              <span className="stat-value">{summary.avgPerformanceScore ?? '—'}</span>
              <span className="stat-sub">{summary.totalSimulated ?? 0} posts simulated</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Win Rate</span>
              <span className="stat-value cyan">
                {summary.totalSimulated
                  ? Math.round((summary.wins / summary.totalSimulated) * 100)
                  : 0}%
              </span>
              <span className="stat-sub">{summary.wins ?? 0} wins</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Learning Weights</span>
              <span className="stat-value">{summary.activeWeights ?? 0}</span>
              <span className="stat-sub">emotion×topic combos</span>
            </div>
          </div>
        </div>
      )}

      {/* Top signal */}
      {top && (
        <div>
          <div className="section-title">
            <span className="section-title-accent">◈</span> Top Signal Right Now
          </div>
          <div className="card" style={{ borderLeft: '3px solid var(--green)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
              <div>
                <div className="tags-row" style={{ marginBottom: 8 }}>
                  <span className="tag tag-cyan">{top.platform}</span>
                  <span className="tag tag-green">{top.keyword}</span>
                  <span className="tag tag-dim">{top.emotion}</span>
                  <span className="tag tag-dim">{top.topic}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-h)', fontStyle: 'italic', marginBottom: 6 }}>
                  "{top.hook}"
                </div>
                <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
                  {top.contentIdea}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 28, fontWeight: 700, color: 'var(--green)', textShadow: '0 0 12px #00ff8866' }}>
                  {top.finalScore}
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.4, letterSpacing: '0.1em' }}>
                  FINAL SCORE
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
