import { useDistribution } from '../hooks/useDistribution'

export function DistributionPage() {
  const { posts, summary, loading, error, refetch } = useDistribution()

  function fmtDate(iso) {
    if (!iso) return '—'
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    })
  }

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2>DISTRIBUTION</h2>
          <p>Scheduled and posted content queue</p>
        </div>
        <button className="btn btn-cyan" onClick={refetch} style={{ marginTop: 4 }}>
          ↻ refresh
        </button>
      </div>

      {/* Summary — platforms now enriched by backend */}
      {summary && (
        <div className="dist-summary">
          <div className="stat-card">
            <span className="stat-label">Total Posts</span>
            <span className="stat-value">{summary.total ?? 0}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Scheduled</span>
            <span className="stat-value cyan">{summary.scheduled ?? 0}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Posted</span>
            <span className="stat-value">{summary.posted ?? 0}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Platforms</span>
            {summary.platforms?.length > 0 ? (
              <div className="tags-row" style={{ marginTop: 6 }}>
                {summary.platforms.map(p => (
                  <span key={p} className="tag tag-cyan">{p}</span>
                ))}
              </div>
            ) : (
              <span className="stat-sub">none yet</span>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="state-box">
          <span className="loading">loading queue...</span>
        </div>
      )}

      {error && (
        <div className="state-box">
          <span className="error">ERROR: {error}</span>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="state-box">
          <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
            no posts scheduled yet — generate content and schedule from the Content page
          </span>
        </div>
      )}

      {!loading && !error && posts.map((post, i) => (
        <div key={post.id ?? i} className="post-card">
          <div className="post-header">
            <span className="tag tag-cyan">{post.platform}</span>
            <span className={`status-badge ${post.status}`}>{post.status}</span>
            <span className="tag tag-dim">{post.trigger}</span>
            {/* postId only present after execute */}
            {post.postId && <span className="post-id">{post.postId}</span>}
          </div>

          {/* Hook line */}
          {post.hook && (
            <div style={{ fontSize: 13, fontStyle: 'italic', color: 'var(--text-h)', lineHeight: 1.5 }}>
              "{post.hook}"
            </div>
          )}

          {/* Caption */}
          {post.caption && (
            <div className="post-content">{post.caption}</div>
          )}

          {/* Hashtags */}
          {post.hashtags?.length > 0 && (
            <div className="content-hashtags">
              {post.hashtags.map(h => (
                <span key={h} className="hashtag">{h.startsWith('#') ? h : `#${h}`}</span>
              ))}
            </div>
          )}

          <div className="post-meta">
            {/* scheduledTime is the correct field on ScheduledPost */}
            <span className="post-time">
              {post.status === 'posted'
                ? `✓ posted ${fmtDate(post.postedAt)}`
                : `⏰ ${fmtDate(post.scheduledTime)}`}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
