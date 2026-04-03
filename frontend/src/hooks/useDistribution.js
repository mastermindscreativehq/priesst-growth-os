import { useState, useEffect, useCallback } from 'react'

export function useDistribution() {
  const [posts,   setPosts]   = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/distribution')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => { setPosts(json.data ?? []); setSummary(json.summary ?? null) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { posts, summary, loading, error, refetch: load }
}
