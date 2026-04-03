import { useState } from 'react'
import {
  useCommentStats,
  useRawComments,
  useClassifiedComments,
  useCommentInsights,
  useClassifyRun,
  useReports,
  useGenerateReport,
  useAlerts,
  useScanAlerts,
  useIngestTikTok,
  useYouTubeDiscover,
  useYouTubeIngestComments,
  useYouTubeFullRun,
} from '../hooks/useComments'

// ── Shared UI helpers ─────────────────────────────────────────────────────────

function BreakdownBar({ label, count, total, color = 'var(--cyan)' }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', minWidth: 110, textTransform: 'capitalize' }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 4, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.3s' }} />
      </div>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, color, minWidth: 28, textAlign: 'right' }}>
        {count}
      </span>
    </div>
  )
}

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function PlatformBadge({ platform }) {
  const colors = {
    tiktok:    'var(--cyan)',
    instagram: '#c77dff',
    twitter:   '#4ea8de',
    x:         '#4ea8de',
    youtube:   '#e05c5c',
    facebook:  '#4ea8de',
  }
  const color = colors[platform?.toLowerCase()] ?? 'var(--text)'
  return (
    <span style={{ fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
      {platform ?? '—'}
    </span>
  )
}

const CATEGORY_COLORS = {
  EMOTIONAL_REACTION:    'var(--green)',
  IDENTITY_RELATABILITY: '#c77dff',
  DISCOVERY:             'var(--cyan)',
  SHARE_RECOMMENDATION:  '#f4d03f',
  LYRIC_QUOTATION:       '#e8b06a',
  COMPARISON:            '#4ea8de',
  GROWTH_HYPE:           'var(--green)',
  CRITICISM:             '#e05c5c',
  SPAM_IRRELEVANT:       '#3a4a56',
}

const CATEGORY_SHORT = {
  EMOTIONAL_REACTION:    'EMOTION',
  IDENTITY_RELATABILITY: 'IDENTITY',
  DISCOVERY:             'DISCOVERY',
  SHARE_RECOMMENDATION:  'SHARE',
  LYRIC_QUOTATION:       'LYRIC',
  COMPARISON:            'COMPARE',
  GROWTH_HYPE:           'HYPE',
  CRITICISM:             'CRITIQUE',
  SPAM_IRRELEVANT:       'SPAM',
}

function CategoryBadge({ category }) {
  const color = CATEGORY_COLORS[category] ?? 'var(--text)'
  const label = CATEGORY_SHORT[category] ?? category
  return (
    <span style={{
      fontFamily: 'var(--mono)', fontSize: 8, fontWeight: 700, color,
      border: `1px solid ${color}`, borderRadius: 2, padding: '2px 5px',
      letterSpacing: '0.04em', opacity: 0.9,
    }}>
      {label}
    </span>
  )
}

function SentimentDot({ sentiment }) {
  const colors = { positive: 'var(--green)', negative: '#e05c5c', neutral: 'var(--text)', mixed: '#e8b06a' }
  return (
    <span style={{
      display: 'inline-block', width: 6, height: 6, borderRadius: '50%',
      background: colors[sentiment] ?? 'var(--text)', marginRight: 4,
    }} />
  )
}

// ── Report card (expandable) ──────────────────────────────────────────────────

function ReportCard({ report }) {
  const r = report.report_json ?? {}
  if (!r.headline) return null

  return (
    <div style={{ marginTop: 16, borderTop: '1px solid #1e2a35', paddingTop: 16 }}>
      {/* Top insight */}
      {r.topInsight && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--cyan)', opacity: 0.7, marginBottom: 6, letterSpacing: '0.08em' }}>
            TOP INSIGHT
          </div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-h)', lineHeight: 1.6 }}>
            {r.topInsight}
          </div>
        </div>
      )}

      <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
        {/* Song performance */}
        {r.songPerformance && (
          <div style={{ background: '#060f17', borderRadius: 4, padding: 12 }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--green)', opacity: 0.7, marginBottom: 6, letterSpacing: '0.08em' }}>
              SONG PERFORMANCE
            </div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.6 }}>
              {r.songPerformance}
            </div>
          </div>
        )}

        {/* Audience moment */}
        {r.audienceMoment && (
          <div style={{ background: '#060f17', borderRadius: 4, padding: 12 }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: '#c77dff', opacity: 0.7, marginBottom: 6, letterSpacing: '0.08em' }}>
              AUDIENCE MOMENT
            </div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.6 }}>
              {r.audienceMoment}
            </div>
          </div>
        )}
      </div>

      {/* Action items */}
      {r.actionItems?.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.4, marginBottom: 8, letterSpacing: '0.08em' }}>
            ACTION ITEMS
          </div>
          {r.actionItems.map((item, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green)', minWidth: 18 }}>
                {i + 1}.
              </span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.5 }}>
                {item}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Critical flag */}
      {r.criticalFlag && (
        <div style={{ background: '#1a0b0b', border: '1px solid #e05c5c', borderRadius: 4, padding: 12, marginBottom: 14 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: '#e05c5c', marginBottom: 6, letterSpacing: '0.08em' }}>
            ⚠ CRITICAL FLAG
          </div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c', opacity: 0.9, lineHeight: 1.5 }}>
            {r.criticalFlag}
          </div>
        </div>
      )}

      {/* Weekly narrative */}
      {r.weeklyNarrative && (
        <div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.4, marginBottom: 8, letterSpacing: '0.08em' }}>
            INTELLIGENCE BRIEF
          </div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.8, opacity: 0.85 }}>
            {r.weeklyNarrative}
          </div>
        </div>
      )}

      {/* Stats mini-summary */}
      {r.stats && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #1e2a35', display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.35 }}>
            {r.stats.totalComments} comments
          </span>
          {Object.entries(r.stats.byPlatform ?? {}).map(([p, n]) => (
            <span key={p} style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.35 }}>
              {p}: {n}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function CommentsPage() {
  // Ingest platform selector
  const [ingestPlatform, setIngestPlatform] = useState('youtube') // 'youtube' | 'tiktok' | 'twitter' | 'instagram'

  // YouTube state
  const [ytLimit,        setYtLimit]        = useState(200)
  const [ytDiscovered,   setYtDiscovered]   = useState(null)    // videos from discover step
  const [ytVideoIdsInput, setYtVideoIdsInput] = useState('')    // manual override

  // TikTok state
  const [tikQuery,  setTikQuery]  = useState('')
  const [tikLimit,  setTikLimit]  = useState(50)

  // Phase 1 state
  const [platformFilter, setPlatformFilter] = useState('')
  const [songFilter,     setSongFilter]     = useState('')

  // Phase 2 state
  const [catFilter,      setCatFilter]      = useState('')
  const [sentFilter,     setSentFilter]     = useState('')
  const [classTab,       setClassTab]       = useState('table') // 'table' | 'insights'

  // Phase 3 state
  const [expandedReport, setExpandedReport] = useState(null)

  const { result: tikResult, running: tikRunning, error: tikErr, ingest: tikIngest } = useIngestTikTok()

  const { result: ytDiscoverResult, running: ytDiscovering, error: ytDiscoverErr, discover: ytDiscover } = useYouTubeDiscover()
  const { result: ytCommentsResult, running: ytFetchingComments, error: ytCommentsErr, ingest: ytIngestComments } = useYouTubeIngestComments()
  const { result: ytFullRunResult,  running: ytFullRunning,      error: ytFullRunErr,  run: ytFullRun } = useYouTubeFullRun()

  const { stats,    loading: sLoad, error: sErr, refetch: refetchStats }      = useCommentStats()
  const { insights, loading: iLoad, error: iErr, refetch: refetchInsights }   = useCommentInsights()
  const { result: classifyResult, running, error: classifyErr, run: classify } = useClassifyRun()
  const { reports,  loading: rLoad, error: rErr, refetch: refetchReports }    = useReports()
  const { report: newReport, running: generating, error: genErr, generate }   = useGenerateReport()
  const { alerts,   loading: aLoad, error: aErr, refetch: refetchAlerts }     = useAlerts()
  const { result: scanResult, running: scanning, error: scanErr, scan }       = useScanAlerts()

  const rawFilters = { platform: platformFilter || undefined, song: songFilter || undefined, limit: 200 }
  const { comments:     rawComments,   loading: cLoad, error: cErr,  refetch: refetchRaw }        = useRawComments(rawFilters)

  const classFilters = { category: catFilter || undefined, sentiment: sentFilter || undefined, limit: 200 }
  const { comments:     classifiedComments, loading: clLoad, error: clErr, refetch: refetchClassified } = useClassifiedComments(classFilters)

  function refetchAll() {
    refetchStats()
    refetchInsights()
    refetchRaw()
    refetchClassified()
    refetchReports()
    refetchAlerts()
  }

  const total     = stats?.totalRaw ?? 0
  const platforms = stats ? Object.keys(stats.byPlatform).sort() : []
  const songs     = stats ? Object.keys(stats.bySong).sort()     : []

  return (
    <div>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2>COMMENT INTELLIGENCE</h2>
          <p>Social signal ingestion, AI classification, and audience insights</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button
            className="btn btn-cyan"
            onClick={() => classify(50)}
            disabled={running}
            style={{ opacity: running ? 0.5 : 1 }}
          >
            {running ? 'classifying...' : '▶ classify now'}
          </button>
          <button className="btn" onClick={refetchAll}>↻ refresh</button>
        </div>
      </div>

      {/* Classify result banner */}
      {classifyResult && !running && (
        <div style={{
          marginBottom: 16, padding: '10px 14px', borderRadius: 4,
          background: '#0b1f0e', border: '1px solid var(--green)',
          fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--green)',
          display: 'flex', gap: 20,
        }}>
          <span>classified: {classifyResult.classified}</span>
          <span style={{ opacity: 0.6 }}>processed: {classifyResult.processed}</span>
          {classifyResult.failed > 0 && <span style={{ color: '#e05c5c' }}>flagged for review: {classifyResult.failed}</span>}
        </div>
      )}
      {classifyErr && (
        <div className="state-box" style={{ marginBottom: 16 }}>
          <span className="error">Classify error: {classifyErr}</span>
        </div>
      )}

      {/* ── Multi-Platform Signal Ingest ──────────────────────────────────── */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="section-title" style={{ marginBottom: 14 }}>
          <span className="section-title-accent">◈</span> Signal Ingest
        </div>

        {/* Platform selector tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 18, flexWrap: 'wrap' }}>
          {[
            { key: 'youtube',   label: 'YouTube',   color: '#e05c5c', active: true  },
            { key: 'tiktok',    label: 'TikTok',    color: 'var(--cyan)', active: true  },
            { key: 'twitter',   label: 'Twitter/X', color: '#4ea8de', active: false },
            { key: 'instagram', label: 'Instagram', color: '#c77dff', active: false },
          ].map(p => (
            <button
              key={p.key}
              onClick={() => p.active && setIngestPlatform(p.key)}
              style={{
                fontFamily: 'var(--mono)', fontSize: 10, fontWeight: 700,
                padding: '5px 12px', borderRadius: 3, cursor: p.active ? 'pointer' : 'default',
                border: `1px solid ${ingestPlatform === p.key ? p.color : '#1e2a35'}`,
                background: ingestPlatform === p.key ? `${p.color}18` : 'transparent',
                color: ingestPlatform === p.key ? p.color : (p.active ? 'var(--text)' : '#2a3a46'),
                letterSpacing: '0.05em',
                position: 'relative',
              }}
            >
              {p.label}
              {!p.active && (
                <span style={{
                  marginLeft: 6, fontSize: 8, opacity: 0.6,
                  color: '#3a5060', fontWeight: 400,
                }}>
                  soon
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── YouTube Panel ─────────────────────────────────────── */}
        {ingestPlatform === 'youtube' && (
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={ytLimit}
                onChange={e => setYtLimit(Number(e.target.value))}
                style={{
                  background: '#060f17', border: '1px solid #1e2a35', borderRadius: 4,
                  color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11, padding: '7px 10px',
                }}
              >
                <option value={50}>50 comments</option>
                <option value={100}>100 comments</option>
                <option value={200}>200 comments</option>
                <option value={500}>500 comments</option>
              </select>

              {/* Step 1: Discover */}
              <button
                className="btn"
                onClick={() => ytDiscover(null, 10)}
                disabled={ytDiscovering}
                style={{ opacity: ytDiscovering ? 0.5 : 1, borderColor: '#e05c5c', color: '#e05c5c' }}
              >
                {ytDiscovering ? 'discovering...' : '⬡ discover videos'}
              </button>

              {/* Step 2: Fetch comments from discovered videos */}
              {(ytDiscoverResult?.videos?.length > 0 || ytFullRunResult?.videos?.length > 0) && (
                <button
                  className="btn"
                  onClick={() => {
                    const vids = (ytDiscoverResult?.videos ?? ytFullRunResult?.videos ?? []).map(v => v.videoId)
                    ytIngestComments(vids, ytLimit, 'PRIESST')
                  }}
                  disabled={ytFetchingComments}
                  style={{ opacity: ytFetchingComments ? 0.5 : 1, borderColor: '#e8b06a', color: '#e8b06a' }}
                >
                  {ytFetchingComments ? 'fetching...' : `▶ fetch comments (${(ytDiscoverResult?.videos ?? ytFullRunResult?.videos ?? []).length} videos)`}
                </button>
              )}

              {/* Full run */}
              <button
                className="btn btn-cyan"
                onClick={() => ytFullRun(ytLimit, 10)}
                disabled={ytFullRunning}
                style={{ opacity: ytFullRunning ? 0.5 : 1 }}
              >
                {ytFullRunning ? 'running...' : '▶▶ full run'}
              </button>
            </div>

            {/* Manual video IDs override */}
            <div style={{ marginBottom: 10 }}>
              <input
                type="text"
                placeholder="or paste video IDs manually (comma-separated) e.g. dQw4w9WgXcQ,..."
                value={ytVideoIdsInput}
                onChange={e => setYtVideoIdsInput(e.target.value)}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#060f17', border: '1px solid #1e2a35', borderRadius: 4,
                  color: 'var(--text-h)', fontFamily: 'var(--mono)', fontSize: 11,
                  padding: '7px 10px',
                }}
              />
              {ytVideoIdsInput.trim() && (
                <button
                  className="btn"
                  onClick={() => {
                    const ids = ytVideoIdsInput.split(',').map(s => s.trim()).filter(Boolean)
                    ytIngestComments(ids, ytLimit, 'PRIESST')
                  }}
                  disabled={ytFetchingComments}
                  style={{ marginTop: 6, opacity: ytFetchingComments ? 0.5 : 1 }}
                >
                  {ytFetchingComments ? 'fetching...' : `▶ fetch from ${ytVideoIdsInput.split(',').filter(s => s.trim()).length} video(s)`}
                </button>
              )}
            </div>

            {/* Errors */}
            {ytDiscoverErr && (
              <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c', lineHeight: 1.5 }}>
                Discover error: {ytDiscoverErr}
              </div>
            )}
            {ytCommentsErr && (
              <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c', lineHeight: 1.5 }}>
                Comments error: {ytCommentsErr}
              </div>
            )}
            {ytFullRunErr && (
              <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c', lineHeight: 1.5 }}>
                Full run error: {ytFullRunErr}
              </div>
            )}

            {/* Discover result */}
            {ytDiscoverResult && !ytDiscovering && (
              <div style={{
                marginTop: 10, padding: '10px 14px', borderRadius: 4,
                background: '#0b1220', border: '1px solid #e05c5c44',
                fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c',
              }}>
                <div style={{ marginBottom: 6, fontWeight: 700 }}>
                  discovered {ytDiscoverResult.count} video(s)
                </div>
                {ytDiscoverResult.videos?.slice(0, 5).map(v => (
                  <div key={v.videoId} style={{ marginBottom: 4, opacity: 0.8, fontSize: 10 }}>
                    <span style={{ color: 'var(--text)', marginRight: 8 }}>{v.videoId}</span>
                    <span style={{ opacity: 0.7 }}>{v.title?.slice(0, 60)}</span>
                  </div>
                ))}
                {ytDiscoverResult.count > 5 && (
                  <div style={{ opacity: 0.4, fontSize: 10 }}>+{ytDiscoverResult.count - 5} more</div>
                )}
              </div>
            )}

            {/* Comments ingest result */}
            {ytCommentsResult && !ytFetchingComments && (
              <div style={{
                marginTop: 10, padding: '10px 14px', borderRadius: 4,
                background: '#0b1f0e', border: '1px solid var(--green)',
                fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--green)',
                display: 'flex', gap: 20, flexWrap: 'wrap',
              }}>
                <span>scraped: {ytCommentsResult.scraped}</span>
                <span>imported: {ytCommentsResult.imported}</span>
                <span style={{ opacity: 0.7 }}>skipped (dupes): {ytCommentsResult.skipped}</span>
                <span style={{ opacity: 0.6 }}>batch: {ytCommentsResult.batchId}</span>
              </div>
            )}

            {/* Full run result */}
            {ytFullRunResult && !ytFullRunning && (
              <div style={{
                marginTop: 10, padding: '10px 14px', borderRadius: 4,
                background: '#0b1f0e', border: '1px solid var(--green)',
                fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--green)',
                display: 'flex', gap: 20, flexWrap: 'wrap',
              }}>
                <span>videos: {ytFullRunResult.videoCount}</span>
                <span>scraped: {ytFullRunResult.scraped}</span>
                <span>imported: {ytFullRunResult.imported}</span>
                <span style={{ opacity: 0.7 }}>skipped (dupes): {ytFullRunResult.skipped}</span>
                <span style={{ opacity: 0.6 }}>batch: {ytFullRunResult.batchId}</span>
              </div>
            )}

            <div style={{ marginTop: 10, fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, lineHeight: 1.6 }}>
              Searches YouTube Data API v3 for PRIESST videos (uploads, lyrics, reactions, reposts)
              then ingests comments into the raw store for AI classification.
              Requires YOUTUBE_API_KEY in backend/.env.
            </div>
          </div>
        )}

        {/* ── TikTok Panel ──────────────────────────────────────── */}
        {ingestPlatform === 'tiktok' && (
          <div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="search query or hashtag, e.g. KURIMA"
                value={tikQuery}
                onChange={e => setTikQuery(e.target.value)}
                style={{
                  flex: 1, minWidth: 200,
                  background: '#060f17', border: '1px solid #1e2a35', borderRadius: 4,
                  color: 'var(--text-h)', fontFamily: 'var(--mono)', fontSize: 12,
                  padding: '7px 10px',
                }}
                onKeyDown={e => { if (e.key === 'Enter' && tikQuery.trim() && !tikRunning) tikIngest(tikQuery.trim(), tikLimit) }}
              />
              <select
                value={tikLimit}
                onChange={e => setTikLimit(Number(e.target.value))}
                style={{
                  background: '#060f17', border: '1px solid #1e2a35', borderRadius: 4,
                  color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11, padding: '7px 10px',
                }}
              >
                <option value={25}>25 comments</option>
                <option value={50}>50 comments</option>
                <option value={100}>100 comments</option>
                <option value={200}>200 comments</option>
              </select>
              <button
                className="btn btn-cyan"
                onClick={() => tikIngest(tikQuery.trim(), tikLimit)}
                disabled={tikRunning || !tikQuery.trim()}
                style={{ opacity: tikRunning || !tikQuery.trim() ? 0.4 : 1 }}
              >
                {tikRunning ? 'scraping...' : '▶ ingest tiktok'}
              </button>
            </div>

            {tikErr && (
              <div style={{ marginTop: 10, fontFamily: 'var(--mono)', fontSize: 11, color: '#e05c5c', lineHeight: 1.5 }}>
                Error: {tikErr}
              </div>
            )}

            {tikResult && (
              <div style={{
                marginTop: 12, padding: '10px 14px', borderRadius: 4,
                background: '#0b1f0e', border: '1px solid var(--green)',
                fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--green)',
                display: 'flex', gap: 20, flexWrap: 'wrap',
              }}>
                <span>scraped: {tikResult.scraped}</span>
                <span>imported: {tikResult.imported}</span>
                <span style={{ opacity: 0.7 }}>skipped (dupes): {tikResult.skipped}</span>
                <span style={{ opacity: 0.6 }}>batch: {tikResult.batchId}</span>
              </div>
            )}

            <div style={{ marginTop: 10, fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, lineHeight: 1.6 }}>
              Searches TikTok via Apify and ingests comments into the raw store for AI classification.
              Try queries like "KURIMA", "11:11", "#priesst", or "akonuche".
            </div>
          </div>
        )}

        {/* ── Twitter/Instagram coming next ─────────────────────── */}
        {(ingestPlatform === 'twitter' || ingestPlatform === 'instagram') && (
          <div style={{
            padding: '24px 16px', textAlign: 'center',
            fontFamily: 'var(--mono)', color: 'var(--text)', opacity: 0.35,
          }}>
            <div style={{ fontSize: 13, marginBottom: 8 }}>
              {ingestPlatform === 'twitter' ? 'Twitter/X' : 'Instagram'} ingestion — coming next
            </div>
            <div style={{ fontSize: 10, lineHeight: 1.7 }}>
              Provider stub ready in providers/{ingestPlatform}.provider.ts
            </div>
          </div>
        )}
      </div>

      {/* ── Stats ──────────────────────────────────────────────────────────── */}
      {sLoad && <div className="state-box"><span className="loading">loading stats...</span></div>}
      {sErr  && <div className="state-box"><span className="error">ERROR: {sErr}</span></div>}

      {!sLoad && !sErr && stats && (
        <>
          <div className="grid-3" style={{ marginBottom: 24 }}>
            <div className="stat-card">
              <span className="stat-label">Total Raw</span>
              <span className="stat-value">{stats.totalRaw}</span>
              <span className="stat-sub">comments ingested</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Classified</span>
              <span className="stat-value cyan">{stats.processedCount}</span>
              <span className="stat-sub">AI processed</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Pending</span>
              <span className="stat-value">{stats.unprocessedCount}</span>
              <span className="stat-sub">awaiting classification</span>
            </div>
          </div>

          {(Object.keys(stats.byPlatform).length > 0 || Object.keys(stats.bySong).length > 0) && (
            <div className="grid-2" style={{ gap: 14, marginBottom: 24 }}>
              {Object.keys(stats.byPlatform).length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 14 }}>
                    <span className="section-title-accent">◈</span> By Platform
                  </div>
                  {Object.entries(stats.byPlatform).sort(([, a], [, b]) => b - a).map(([p, count]) => (
                    <BreakdownBar key={p} label={p} count={count} total={total} color="var(--cyan)" />
                  ))}
                </div>
              )}
              {Object.keys(stats.bySong).length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 14 }}>
                    <span className="section-title-accent">◈</span> By Song Mentioned
                  </div>
                  {Object.entries(stats.bySong).sort(([, a], [, b]) => b - a).map(([song, count]) => (
                    <BreakdownBar key={song} label={song} count={count} total={total} color="var(--green)" />
                  ))}
                </div>
              )}
            </div>
          )}

          {stats.totalRaw === 0 && (
            <div className="state-box" style={{ marginBottom: 24 }}>
              <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                no comments yet — POST to /api/comments/import to ingest your first batch
              </span>
            </div>
          )}
        </>
      )}

      {/* ── AI Insights ────────────────────────────────────────────────────── */}
      <div style={{ marginTop: 8, marginBottom: 32 }}>
        <div className="section-title" style={{ marginBottom: 14 }}>
          <span className="section-title-accent">◈</span> AI INSIGHTS
        </div>

        {iLoad && <div className="state-box"><span className="loading">computing insights...</span></div>}
        {iErr  && <div className="state-box"><span className="error">ERROR: {iErr}</span></div>}

        {!iLoad && insights && insights.totalClassified === 0 && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              no classified comments yet — click "classify now" to run the AI
            </span>
          </div>
        )}

        {!iLoad && insights && insights.totalClassified > 0 && (
          <>
            {/* Quick stats */}
            <div className="grid-3" style={{ marginBottom: 16 }}>
              <div className="stat-card">
                <span className="stat-label">Total Classified</span>
                <span className="stat-value">{insights.totalClassified}</span>
                <span className="stat-sub">AI-analyzed comments</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Hype</span>
                <span className="stat-value cyan">{insights.hypeCount}</span>
                <span className="stat-sub">growth signal comments</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Criticism</span>
                <span className="stat-value" style={{ color: insights.criticismCount > 0 ? '#e05c5c' : 'var(--text-h)' }}>
                  {insights.criticismCount}
                </span>
                <span className="stat-sub">negative feedback</span>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 14, marginBottom: 16 }}>
              {/* Category breakdown */}
              {insights.topCategories.length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 14 }}>
                    <span className="section-title-accent">◈</span> Comment Categories
                  </div>
                  {insights.topCategories.map(({ category, count, percentage }) => (
                    <div key={category} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{
                        fontFamily: 'var(--mono)', fontSize: 9, minWidth: 80,
                        color: CATEGORY_COLORS[category] ?? 'var(--text)', letterSpacing: '0.03em',
                      }}>
                        {CATEGORY_SHORT[category] ?? category}
                      </span>
                      <div style={{ flex: 1, height: 4, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{
                          width: `${percentage}%`, height: '100%',
                          background: CATEGORY_COLORS[category] ?? 'var(--text)',
                          borderRadius: 2, transition: 'width 0.3s',
                        }} />
                      </div>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', minWidth: 40, textAlign: 'right', opacity: 0.7 }}>
                        {count} <span style={{ opacity: 0.4 }}>({percentage}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Audience signals */}
              {insights.topAudienceSignals.length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 14 }}>
                    <span className="section-title-accent">◈</span> Audience Signals
                  </div>
                  {insights.topAudienceSignals.map(({ signal, count }) => (
                    <div key={signal} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', flex: 1 }}>
                        {signal}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, color: 'var(--cyan)', minWidth: 20, textAlign: 'right' }}>
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top lyrics */}
            {insights.topQuotedLyrics.length > 0 && (
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="section-title" style={{ marginBottom: 12 }}>
                  <span className="section-title-accent">◈</span> Top Quoted Lyrics
                </div>
                {insights.topQuotedLyrics.map(({ lyric, count }, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10,
                    paddingBottom: 10, borderBottom: i < insights.topQuotedLyrics.length - 1 ? '1px solid #1e2a35' : 'none',
                  }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.3, minWidth: 16, paddingTop: 2 }}>
                      #{i + 1}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-h)', flex: 1, fontStyle: 'italic', lineHeight: 1.5 }}>
                      "{lyric}"
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--green)', fontWeight: 600, minWidth: 30, textAlign: 'right' }}>
                      ×{count}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Discovery platforms + songs grid */}
            {(insights.topDiscoveryPlatforms.length > 0 || insights.topSongsMentioned.length > 0) && (
              <div className="grid-2" style={{ gap: 14 }}>
                {insights.topDiscoveryPlatforms.length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> Discovery Platforms
                    </div>
                    {insights.topDiscoveryPlatforms.map(({ platform, count }) => (
                      <div key={platform} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <PlatformBadge platform={platform} />
                        <div style={{ flex: 1, height: 4, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{
                            width: `${Math.max(10, (count / (insights.topDiscoveryPlatforms[0]?.count || 1)) * 100)}%`,
                            height: '100%', background: 'var(--cyan)', borderRadius: 2,
                          }} />
                        </div>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', minWidth: 20, textAlign: 'right' }}>{count}</span>
                      </div>
                    ))}
                  </div>
                )}
                {insights.topSongsMentioned.length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> Songs Mentioned
                    </div>
                    {insights.topSongsMentioned.map(({ song, count }) => (
                      <div key={song} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <span className="tag tag-green" style={{ minWidth: 80, textAlign: 'center', fontSize: 9 }}>{song}</span>
                        <div style={{ flex: 1, height: 4, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{
                            width: `${Math.max(10, (count / (insights.topSongsMentioned[0]?.count || 1)) * 100)}%`,
                            height: '100%', background: 'var(--green)', borderRadius: 2,
                          }} />
                        </div>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', minWidth: 20, textAlign: 'right' }}>{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Classified comments table ───────────────────────────────────────── */}
      <div style={{ marginTop: 32, marginBottom: 32 }}>
        <div className="section-title" style={{ marginBottom: 14 }}>
          <span className="section-title-accent">◈</span> CLASSIFIED COMMENTS
        </div>

        {/* Filter bar */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{
            background: '#0d1b24', border: '1px solid #1e2a35', color: 'var(--text)',
            fontFamily: 'var(--mono)', fontSize: 11, padding: '6px 10px', borderRadius: 4, cursor: 'pointer',
          }}>
            <option value="">all categories</option>
            {['EMOTIONAL_REACTION','IDENTITY_RELATABILITY','DISCOVERY','SHARE_RECOMMENDATION',
              'LYRIC_QUOTATION','COMPARISON','GROWTH_HYPE','CRITICISM','SPAM_IRRELEVANT'].map(c => (
              <option key={c} value={c}>{CATEGORY_SHORT[c]}</option>
            ))}
          </select>

          <select value={sentFilter} onChange={e => setSentFilter(e.target.value)} style={{
            background: '#0d1b24', border: '1px solid #1e2a35', color: 'var(--text)',
            fontFamily: 'var(--mono)', fontSize: 11, padding: '6px 10px', borderRadius: 4, cursor: 'pointer',
          }}>
            <option value="">all sentiment</option>
            {['positive','negative','neutral','mixed'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {(catFilter || sentFilter) && (
            <button className="btn" style={{ fontSize: 11, padding: '6px 12px' }}
              onClick={() => { setCatFilter(''); setSentFilter('') }}>
              clear
            </button>
          )}

          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.35, alignSelf: 'center', marginLeft: 'auto' }}>
            {classifiedComments.length} result{classifiedComments.length !== 1 ? 's' : ''}
          </span>
        </div>

        {clLoad && <div className="state-box"><span className="loading">loading classified comments...</span></div>}
        {clErr  && <div className="state-box"><span className="error">ERROR: {clErr}</span></div>}

        {!clLoad && !clErr && classifiedComments.length === 0 && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              {catFilter || sentFilter ? 'no classified comments match these filters' : 'no classified comments yet — click "classify now" above'}
            </span>
          </div>
        )}

        {!clLoad && !clErr && classifiedComments.length > 0 && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a35' }}>
                  {['Platform', 'User', 'Category', 'Sentiment', 'Comment', 'Signal', 'Date'].map(h => (
                    <th key={h} style={{
                      fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700, color: 'var(--text)',
                      opacity: 0.4, textTransform: 'uppercase', letterSpacing: '0.08em',
                      padding: '10px 14px', textAlign: 'left',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {classifiedComments.map((c, i) => {
                  const raw = c.comments_raw
                  return (
                    <tr key={c.id} style={{ borderBottom: i < classifiedComments.length - 1 ? '1px solid #111e27' : 'none' }}>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 70 }}>
                        <PlatformBadge platform={raw?.platform} />
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 90 }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text-h)' }}>
                          {raw?.username ? `@${raw.username}` : raw?.display_name ?? '—'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 80 }}>
                        <CategoryBadge category={c.category} />
                        {c.requires_human_review && (
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 8, color: '#e05c5c', marginTop: 3, opacity: 0.7 }}>review</div>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 80 }}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <SentimentDot sentiment={c.sentiment} />
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.7 }}>{c.sentiment}</span>
                        </div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.35, marginTop: 2 }}>{c.intensity}</div>
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', maxWidth: 340 }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.5 }}>
                          {(raw?.comment_text ?? '').length > 160
                            ? raw.comment_text.slice(0, 160) + '…'
                            : raw?.comment_text ?? '—'}
                        </span>
                        {c.quoted_lyric && (
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: '#e8b06a', opacity: 0.8, marginTop: 4, fontStyle: 'italic' }}>
                            "{c.quoted_lyric.slice(0, 80)}"
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 120 }}>
                        {c.audience_signal && (
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--cyan)', marginBottom: 3 }}>{c.audience_signal}</div>
                        )}
                        {c.action_signal && (
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--green)', opacity: 0.8 }}>{c.action_signal}</div>
                        )}
                        {!c.audience_signal && !c.action_signal && (
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, opacity: 0.2 }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 90, whiteSpace: 'nowrap' }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4 }}>
                          {fmtDate(c.classified_at)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Raw comments ───────────────────────────────────────────────────── */}
      <div style={{ marginTop: 8 }}>
        <div className="section-title" style={{ marginBottom: 14 }}>
          <span className="section-title-accent">◈</span> RAW COMMENTS
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <select value={platformFilter} onChange={e => setPlatformFilter(e.target.value)} style={{
            background: '#0d1b24', border: '1px solid #1e2a35', color: 'var(--text)',
            fontFamily: 'var(--mono)', fontSize: 11, padding: '6px 10px', borderRadius: 4, cursor: 'pointer',
          }}>
            <option value="">all platforms</option>
            {platforms.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <select value={songFilter} onChange={e => setSongFilter(e.target.value)} style={{
            background: '#0d1b24', border: '1px solid #1e2a35', color: 'var(--text)',
            fontFamily: 'var(--mono)', fontSize: 11, padding: '6px 10px', borderRadius: 4, cursor: 'pointer',
          }}>
            <option value="">all songs</option>
            {songs.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {(platformFilter || songFilter) && (
            <button className="btn" style={{ fontSize: 11, padding: '6px 12px' }}
              onClick={() => { setPlatformFilter(''); setSongFilter('') }}>
              clear filters
            </button>
          )}

          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.35, alignSelf: 'center', marginLeft: 'auto' }}>
            {rawComments.length} comment{rawComments.length !== 1 ? 's' : ''}
          </span>
        </div>

        {cLoad && <div className="state-box"><span className="loading">loading comments...</span></div>}
        {cErr  && <div className="state-box"><span className="error">ERROR: {cErr}</span></div>}

        {!cLoad && !cErr && rawComments.length === 0 && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              {platformFilter || songFilter ? 'no comments match the current filters' : 'no comments imported yet'}
            </span>
          </div>
        )}

        {!cLoad && !cErr && rawComments.length > 0 && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a35' }}>
                  {['Platform', 'Username', 'Song', 'Comment', 'Likes', 'Status', 'Date'].map(h => (
                    <th key={h} style={{
                      fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700, color: 'var(--text)',
                      opacity: 0.4, textTransform: 'uppercase', letterSpacing: '0.08em',
                      padding: '10px 14px', textAlign: 'left',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rawComments.map((c, i) => (
                  <tr key={c.id} style={{ borderBottom: i < rawComments.length - 1 ? '1px solid #111e27' : 'none' }}>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 80 }}>
                      <PlatformBadge platform={c.platform} />
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 100 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-h)' }}>
                        {c.username ? `@${c.username}` : c.display_name ?? '—'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 80 }}>
                      {c.song_mentioned
                        ? <span className="tag tag-green" style={{ fontSize: 9 }}>{c.song_mentioned}</span>
                        : <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.25 }}>—</span>}
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', maxWidth: 400 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', lineHeight: 1.5 }}>
                        {c.comment_text.length > 200 ? c.comment_text.slice(0, 200) + '…' : c.comment_text}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', textAlign: 'right', minWidth: 50 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', opacity: 0.6 }}>
                        {c.like_count > 0 ? c.like_count.toLocaleString() : '—'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 80 }}>
                      <span style={{
                        fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 600,
                        color: c.processed ? 'var(--green)' : 'var(--text)',
                        opacity: c.processed ? 1 : 0.35,
                      }}>
                        {c.processed ? 'classified' : 'pending'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', verticalAlign: 'top', minWidth: 110, whiteSpace: 'nowrap' }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4 }}>
                        {fmtDate(c.scraped_at)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Viral Alerts ───────────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div className="section-title" style={{ marginBottom: 0 }}>
            <span className="section-title-accent">◈</span> VIRAL ALERTS
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {scanResult && !scanning && (
              <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5, alignSelf: 'center' }}>
                {scanResult.alertsDetected} alert{scanResult.alertsDetected !== 1 ? 's' : ''} in last {scanResult.windowHours}h
              </span>
            )}
            <button
              className="btn btn-cyan"
              onClick={() => scan(24)}
              disabled={scanning}
              style={{ fontSize: 11, opacity: scanning ? 0.5 : 1 }}
            >
              {scanning ? 'scanning...' : '⚡ scan 24h'}
            </button>
            <button
              className="btn"
              onClick={() => scan(72)}
              disabled={scanning}
              style={{ fontSize: 11, opacity: scanning ? 0.5 : 1 }}
            >
              scan 72h
            </button>
          </div>
        </div>

        {scanErr && <div className="state-box" style={{ marginBottom: 12 }}><span className="error">Scan error: {scanErr}</span></div>}
        {aLoad   && <div className="state-box"><span className="loading">loading alerts...</span></div>}
        {aErr    && <div className="state-box"><span className="error">ERROR: {aErr}</span></div>}

        {!aLoad && !aErr && alerts.length === 0 && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              no alerts yet — click "scan 24h" to detect viral signals
            </span>
          </div>
        )}

        {!aLoad && alerts.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {alerts.map(alert => {
              const json  = alert.alert_json ?? {}
              const confColor = { high: 'var(--green)', medium: '#e8b06a', low: '#3a4a56' }[alert.confidence] ?? 'var(--text)'
              const typeColor = {
                LYRIC_SPIKE: '#e8b06a', DISCOVERY_WAVE: 'var(--cyan)',
                EMOTIONAL_STORM: '#c77dff', TAGGING_SURGE: 'var(--green)',
                INFLUENCER_SIGNAL: '#f4d03f', CROSS_PLATFORM_BLEED: '#4ea8de',
                NEGATIVE_SPIKE: '#e05c5c',
              }[alert.alert_type] ?? 'var(--text)'

              return (
                <div key={alert.id} className="card" style={{ borderLeft: `3px solid ${typeColor}` }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: json.description ? 8 : 0 }}>
                    <span style={{
                      fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700, color: typeColor,
                      border: `1px solid ${typeColor}`, borderRadius: 2, padding: '2px 6px',
                      letterSpacing: '0.04em', whiteSpace: 'nowrap', marginTop: 1,
                    }}>
                      {alert.alert_type.replace(/_/g, ' ')}
                    </span>
                    <span style={{
                      fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 700, color: confColor,
                      border: `1px solid ${confColor}`, borderRadius: 2, padding: '2px 6px',
                      opacity: 0.8, marginTop: 1,
                    }}>
                      {alert.confidence}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)', flex: 1 }}>
                      {json.headline || alert.alert_type}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.35, whiteSpace: 'nowrap' }}>
                      {fmtDate(alert.detected_at)}
                    </span>
                  </div>

                  {json.description && (
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', opacity: 0.7, marginBottom: 8, lineHeight: 1.5 }}>
                      {json.description}
                    </div>
                  )}

                  {json.evidence?.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      {json.evidence.slice(0, 3).map((ev, i) => (
                        <div key={i} style={{ fontFamily: 'var(--mono)', fontSize: 10, color: typeColor, opacity: 0.7, marginBottom: 3 }}>
                          › {ev}
                        </div>
                      ))}
                    </div>
                  )}

                  {json.recommendation && (
                    <div style={{
                      fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green)',
                      borderTop: '1px solid #1e2a35', paddingTop: 8, marginTop: 4,
                    }}>
                      ▶ {json.recommendation}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Weekly Reports ─────────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div className="section-title" style={{ marginBottom: 0 }}>
            <span className="section-title-accent">◈</span> WEEKLY REPORTS
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {genErr && <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: '#e05c5c' }}>{genErr}</span>}
            <button
              className="btn btn-cyan"
              onClick={() => { generate(); }}
              disabled={generating}
              style={{ fontSize: 11, opacity: generating ? 0.5 : 1 }}
            >
              {generating ? 'generating...' : '◈ generate report'}
            </button>
          </div>
        </div>

        {rLoad && <div className="state-box"><span className="loading">loading reports...</span></div>}
        {rErr  && <div className="state-box"><span className="error">ERROR: {rErr}</span></div>}

        {/* Show newly generated report inline */}
        {newReport && !generating && (
          <div className="card" style={{ marginBottom: 14, borderLeft: '3px solid var(--green)' }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--green)', marginBottom: 6, letterSpacing: '0.08em' }}>
              NEW REPORT — {newReport.week_start} to {newReport.week_end}
            </div>
            <ReportCard report={newReport} expanded={true} onToggle={() => {}} />
          </div>
        )}

        {!rLoad && !rErr && reports.length === 0 && !newReport && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              no reports yet — click "generate report" to create the first weekly intelligence report
            </span>
          </div>
        )}

        {!rLoad && reports.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reports.map(report => (
              <div key={report.id} className="card">
                <div
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  onClick={() => setExpandedReport(expandedReport === report.id ? null : report.id)}
                >
                  <div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.4, marginBottom: 4, letterSpacing: '0.06em' }}>
                      WEEK {report.week_start} → {report.week_end}
                    </div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 600, color: 'var(--text-h)' }}>
                      {report.report_json?.headline ?? 'Weekly Report'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.3 }}>
                      {fmtDate(report.generated_at)}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text)', opacity: 0.4 }}>
                      {expandedReport === report.id ? '▲' : '▼'}
                    </span>
                  </div>
                </div>

                {expandedReport === report.id && (
                  <ReportCard report={report} expanded={true} onToggle={() => {}} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Import reference ───────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 12 }}>
          <span className="section-title-accent">◈</span> IMPORT ENDPOINT
        </div>
        <div className="card">
          <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5, marginBottom: 8 }}>
            POST /api/comments/import
          </div>
          <pre style={{
            fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--cyan)',
            background: '#060f17', borderRadius: 4, padding: 12,
            overflowX: 'auto', margin: 0, lineHeight: 1.6,
          }}>{`{
  "comments": [
    {
      "platform":       "tiktok",
      "comment_text":   "this song is everything 🔥",
      "username":       "user123",
      "song_mentioned": "KURIMA",
      "like_count":     42
    }
  ]
}`}</pre>
        </div>
      </div>
    </div>
  )
}
