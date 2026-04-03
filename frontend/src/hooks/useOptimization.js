import { useState, useEffect, useCallback } from 'react'

export function useOptimization() {
  const [recommendation, setRecommendation] = useState(null)
  const [variants,       setVariants]       = useState([])
  const [loading,        setLoading]        = useState(true)
  const [error,          setError]          = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/optimization/recommend').then(r => r.json()),
      fetch('/api/optimization/variants').then(r => r.json()),
    ])
      .then(([rec, vr]) => {
        setRecommendation(rec.data ?? null)
        setVariants(vr.data ?? [])
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { recommendation, variants, loading, error, refetch: load }
}

export function useRunOptimization() {
  const [result,  setResult]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)

  const run = useCallback(() => {
    setRunning(true)
    setError(null)
    fetch('/api/optimization/run', { method: 'POST' })
      .then(r => r.json())
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, run }
}
