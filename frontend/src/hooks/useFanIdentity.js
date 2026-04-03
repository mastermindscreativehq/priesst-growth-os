import { useState, useEffect, useCallback } from 'react'

export function useFanProfiles(filters = {}) {
  const [profiles, setProfiles] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams(
      Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
    ).toString()
    fetch(`/api/fans/profiles${params ? `?${params}` : ''}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setProfiles(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load() }, [load])

  return { profiles, loading, error, refetch: load }
}

export function useTopFans(limit = 20) {
  const [fans,    setFans]    = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch(`/api/fans/profiles/top?limit=${limit}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setFans(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [limit])

  useEffect(() => { load() }, [load])

  return { fans, loading, error, refetch: load }
}

export function useFanSignals(limit = 50) {
  const [signals,  setSignals]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch(`/api/fans/signals?limit=${limit}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setSignals(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [limit])

  useEffect(() => { load() }, [load])

  return { signals, loading, error, refetch: load }
}
