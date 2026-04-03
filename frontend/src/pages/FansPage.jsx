import { useLeadCaptureQueue, useLeadCaptureSummary, useMarkLeadAction } from '../hooks/useLeadCapture'
import { useFanSummary, useFans } from '../hooks/useFans'
import { useNurtureStats } from '../hooks/useNurture'
import { useConversionSummary } from '../hooks/useConversion'
import { useIntelligence } from '../hooks/useIntelligence'
import { useOptimization, useRunOptimization } from '../hooks/useOptimization'
import { useTopFans, useFanSignals, useFanProfiles } from '../hooks/useFanIdentity'

function BreakdownBar({ label, count, total, color = 'var(--green)' }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', minWidth: 100, textTransform: 'capitalize' }}>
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

function fmtStatus(status) {
  if (status === 'sent')    return { label: 'sent',    color: 'var(--green)' }
  if (status === 'failed')  return { label: 'failed',  color: '#e05c5c' }
  if (status === 'skipped') return { label: 'skipped', color: 'var(--text)' }
  return { label: status, color: 'var(--text)' }
}

function fanLabel(log) {
  const f = log.fans
  if (!f) return `fan_${log.fan_id?.slice(0, 6) ?? '?'}`
  if (f.first_name) return f.first_name + (f.last_name ? ' ' + f.last_name : '')
  if (f.username)   return '@' + f.username
  return `fan_${log.fan_id?.slice(0, 6) ?? '?'}`
}

export function FansPage() {
  const { summary, loading: sLoad, error: sErr, refetch } = useFanSummary()
  const { fans,    loading: fLoad, error: fErr }           = useFans()
  const { data: nurtureData, loading: nLoad }              = useNurtureStats()
  const { summary: conv,     loading: cLoad }              = useConversionSummary()
  const { insights,          loading: iLoad }              = useIntelligence()
  const { recommendation, variants, loading: oLoad }      = useOptimization()
  const { result: optResult, running, run: runOptimization } = useRunOptimization()
  const { fans: topFans,     loading: tfLoad }             = useTopFans(10)
  const { signals,           loading: sigLoad }            = useFanSignals(30)
  const { profiles,          loading: prLoad }             = useFanProfiles()
  const { summary: lcSummary, loading: lcSumLoad, refetch: lcSumRefetch } = useLeadCaptureSummary()
  const { queue: lcQueue,     loading: lcQLoad,   refetch: lcQRefetch }   = useLeadCaptureQueue('pending')
  const { markAs, acting }                                                 = useMarkLeadAction()

  const total = summary?.totalFans ?? 0

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2>FANS</h2>
          <p>Captured audience — Telegram circle and CTA entries</p>
        </div>
        <button className="btn btn-cyan" onClick={refetch} style={{ marginTop: 4 }}>↻ refresh</button>
      </div>

      {sLoad && <div className="state-box"><span className="loading">loading fan data...</span></div>}
      {sErr  && <div className="state-box"><span className="error">ERROR: {sErr}</span></div>}

      {!sLoad && !sErr && summary && (
        <>
          {/* Top stat */}
          <div className="grid-3" style={{ marginBottom: 24 }}>
            <div className="stat-card">
              <span className="stat-label">Total Fans</span>
              <span className="stat-value">{total}</span>
              <span className="stat-sub">captured audience</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Platforms</span>
              <span className="stat-value cyan">{Object.keys(summary.byPlatform).length}</span>
              <span className="stat-sub">capture sources</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Keywords</span>
              <span className="stat-value">{Object.keys(summary.byKeyword).length}</span>
              <span className="stat-sub">unique entry points</span>
            </div>
          </div>

          <div className="grid-2" style={{ gap: 14, marginBottom: 24 }}>
            {/* By platform */}
            {Object.keys(summary.byPlatform).length > 0 && (
              <div className="card">
                <div className="section-title" style={{ marginBottom: 14 }}>
                  <span className="section-title-accent">◈</span> By Platform
                </div>
                {Object.entries(summary.byPlatform)
                  .sort(([, a], [, b]) => b - a)
                  .map(([platform, count]) => (
                    <BreakdownBar key={platform} label={platform} count={count} total={total} color="var(--cyan)" />
                  ))}
              </div>
            )}

            {/* By keyword */}
            {Object.keys(summary.byKeyword).length > 0 && (
              <div className="card">
                <div className="section-title" style={{ marginBottom: 14 }}>
                  <span className="section-title-accent">◈</span> By Entry Keyword
                </div>
                {Object.entries(summary.byKeyword)
                  .sort(([, a], [, b]) => b - a)
                  .map(([kw, count]) => (
                    <BreakdownBar key={kw} label={kw} count={count} total={total} color="var(--green)" />
                  ))}
              </div>
            )}
          </div>

          {/* By emotional angle */}
          {Object.keys(summary.byEmotionalAngle).length > 0 && (
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="section-title" style={{ marginBottom: 14 }}>
                <span className="section-title-accent">◈</span> By Emotional Angle
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0 24px' }}>
                {Object.entries(summary.byEmotionalAngle)
                  .sort(([, a], [, b]) => b - a)
                  .map(([angle, count]) => (
                    <BreakdownBar key={angle} label={angle} count={count} total={total} color="var(--cyan)" />
                  ))}
              </div>
            </div>
          )}

          {total === 0 && (
            <div className="state-box">
              <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                no fans captured yet — share content with Telegram capture CTAs to start
              </span>
            </div>
          )}
        </>
      )}

      {/* Fan list */}
      {!fLoad && !fErr && fans.length > 0 && (
        <div>
          <div className="section-title" style={{ marginBottom: 12 }}>
            <span className="section-title-accent">◈</span> Recent Fans
            <span className="section-count">{fans.length}</span>
          </div>
          {fans.map((fan, i) => (
            <div key={fan.id ?? i} className="post-card" style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 600, color: 'var(--text-h)' }}>
                  {fan.first_name
                    ? `${fan.first_name}${fan.last_name ? ' ' + fan.last_name : ''}`
                    : fan.username ? `@${fan.username}` : 'Anonymous'}
                </span>
                {fan.username && fan.first_name && (
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4 }}>
                    @{fan.username}
                  </span>
                )}
                {fan.source_platform && <span className="tag tag-cyan">{fan.source_platform}</span>}
                {fan.entry_keyword   && <span className="tag tag-green">{fan.entry_keyword}</span>}
                {fan.emotional_angle && <span className="tag tag-dim">{fan.emotional_angle}</span>}
                <span className="post-time" style={{ marginLeft: 'auto' }}>{fmtDate(fan.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Supabase not configured notice */}
      {!sLoad && sErr?.includes('503') && (
        <div className="card" style={{ marginTop: 16, opacity: 0.6 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--cyan)', marginBottom: 6 }}>SETUP REQUIRED</div>
          <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.6 }}>
            Add <code style={{ background: '#1e2a35', padding: '1px 5px', borderRadius: 3, fontSize: 11 }}>SUPABASE_URL</code> and{' '}
            <code style={{ background: '#1e2a35', padding: '1px 5px', borderRadius: 3, fontSize: 11 }}>SUPABASE_SERVICE_ROLE_KEY</code> to your .env file,
            then run the SQL migration in Supabase to enable fan capture.
          </div>
        </div>
      )}

      {/* ── Nurture Engine ─────────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>
          <span className="section-title-accent">◈</span> NURTURE ENGINE
        </div>

        {nLoad && (
          <div className="state-box"><span className="loading">loading nurture data...</span></div>
        )}

        {!nLoad && nurtureData && (
          <>
            {/* Stats row */}
            <div className="grid-3" style={{ marginBottom: 16 }}>
              <div className="stat-card">
                <span className="stat-label">Messages Sent</span>
                <span className="stat-value cyan">{nurtureData.stats.totalSent ?? 0}</span>
                <span className="stat-sub">across all sequences</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Active Sequences</span>
                <span className="stat-value">{Object.keys(nurtureData.stats.bySequence ?? {}).length}</span>
                <span className="stat-sub">keywords triggered</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Recent Logs</span>
                <span className="stat-value">{nurtureData.logs.length}</span>
                <span className="stat-sub">last 20 entries</span>
              </div>
            </div>

            {/* Sequence breakdown */}
            {Object.keys(nurtureData.stats.bySequence ?? {}).length > 0 && (
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="section-title" style={{ marginBottom: 12 }}>
                  <span className="section-title-accent">◈</span> By Sequence
                </div>
                {Object.entries(nurtureData.stats.bySequence)
                  .sort(([, a], [, b]) => b - a)
                  .map(([seq, count]) => (
                    <BreakdownBar
                      key={seq}
                      label={seq}
                      count={count}
                      total={nurtureData.stats.totalSent}
                      color="var(--cyan)"
                    />
                  ))}
              </div>
            )}

            {/* Recent activity */}
            {nurtureData.logs.length > 0 && (
              <div>
                <div className="section-title" style={{ marginBottom: 10 }}>
                  <span className="section-title-accent">◈</span> Recent Activity
                  <span className="section-count">{nurtureData.logs.length}</span>
                </div>
                {nurtureData.logs.map((log, i) => {
                  const st = fmtStatus(log.status)
                  return (
                    <div key={log.id ?? i} className="post-card" style={{ marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)' }}>
                          {fanLabel(log)}
                        </span>
                        <span className="tag tag-green">{log.sequence_key}</span>
                        <span className="tag tag-dim">{log.step_key}</span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: st.color, fontWeight: 600 }}>
                          {st.label}
                        </span>
                        <span className="post-time" style={{ marginLeft: 'auto' }}>{fmtDate(log.delivered_at)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {nurtureData.logs.length === 0 && (
              <div className="state-box">
                <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                  no nurture messages sent yet — capture a fan via Telegram to trigger the first sequence
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Conversion + Stream Attribution ──────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>
          <span className="section-title-accent">◈</span> CONVERSION + STREAM ATTRIBUTION
        </div>

        {cLoad && (
          <div className="state-box"><span className="loading">loading conversion data...</span></div>
        )}

        {!cLoad && conv && (
          <>
            {/* Top stats */}
            <div className="grid-3" style={{ marginBottom: 16 }}>
              <div className="stat-card">
                <span className="stat-label">Stream Events</span>
                <span className="stat-value cyan">{conv.totalEvents}</span>
                <span className="stat-sub">tracked link clicks</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Platforms Hit</span>
                <span className="stat-value">{Object.keys(conv.byDestination).length}</span>
                <span className="stat-sub">destination platforms</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Top Keyword</span>
                <span className="stat-value" style={{ fontSize: 16 }}>
                  {Object.entries(conv.byKeyword).sort(([,a],[,b]) => b-a)[0]?.[0] ?? '—'}
                </span>
                <span className="stat-sub">highest converting entry</span>
              </div>
            </div>

            {conv.totalEvents > 0 && (
              <div className="grid-2" style={{ gap: 14, marginBottom: 16 }}>
                {/* By destination */}
                {Object.keys(conv.byDestination).length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> By Platform
                    </div>
                    {Object.entries(conv.byDestination)
                      .sort(([,a],[,b]) => b-a)
                      .map(([dest, count]) => (
                        <BreakdownBar key={dest} label={dest.replace('_', ' ')} count={count} total={conv.totalEvents} color="var(--cyan)" />
                      ))}
                  </div>
                )}

                {/* By song */}
                {Object.keys(conv.bySong).length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> By Song
                    </div>
                    {Object.entries(conv.bySong)
                      .sort(([,a],[,b]) => b-a)
                      .map(([song, count]) => (
                        <BreakdownBar key={song} label={song === '1111' ? '11:11' : song} count={count} total={conv.totalEvents} color="var(--green)" />
                      ))}
                  </div>
                )}

                {/* By nurture sequence */}
                {Object.keys(conv.bySequence).length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> By Nurture Sequence
                    </div>
                    {Object.entries(conv.bySequence)
                      .sort(([,a],[,b]) => b-a)
                      .map(([seq, count]) => (
                        <BreakdownBar key={seq} label={seq} count={count} total={conv.totalEvents} color="var(--cyan)" />
                      ))}
                  </div>
                )}

                {/* By entry keyword */}
                {Object.keys(conv.byKeyword).length > 0 && (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> By Entry Keyword
                    </div>
                    {Object.entries(conv.byKeyword)
                      .sort(([,a],[,b]) => b-a)
                      .map(([kw, count]) => (
                        <BreakdownBar key={kw} label={kw} count={count} total={conv.totalEvents} color="var(--green)" />
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Fan conversion leaderboard */}
            {conv.topFans.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div className="section-title" style={{ marginBottom: 10 }}>
                  <span className="section-title-accent">◈</span> Fan Conversion Leaderboard
                  <span className="section-count">{conv.topFans.length}</span>
                </div>
                {conv.topFans.map((f, i) => (
                  <div key={f.fanId} className="post-card" style={{ marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, minWidth: 18 }}>
                        #{i + 1}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 600, color: 'var(--text-h)' }}>
                        {f.name}
                      </span>
                      <span style={{ marginLeft: 'auto', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--cyan)', fontWeight: 600 }}>
                        {f.events} click{f.events !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {conv.totalEvents === 0 && (
              <div className="state-box">
                <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                  no conversions yet — run SQL migration 003, then click a tracked nurture link to start
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Intelligence Layer ────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>
          <span className="section-title-accent">◈</span> INTELLIGENCE LAYER
        </div>

        {iLoad && (
          <div className="state-box"><span className="loading">computing insights...</span></div>
        )}

        {!iLoad && insights && (
          <>
            {/* Highlight cards — best keyword / sequence / platform */}
            <div className="grid-3" style={{ marginBottom: 16 }}>
              <div className="stat-card">
                <span className="stat-label">Best Keyword</span>
                <span className="stat-value cyan" style={{ fontSize: 18 }}>
                  {insights.bestKeyword?.keyword ?? '—'}
                </span>
                <span className="stat-sub">
                  {insights.bestKeyword
                    ? `${insights.bestKeyword.conversionRate}% conv · ${insights.bestKeyword.conversions} clicks`
                    : 'no data yet'}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Best Sequence</span>
                <span className="stat-value" style={{ fontSize: 18 }}>
                  {insights.bestSequence?.sequenceKey ?? '—'}
                </span>
                <span className="stat-sub">
                  {insights.bestSequence
                    ? `${insights.bestSequence.conversions} conversions · best step: ${insights.bestSequence.bestStep ?? '—'}`
                    : 'no data yet'}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Top Platform</span>
                <span className="stat-value" style={{ fontSize: 18, textTransform: 'capitalize' }}>
                  {insights.topPlatform?.replace('_', ' ') ?? '—'}
                </span>
                <span className="stat-sub">
                  {insights.totalConversions} total conversions · {insights.totalFans} fans tracked
                </span>
              </div>
            </div>

            {/* Keyword conversion rates */}
            {insights.keywordInsights.length > 0 && (
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="section-title" style={{ marginBottom: 14 }}>
                  <span className="section-title-accent">◈</span> Keyword Conversion Rates
                </div>
                {insights.keywordInsights.map(kw => (
                  <div key={kw.keyword} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', minWidth: 90 }}>
                      {kw.keyword}
                    </span>
                    <div style={{ flex: 1, height: 4, background: '#1e2a35', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{
                        width: `${Math.min(kw.conversionRate, 100)}%`,
                        height: '100%',
                        background: kw.conversionRate >= 50 ? 'var(--green)' : kw.conversionRate >= 20 ? 'var(--cyan)' : '#7a8a96',
                        borderRadius: 2,
                        transition: 'width 0.3s',
                      }} />
                    </div>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-h)', minWidth: 52, textAlign: 'right' }}>
                      {kw.conversionRate}%
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5, minWidth: 80, textAlign: 'right' }}>
                      {kw.conversions}/{kw.fansCaptures} fans
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
              {/* Step performance */}
              {insights.stepPerformance.length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 12 }}>
                    <span className="section-title-accent">◈</span> Step Attribution
                  </div>
                  {insights.stepPerformance.slice(0, 8).map((sp, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span className="tag tag-green" style={{ minWidth: 60, textAlign: 'center' }}>
                        {sp.sequenceKey}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', flex: 1 }}>
                        {sp.stepKey}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, color: 'var(--cyan)' }}>
                        {sp.clicks} click{sp.clicks !== 1 ? 's' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Fan score leaderboard */}
              {insights.fanScores.length > 0 && (
                <div className="card">
                  <div className="section-title" style={{ marginBottom: 12 }}>
                    <span className="section-title-accent">◈</span> Fan Engagement Scores
                  </div>
                  {insights.fanScores.slice(0, 8).map((f, i) => (
                    <div key={f.fanId} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, minWidth: 18 }}>
                        #{i + 1}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)', flex: 1 }}>
                        {f.name}
                      </span>
                      {f.entryKeyword && (
                        <span className="tag tag-dim" style={{ fontSize: 9 }}>{f.entryKeyword}</span>
                      )}
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, color: 'var(--green)' }}>
                          {f.score}pts
                        </div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.5 }}>
                          {f.clicks}c · {f.stepsReceived}s
                        </div>
                      </div>
                    </div>
                  ))}
                  <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.35 }}>
                    score = clicks×10 + steps×5 + sequences×20
                  </div>
                </div>
              )}
            </div>

            {insights.totalConversions === 0 && insights.totalFans === 0 && (
              <div className="state-box">
                <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                  no intelligence data yet — capture fans and track clicks to generate insights
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Autonomous Optimization ───────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>
          <span className="section-title-accent">◈</span> AUTONOMOUS OPTIMIZATION
        </div>

        {oLoad && (
          <div className="state-box"><span className="loading">loading optimization data...</span></div>
        )}

        {!oLoad && (
          <>
            {/* Traffic recommendation */}
            <div className="card" style={{ marginBottom: 14 }}>
              <div className="section-title" style={{ marginBottom: 12 }}>
                <span className="section-title-accent">◈</span> Traffic Recommendation
              </div>
              {recommendation?.recommendedKeyword ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="tag tag-green" style={{ fontSize: 12, padding: '3px 10px' }}>
                      {recommendation.recommendedKeyword}
                    </span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text)', opacity: 0.7 }}>
                      {recommendation.reason}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--cyan)', opacity: 0.8 }}>
                    {recommendation.conversionRate}% conversion rate · {recommendation.conversions} clicks from {recommendation.fansCaptures} fans
                  </div>
                  {recommendation.deepLink && (
                    <div style={{
                      fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5,
                      wordBreak: 'break-all', marginTop: 2,
                    }}>
                      {recommendation.deepLink}
                    </div>
                  )}
                </div>
              ) : (
                <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text)', opacity: 0.4 }}>
                  no recommendation yet — capture fans with different keywords to compare
                </span>
              )}
            </div>

            {/* A/B Variant performance — variants is VariantPerformance[]: { sequenceKey, stepKey, variants[], recommended } */}
            {variants && variants.length > 0 && (
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="section-title" style={{ marginBottom: 12 }}>
                  <span className="section-title-accent">◈</span> A/B Variant Performance
                </div>
                {variants.map((vp, pi) => (
                  <div key={pi} style={{
                    marginBottom: pi < variants.length - 1 ? 18 : 0,
                    paddingBottom: pi < variants.length - 1 ? 18 : 0,
                    borderBottom: pi < variants.length - 1 ? '1px solid #1e2a35' : 'none',
                  }}>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5, marginBottom: 8 }}>
                      {vp.sequenceKey} / {vp.stepKey}
                    </div>
                    {vp.variants.map(v => (
                      <div key={v.key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span className="tag tag-dim" style={{ fontSize: 9, minWidth: 24, textAlign: 'center' }}>{v.key}</span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.6, flex: 1 }}>
                          {v.label}
                        </span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5 }}>
                          {v.sends} sends
                        </span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--cyan)', minWidth: 52, textAlign: 'right' }}>
                          {v.conversionRate}% conv
                        </span>
                        {vp.recommended === v.key && (
                          <span className="tag tag-green" style={{ fontSize: 9, padding: '1px 6px' }}>best</span>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Run optimization button + results */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 12 }}>
                <span className="section-title-accent">◈</span> Run Optimization Cycle
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: optResult ? 16 : 0 }}>
                <button
                  className="btn btn-cyan"
                  onClick={runOptimization}
                  disabled={running}
                  style={{ opacity: running ? 0.5 : 1 }}
                >
                  {running ? 'running...' : '▶ run now'}
                </button>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.45 }}>
                  checks best keyword, triggers high-intent fan messages, sends alerts
                </span>
              </div>
              {optResult && (
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12 }}>
                  <div className="stat-card" style={{ flex: '1 1 120px', minWidth: 0 }}>
                    <span className="stat-label">High-Intent Triggered</span>
                    <span className="stat-value cyan" style={{ fontSize: 20 }}>
                      {optResult.highIntentResult?.triggered?.length ?? 0}
                    </span>
                    <span className="stat-sub">fans messaged</span>
                  </div>
                  <div className="stat-card" style={{ flex: '1 1 120px', minWidth: 0 }}>
                    <span className="stat-label">Alerts Sent</span>
                    <span className="stat-value" style={{ fontSize: 20 }}>
                      {optResult.alertsSent?.length ?? 0}
                    </span>
                    <span className="stat-sub">operator notifications</span>
                  </div>
                  {optResult.trafficRecommendation?.recommendedKeyword && (
                    <div className="stat-card" style={{ flex: '1 1 120px', minWidth: 0 }}>
                      <span className="stat-label">Best Keyword</span>
                      <span className="stat-value" style={{ fontSize: 16 }}>
                        {optResult.trafficRecommendation.recommendedKeyword}
                      </span>
                      <span className="stat-sub">current winner</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Fan Intelligence ──────────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16 }}>
          <span className="section-title-accent">◈</span> FAN INTELLIGENCE
        </div>

        {(tfLoad || sigLoad || prLoad) && (
          <div className="state-box"><span className="loading">loading fan intelligence...</span></div>
        )}

        {!tfLoad && !sigLoad && !prLoad && (
          <>
            {/* Top superfans */}
            {topFans.length > 0 && (
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="section-title" style={{ marginBottom: 12 }}>
                  <span className="section-title-accent">◈</span> Top Superfans
                  <span className="section-count">{topFans.length}</span>
                </div>
                {topFans.map((fan, i) => (
                  <div key={fan.id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, minWidth: 18 }}>
                      #{i + 1}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)' }}>
                        {fan.display_name || `@${fan.username}`}
                      </span>
                      {fan.display_name && (
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.4, marginLeft: 6 }}>
                          @{fan.username}
                        </span>
                      )}
                    </div>
                    <span className="tag tag-dim" style={{ fontSize: 9 }}>{fan.platform}</span>
                    {fan.source_song && (
                      <span className="tag tag-green" style={{ fontSize: 9 }}>{fan.source_song}</span>
                    )}
                    <span className={`tag ${fan.fan_tier === 'superfan' ? 'tag-cyan' : fan.fan_tier === 'fan' ? 'tag-green' : 'tag-dim'}`} style={{ fontSize: 9, minWidth: 52, textAlign: 'center' }}>
                      {fan.fan_tier}
                    </span>
                    <div style={{ textAlign: 'right', minWidth: 52 }}>
                      <div style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, color: 'var(--cyan)' }}>
                        {fan.superfan_score}pts
                      </div>
                      <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text)', opacity: 0.5 }}>
                        {fan.total_comments}c · {fan.total_likes_received}♥
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
              {/* Fans by tier */}
              {profiles.length > 0 && (() => {
                const byTier = { superfan: 0, fan: 0, warm: 0, casual: 0 }
                profiles.forEach(p => { byTier[p.fan_tier] = (byTier[p.fan_tier] ?? 0) + 1 })
                return (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> Fans by Tier
                    </div>
                    {Object.entries(byTier).map(([tier, count]) => (
                      <BreakdownBar
                        key={tier}
                        label={tier}
                        count={count}
                        total={profiles.length}
                        color={tier === 'superfan' ? 'var(--cyan)' : tier === 'fan' ? 'var(--green)' : 'var(--text)'}
                      />
                    ))}
                  </div>
                )
              })()}

              {/* Fans by song */}
              {profiles.length > 0 && (() => {
                const bySong = {}
                profiles.forEach(p => {
                  if (p.source_song) bySong[p.source_song] = (bySong[p.source_song] ?? 0) + 1
                })
                if (!Object.keys(bySong).length) return null
                const songTotal = Object.values(bySong).reduce((a, b) => a + b, 0)
                return (
                  <div className="card">
                    <div className="section-title" style={{ marginBottom: 12 }}>
                      <span className="section-title-accent">◈</span> Fans by Song
                    </div>
                    {Object.entries(bySong).sort(([,a],[,b]) => b - a).map(([song, count]) => (
                      <BreakdownBar
                        key={song}
                        label={song === '1111' ? '11:11' : song}
                        count={count}
                        total={songTotal}
                        color="var(--green)"
                      />
                    ))}
                  </div>
                )
              })()}
            </div>

            {/* Recent fan signals */}
            {signals.length > 0 && (
              <div>
                <div className="section-title" style={{ marginBottom: 10 }}>
                  <span className="section-title-accent">◈</span> Recent Fan Signals
                  <span className="section-count">{signals.length}</span>
                </div>
                {signals.map((sig, i) => {
                  const profile = sig.fan_profiles
                  const name = profile?.display_name || (profile?.username ? `@${profile.username}` : '—')
                  const sentColor = sig.sentiment === 'POSITIVE' ? 'var(--green)' : sig.sentiment === 'NEGATIVE' ? '#e05c5c' : 'var(--text)'
                  return (
                    <div key={sig.id ?? i} className="post-card" style={{ marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)', minWidth: 100 }}>
                          {name}
                        </span>
                        <span className="tag tag-cyan" style={{ fontSize: 9 }}>
                          {sig.signal_type?.replace(/_/g, ' ')}
                        </span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: sentColor, fontWeight: 600 }}>
                          {sig.sentiment}
                        </span>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.5 }}>
                          {sig.intensity}
                        </span>
                        {sig.mentioned_song && (
                          <span className="tag tag-green" style={{ fontSize: 9 }}>
                            {sig.mentioned_song === '1111' ? '11:11' : sig.mentioned_song}
                          </span>
                        )}
                        {sig.like_count > 0 && (
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--cyan)' }}>
                            {sig.like_count}♥
                          </span>
                        )}
                        {sig.quoted_lyric && (
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.6, fontStyle: 'italic', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            "{sig.quoted_lyric}"
                          </span>
                        )}
                        <span className="post-time" style={{ marginLeft: 'auto' }}>{fmtDate(sig.created_at)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {topFans.length === 0 && signals.length === 0 && (
              <div className="state-box">
                <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
                  no fan profiles yet — run the comment classifier to build fan identity from YouTube comments
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Lead Capture Queue ───────────────────────────────────────────── */}
      <div style={{ marginTop: 32 }}>
        <div className="section-title" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span><span className="section-title-accent">◈</span> LEAD CAPTURE QUEUE</span>
          <button
            className="btn btn-cyan"
            style={{ fontSize: 10, padding: '3px 10px' }}
            onClick={() => { lcSumRefetch(); lcQRefetch() }}
          >
            ↻ refresh
          </button>
        </div>

        {/* Summary cards */}
        {!lcSumLoad && lcSummary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
            <div className="stat-card">
              <span className="stat-label">Total Hot Leads</span>
              <span className="stat-value cyan">{lcSummary.totalHotLeads}</span>
              <span className="stat-sub">high-intent detected</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Pending Actions</span>
              <span className="stat-value">{lcSummary.pendingLeadActions}</span>
              <span className="stat-sub">awaiting response</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Superfans</span>
              <span className="stat-value cyan">{lcSummary.superfans}</span>
              <span className="stat-sub">score ≥ 100 pts</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Ambassador Candidates</span>
              <span className="stat-value">{lcSummary.ambassadorCandidates}</span>
              <span className="stat-sub">pending invites</span>
            </div>
          </div>
        )}

        {/* Pending lead actions table */}
        {lcQLoad && (
          <div className="state-box"><span className="loading">loading lead queue...</span></div>
        )}

        {!lcQLoad && lcQueue.length > 0 && (
          <div>
            <div className="section-title" style={{ marginBottom: 10 }}>
              <span className="section-title-accent">◈</span> Pending Lead Actions
              <span className="section-count">{lcQueue.length}</span>
            </div>

            {/* Header row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1.5fr 1fr 1.2fr 1.4fr 0.8fr 1fr 1fr',
              gap: 8,
              padding: '6px 12px',
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--text)',
              opacity: 0.4,
              textTransform: 'uppercase',
              letterSpacing: 1,
              borderBottom: '1px solid #1e2a35',
              marginBottom: 4,
            }}>
              <span>Fan</span>
              <span>Platform</span>
              <span>Trigger</span>
              <span>Recommended Action</span>
              <span>Status</span>
              <span>Created</span>
              <span></span>
            </div>

            {lcQueue.map((item, i) => {
              const profile   = item.fan_profiles
              const fanName   = profile?.display_name || (profile?.username ? `@${profile.username}` : '—')
              const actionColor = item.recommended_action === 'personal_reply'   ? 'var(--cyan)'
                                : item.recommended_action === 'ambassador_invite' ? 'var(--green)'
                                : item.recommended_action === 'vip_offer'         ? 'var(--cyan)'
                                : 'var(--text)'
              const isActing = acting === item.id
              return (
                <div
                  key={item.id ?? i}
                  className="post-card"
                  style={{
                    marginBottom: 4,
                    display: 'grid',
                    gridTemplateColumns: '1.5fr 1fr 1.2fr 1.4fr 0.8fr 1fr 1fr',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-h)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {fanName}
                  </span>
                  <span className="tag tag-dim" style={{ fontSize: 9, justifySelf: 'start' }}>
                    {item.source_platform || profile?.platform || '—'}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text)', opacity: 0.7 }}>
                    {item.trigger_type?.replace(/_/g, ' ')}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, color: actionColor }}>
                    {item.recommended_action?.replace(/_/g, ' ')}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--cyan)', fontWeight: 600 }}>
                    {item.status}
                  </span>
                  <span className="post-time">{fmtDate(item.created_at)}</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn btn-cyan"
                      style={{ fontSize: 9, padding: '2px 7px', opacity: isActing ? 0.4 : 1 }}
                      disabled={isActing}
                      onClick={() => markAs(item.id, 'complete', () => { lcQRefetch(); lcSumRefetch() })}
                    >
                      done
                    </button>
                    <button
                      className="btn"
                      style={{ fontSize: 9, padding: '2px 7px', opacity: isActing ? 0.4 : 1, color: '#e05c5c', border: '1px solid #e05c5c', borderRadius: 4, background: 'transparent', cursor: 'pointer' }}
                      disabled={isActing}
                      onClick={() => markAs(item.id, 'failed', () => { lcQRefetch(); lcSumRefetch() })}
                    >
                      skip
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {!lcQLoad && lcQueue.length === 0 && (
          <div className="state-box">
            <span style={{ color: 'var(--text)', opacity: 0.4, fontFamily: 'var(--mono)', fontSize: 13 }}>
              no pending lead actions — classify comments to generate queue items from hot leads and superfans
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
