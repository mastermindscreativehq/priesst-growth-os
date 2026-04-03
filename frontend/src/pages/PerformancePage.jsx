import { usePerformance } from '../hooks/usePerformance'

export function PerformancePage() {
  const { results, weights, summary, loading, error } = usePerformance()

  function weightColor(multiplier) {
    if (multiplier >= 1.2) return 'var(--green)'
    if (multiplier >= 1.0) return 'var(--cyan)'
    if (multiplier >= 0.8) return 'var(--text)'
    return 'var(--red)'
  }

  // weight bar: 0.5 → 0%, 1.5 → 100%
  function weightPct(multiplier) {
    return Math.round(((multiplier - 0.5) / 1.0) * 100)
  }

  function statusColor(status) {
    if (status === 'win')     return 'var(--green)'
    if (status === 'average') return 'var(--cyan)'
    return 'var(--red)'
  }

  return (
    <div>
      <div className="page-header">
        <h2>PERFORMANCE</h2>
        <p>Simulated post metrics and adaptive learning weights</p>
      </div>

      {loading && (
        <div className="state-box">
          <span className="loading">loading performance data...</span>
        </div>
      )}

      {error && (
        <div className="state-box">
          <span className="error">ERROR: {error}</span>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Summary stats — fields enriched by backend */}
          {summary && (
            <div className="perf-summary">
              <div className="stat-card">
                <span className="stat-label">Posts Simulated</span>
                <span className="stat-value">{summary.totalSimulated ?? 0}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Avg Score</span>
                <span className="stat-value cyan">{summary.avgPerformanceScore ?? '—'}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Wins</span>
                <span className="stat-value">{summary.wins ?? 0}</span>
                <span className="stat-sub">{summary.flops ?? 0} flops</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Active Weights</span>
                <span className="stat-value">{summary.activeWeights ?? 0}</span>
              </div>
            </div>
          )}

          {/* Learning weights — sampleSize (not samples) */}
          {weights.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div className="section-title">
                <span className="section-title-accent">◈</span> Learning Weights
                <span className="section-count">{weights.length}</span>
              </div>
              <div className="weights-grid">
                {weights.map(w => (
                  <div key={w.key} className="weight-item">
                    <div className="weight-key">{w.key.replace('_', ' × ')}</div>
                    <div className="weight-bar-outer">
                      <div
                        className="weight-bar-inner"
                        style={{
                          width: `${weightPct(w.multiplier)}%`,
                          background: weightColor(w.multiplier),
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="weight-val" style={{ color: weightColor(w.multiplier) }}>
                        ×{w.multiplier.toFixed(2)}
                      </span>
                      {/* sampleSize is the correct field from LearningWeight */}
                      <span className="weight-samples">{w.sampleSize} samples</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Results list — metrics are nested under r.metrics.* */}
          {results.length > 0 && (
            <div>
              <div className="section-title">
                <span className="section-title-accent">◈</span> Post Results
                <span className="section-count">{results.length}</span>
              </div>
              {results.map((r, i) => (
                <div key={r.signalId ?? i} className="perf-card">
                  <div className="perf-header">
                    <div className="tags-row">
                      <span className="tag tag-cyan">{r.platform}</span>
                      {r.emotion && <span className="tag tag-dim">{r.emotion}</span>}
                      {r.topic   && <span className="tag tag-dim">{r.topic}</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="tag" style={{
                        background: `${statusColor(r.status)}15`,
                        color: statusColor(r.status),
                        border: `1px solid ${statusColor(r.status)}40`,
                      }}>
                        {r.status}
                      </span>
                      <span style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 18,
                        fontWeight: 700,
                        color: statusColor(r.status),
                      }}>
                        {r.performanceScore}
                      </span>
                    </div>
                  </div>

                  {/* metrics are nested: r.metrics.views, r.metrics.likes, etc. */}
                  <div className="perf-metrics">
                    <div className="perf-metric">
                      <span className="perf-metric-label">Views</span>
                      <span className="perf-metric-value">{r.metrics?.views?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Likes</span>
                      <span className="perf-metric-value">{r.metrics?.likes?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Comments</span>
                      <span className="perf-metric-value">{r.metrics?.comments?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Shares</span>
                      <span className="perf-metric-value">{r.metrics?.shares?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Saves</span>
                      <span className="perf-metric-value">{r.metrics?.saves?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Eng. Rate</span>
                      <span className="perf-metric-value">
                        {r.engagementRate != null ? `${(r.engagementRate * 100).toFixed(1)}%` : '—'}
                      </span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Signal Score</span>
                      {/* signalScore = signal.finalScore, enriched by backend */}
                      <span className="perf-metric-value">{r.signalScore ?? r.predictedVirality ?? '—'}</span>
                    </div>
                    <div className="perf-metric">
                      <span className="perf-metric-label">Delta</span>
                      <span className="perf-metric-value" style={{
                        color: r.delta > 0 ? 'var(--green)' : r.delta < 0 ? 'var(--red)' : 'var(--text)',
                      }}>
                        {r.delta > 0 ? `+${r.delta}` : r.delta}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {results.length === 0 && (
            <div className="state-box">
              <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                no performance data yet — schedule and post content first
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
