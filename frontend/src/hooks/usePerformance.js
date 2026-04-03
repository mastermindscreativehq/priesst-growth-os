import { useState, useEffect } from 'react'

export function usePerformance() {
  const [results,  setResults]  = useState([])
  const [weights,  setWeights]  = useState([])
  const [summary,  setSummary]  = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  useEffect(() => {
    fetch('/api/performance')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => {
        setResults(json.data ?? [])
        setWeights(json.learningWeights ?? [])
        setSummary(json.summary ?? null)
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return { results, weights, summary, loading, error }
}
