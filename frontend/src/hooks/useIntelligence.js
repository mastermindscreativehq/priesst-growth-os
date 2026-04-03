import { useState, useEffect, useCallback } from 'react'

export function useIntelligence() {
  const [insights, setInsights] = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/intelligence/insights')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setInsights(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { insights, loading, error, refetch: load }
}
