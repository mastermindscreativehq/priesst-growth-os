import { useState, useEffect, useCallback } from 'react'

export function useLeadCaptureQueue(status) {
  const [queue,   setQueue]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    const url = status
      ? `/api/lead-capture-queue?status=${encodeURIComponent(status)}`
      : '/api/lead-capture-queue'
    fetch(url)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setQueue(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [status])

  useEffect(() => { load() }, [load])
  return { queue, loading, error, refetch: load }
}

export function useLeadCaptureSummary() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/lead-capture-queue/summary')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setSummary(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])
  return { summary, loading, error, refetch: load }
}

export function useMarkLeadAction() {
  const [acting, setActing] = useState(null) // id currently being updated

  const markAs = useCallback(async (id, status, onDone) => {
    setActing(id)
    try {
      const r = await fetch(`/api/lead-capture-queue/${id}/mark-${status}`, { method: 'POST' })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      onDone?.()
    } catch (e) {
      console.error('[LeadCapture] markAs error:', e.message)
    } finally {
      setActing(null)
    }
  }, [])

  return { markAs, acting }
}
