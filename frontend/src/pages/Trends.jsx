import { useSignals }       from '../hooks/useSignals'
import { SignalCard }        from '../components/SignalCard'
import { TopOpportunities } from '../components/TopOpportunities'

export function Trends() {
  const { signals, loading, error } = useSignals()

  const sorted = [...signals].sort((a, b) => b.finalScore - a.finalScore)
  const top3   = sorted.slice(0, 3)

  return (
    <div>
      <div className="page-header">
        <h2>TRENDS</h2>
        <p>Live signal intelligence from TikTok — sorted by final score</p>
      </div>

      {loading && (
        <div className="state-box">
          <span className="loading">scanning signals...</span>
        </div>
      )}

      {error && (
        <div className="state-box">
          <span className="error">ERROR: {error}</span>
        </div>
      )}

      {!loading && !error && (
        <>
          <TopOpportunities signals={top3} />

          <div className="section-title" style={{ marginBottom: 12 }}>
            <span className="section-title-accent">◈</span> All Signals
            <span className="section-count">{sorted.length}</span>
          </div>

          <div className="signal-grid">
            {sorted.map((signal, i) => (
              <SignalCard key={signal.id} signal={signal} rank={i + 1} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
