import { useState }   from 'react'
import { useContent } from '../hooks/useContent'

const ANGLE_COLOR = {
  pain:      { bg: '#ff4d6d12', color: '#ff4d6d', border: '#ff4d6d30' },
  struggle:  { bg: '#ff8c0012', color: '#ff8c00', border: '#ff8c0030' },
  faith:     { bg: '#b48aff12', color: '#b48aff', border: '#b48aff30' },
  gratitude: { bg: '#00ff8812', color: '#00ff88', border: '#00ff8830' },
  family:    { bg: '#00d4ff12', color: '#00d4ff', border: '#00d4ff30' },
  street:    { bg: '#ffffff10', color: '#e2eaf5', border: '#ffffff25' },
}

const SONG_COLOR = {
  'KURIMA':   { color: '#00ff88', bg: '#00ff8815', border: '#00ff8835' },
  '11:11':    { color: '#b48aff', bg: '#b48aff15', border: '#b48aff35' },
  'Akonuche': { color: '#00d4ff', bg: '#00d4ff15', border: '#00d4ff35' },
}

function AngleTag({ angle }) {
  const style = ANGLE_COLOR[angle] ?? ANGLE_COLOR.street
  return (
    <span style={{
      display: 'inline-block',
      fontSize: 10,
      padding: '2px 8px',
      borderRadius: 3,
      background: style.bg,
      color: style.color,
      border: `1px solid ${style.border}`,
      textTransform: 'capitalize',
      fontFamily: 'var(--mono)',
    }}>
      {angle}
    </span>
  )
}

function SongBadge({ song }) {
  const style = SONG_COLOR[song] ?? SONG_COLOR['KURIMA']
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: 11,
      padding: '3px 10px',
      borderRadius: 4,
      background: style.bg,
      color: style.color,
      border: `1px solid ${style.border}`,
      fontFamily: 'var(--mono)',
      fontWeight: 600,
      letterSpacing: '0.05em',
    }}>
      ♪ {song}
    </span>
  )
}

