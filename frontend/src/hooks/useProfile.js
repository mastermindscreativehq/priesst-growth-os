import { useState, useEffect } from 'react'

export function useProfile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  useEffect(() => {
    fetch('/api/profile')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setProfile(json.data))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return { profile, loading, error }
}
