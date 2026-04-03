import { useProfile } from '../hooks/useProfile'

export function ProfilePage() {
  const { profile, loading, error } = useProfile()

  if (loading) return <div className="state-box"><span className="loading">loading profile...</span></div>
  if (error)   return <div className="state-box"><span className="error">ERROR: {error}</span></div>
  if (!profile) return null

  function LinkField({ url, fallback = 'not set' }) {
    if (!url) return <span className="profile-field-value empty">{fallback}</span>
    return <a className="link-value" href={url} target="_blank" rel="noreferrer">{url}</a>
  }

  return (
    <div>
      <div className="page-header">
        <h2>PROFILE</h2>
        <p>Artist identity — edit backend/src/config/artist.profile.ts to update</p>
      </div>

      {/* Hero */}
      <div className="profile-hero">
        <div className="profile-name">{profile.name}</div>
        {profile.subStyle && (
          <div style={{ fontSize: 12, color: 'var(--cyan)', opacity: 0.7, marginTop: 4, fontFamily: 'var(--mono)', letterSpacing: '0.05em' }}>
            {profile.subStyle}
          </div>
        )}
        {profile.positioning && (
          <div className="profile-positioning">"{profile.positioning}"</div>
        )}
        {profile.bio && (
          <div className="profile-bio">{profile.bio}</div>
        )}
      </div>

      <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>

        {/* Identity */}
        <div className="profile-section">
          <div className="profile-section-title">Identity</div>

          <div className="profile-field">
            <span className="profile-field-label">Genre</span>
            <div className="tags-row" style={{ justifyContent: 'flex-end' }}>
              {profile.genre?.map(g => <span key={g} className="tag tag-green">{g}</span>)}
            </div>
          </div>

          <div className="profile-field">
            <span className="profile-field-label">Mood / Tone</span>
            <div className="tags-row" style={{ justifyContent: 'flex-end' }}>
              {profile.mood?.map(m => <span key={m} className="tag tag-dim">{m}</span>)}
            </div>
          </div>

          <div className="profile-field">
            <span className="profile-field-label">Target Platforms</span>
            <div className="tags-row" style={{ justifyContent: 'flex-end' }}>
              {profile.targetPlatforms?.map(p => <span key={p} className="tag tag-cyan">{p}</span>)}
            </div>
          </div>

          <div className="profile-field">
            <span className="profile-field-label">Audience</span>
            <span className="profile-field-value" style={{ textAlign: 'right', lineHeight: 1.55 }}>
              {profile.audienceType}
            </span>
          </div>

          <div className="profile-field">
            <span className="profile-field-label">Content Style</span>
            <span className="profile-field-value" style={{ textAlign: 'right', lineHeight: 1.55 }}>
              {profile.contentStyle}
            </span>
          </div>

          {profile.contentAngles?.length > 0 && (
            <div className="profile-field">
              <span className="profile-field-label">Content Angles</span>
              <div className="tags-row" style={{ justifyContent: 'flex-end' }}>
                {profile.contentAngles.map(a => <span key={a} className="tag tag-dim">{a}</span>)}
              </div>
            </div>
          )}
        </div>

        {/* Active projects + song catalog */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {profile.activeProjects?.length > 0 && (
            <div className="profile-section">
              <div className="profile-section-title">Active Projects</div>
              {profile.activeProjects.map(p => (
                <div key={p.title} className="profile-field">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 600, color: 'var(--green)', letterSpacing: '0.06em' }}>
                      {p.title}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text)', opacity: 0.4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {p.type}
                    </span>
                  </div>
                  <span className={`tag ${p.priority === 'primary' ? 'tag-green' : 'tag-dim'}`}>
                    {p.priority}
                  </span>
                </div>
              ))}
            </div>
          )}

          {profile.songCatalog?.length > 0 && (
            <div className="profile-section">
              <div className="profile-section-title">Song Catalog</div>
              {profile.songCatalog.map(s => (
                <div key={s.title} className="profile-field" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: s.push ? 'var(--green)' : 'var(--text)' }}>
                      {s.title}
                    </span>
                    {s.push && <span className="tag tag-green" style={{ fontSize: 9 }}>pushing</span>}
                  </div>
                  <div className="tags-row">
                    {s.themes?.slice(0, 4).map(t => <span key={t} className="tag tag-dim" style={{ fontSize: 9 }}>{t}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Links */}
      <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
        <div className="profile-section">
          <div className="profile-section-title">Music Links</div>

          {[
            { key: 'spotify',    label: 'Spotify'     },
            { key: 'appleMusic', label: 'Apple Music' },
            { key: 'audiomack',  label: 'Audiomack'   },
            { key: 'soundcloud', label: 'SoundCloud'  },
            { key: 'youtube',    label: 'YouTube'     },
          ].map(({ key, label }) => (
            <div key={key} className="profile-field">
              <span className="profile-field-label">{label}</span>
              <LinkField url={profile.musicLinks?.[key]} />
            </div>
          ))}
        </div>

        <div className="profile-section">
          <div className="profile-section-title">Social Links</div>
          {['tiktok', 'instagram', 'twitter', 'youtube'].map(key => (
            <div key={key} className="profile-field">
              <span className="profile-field-label">{key.charAt(0).toUpperCase() + key.slice(1)}</span>
              <LinkField url={profile.socialLinks?.[key]} />
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ opacity: 0.55 }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--cyan)', marginBottom: 6, letterSpacing: '0.05em' }}>
          HOW TO UPDATE
        </div>
        <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.6 }}>
          Edit <code style={{ background: '#1e2a35', padding: '1px 6px', borderRadius: 3, fontFamily: 'var(--mono)', fontSize: 11 }}>
            backend/src/config/artist.profile.ts
          </code> — no database needed. Add songs, update links, change priorities. Restart the backend server for changes to take effect.
        </div>
      </div>
    </div>
  )
}