export function ContentPage() {
  const { recommendations, loading, error, schedulePost } = useContent()
  const [scheduling, setScheduling] = useState({})
  const [scheduled,  setScheduled]  = useState({})

  async function handleSchedule(signalId, platform) {
    const key = `${signalId}_${platform}`
    setScheduling(s => ({ ...s, [key]: true }))
    try {
      await schedulePost(signalId, platform)
      setScheduled(s => ({ ...s, [key]: true }))
    } catch (e) {
      console.error(e)
    } finally {
      setScheduling(s => ({ ...s, [key]: false }))
    }
  }

  function getPlatforms(rec) {
    if (rec.platformStrategy?.priority?.length) return rec.platformStrategy.priority
    if (rec.platform) return [rec.platform]
    return ['tiktok', 'instagram']
  }

  return (
    <div>
      <div className="page-header">
        <h2>CONTENT</h2>
        <p>PRIESST-specific recommendations — story-driven, personalized by Claude</p>
      </div>

      {loading && (
        <div className="state-box">
          <span className="loading">generating PRIESST content intelligence...</span>
        </div>
      )}

      {error && (
        <div className="state-box">
          <span className="error">ERROR: {error}</span>
        </div>
      )}

      {!loading && !error && recommendations.length === 0 && (
        <div className="state-box">
          <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
            no recommendations yet — fetch signals first
          </span>
        </div>
      )}

      {!loading && !error && recommendations.map((rec, i) => (
        <div key={rec.signalId ?? i} className="content-card" style={{ marginBottom: 12 }}>

          {/* ── Header row: song + angle + score ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {rec.suggestedSong && <SongBadge song={rec.suggestedSong} />}
            {rec.emotionalAngle && <AngleTag angle={rec.emotionalAngle} />}
            {rec.platform  && <span className="tag tag-cyan">{rec.platform}</span>}
            {rec.topic     && <span className="tag tag-dim">{rec.topic}</span>}
            {rec.signalScore != null && (
              <span style={{
                marginLeft: 'auto',
                fontFamily: 'var(--mono)',
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--green)',
                textShadow: '0 0 8px #00ff8855',
              }}>
                {rec.signalScore}
              </span>
            )}
          </div>

          {/* ── Why it fits (signal intelligence reasoning) ── */}
          {rec.whyItFits && (
            <div style={{
              fontSize: 12,
              color: 'var(--cyan)',
              fontStyle: 'italic',
              lineHeight: 1.55,
              padding: '8px 12px',
              background: '#00d4ff08',
              borderLeft: '2px solid #00d4ff40',
              borderRadius: '0 4px 4px 0',
            }}>
              {rec.whyItFits}
            </div>
          )}

          {/* ── Hook ── */}
          {rec.hook && (
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-h)', fontStyle: 'italic', lineHeight: 1.4 }}>
              "{rec.hook}"
            </div>
          )}

          {/* ── Video concept ── */}
          {rec.videoConcept?.scene && (
            <div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.1em', color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', marginBottom: 4 }}>
                Scene
              </div>
              <div className="content-concept">{rec.videoConcept.scene}</div>
            </div>
          )}

          {(rec.videoConcept?.visualStyle || rec.videoConcept?.mood) && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {rec.videoConcept.visualStyle && (
                <div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.1em', color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', marginBottom: 3 }}>
                    Visual
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>{rec.videoConcept.visualStyle}</div>
                </div>
              )}
              {rec.videoConcept.mood && (
                <div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.1em', color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', marginBottom: 3 }}>
                    Mood
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>{rec.videoConcept.mood}</div>
                </div>
              )}
            </div>
          )}

          {/* ── Caption ── */}
          {rec.caption && (
            <div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.1em', color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', marginBottom: 4 }}>
                Caption
              </div>
              <div className="content-caption">{rec.caption}</div>
            </div>
          )}

          {/* ── CTA ── */}
          {rec.cta && (
            <div style={{
              fontSize: 12,
              color: 'var(--green)',
              fontFamily: 'var(--mono)',
              padding: '6px 10px',
              background: '#00ff8808',
              border: '1px solid #00ff8820',
              borderRadius: 4,
            }}>
              → {rec.cta}
            </div>
          )}

          {/* ── Platform strategy ── */}
          {rec.platformStrategy && (
            <div style={{ fontSize: 12, color: 'var(--cyan)', opacity: 0.8 }}>
              {rec.platformStrategy.format}
              {rec.platformStrategy.bestTime && ` · ${rec.platformStrategy.bestTime}`}
            </div>
          )}

          {/* ── Hashtags ── */}
          {rec.hashtags?.length > 0 && (
            <div className="content-hashtags">
              {rec.hashtags.map(h => (
                <span key={h} className="hashtag">{h.startsWith('#') ? h : `#${h}`}</span>
              ))}
            </div>
          )}

          {/* ── Profile relevance score ── */}
          {rec.profileRelevanceScore != null && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Profile Relevance
              </span>
              <div style={{ flex: 1, maxWidth: 120, height: 3, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${rec.profileRelevanceScore}%`,
                  background: rec.profileRelevanceScore >= 70 ? 'var(--green)' : rec.profileRelevanceScore >= 40 ? 'var(--cyan)' : 'var(--red)',
                  borderRadius: 2,
                }} />
              </div>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, color: rec.profileRelevanceScore >= 70 ? 'var(--green)' : rec.profileRelevanceScore >= 40 ? 'var(--cyan)' : 'var(--red)' }}>
                {rec.profileRelevanceScore}/100
              </span>
            </div>
          )}

          {/* ── Schedule buttons ── */}
          <div className="schedule-actions">
            {getPlatforms(rec).map(platform => {
              const key  = `${rec.signalId}_${platform}`
              const done = scheduled[key]
              const busy = scheduling[key]
              return (
                <button
                  key={platform}
                  className="btn btn-green"
                  disabled={done || busy}
                  onClick={() => handleSchedule(rec.signalId, platform)}
                >
                  {done ? `✓ ${platform} scheduled` : busy ? 'scheduling...' : `schedule for ${platform}`}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
