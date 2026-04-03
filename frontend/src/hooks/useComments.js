import { useState, useEffect, useCallback } from 'react'

export function useCommentStats() {
  const [stats,   setStats]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/comments/stats')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setStats(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { stats, loading, error, refetch: load }
}

export function useRawComments(filters = {}) {
  const [comments, setComments] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filters.platform)            params.set('platform',  filters.platform)
    if (filters.song)                params.set('song',      filters.song)
    if (filters.processed != null)   params.set('processed', String(filters.processed))
    if (filters.limit)               params.set('limit',     String(filters.limit))

    const qs = params.toString()
    fetch(`/api/comments/raw${qs ? '?' + qs : ''}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setComments(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.platform, filters.song, filters.processed, filters.limit])

  useEffect(() => { load() }, [load])

  return { comments, loading, error, refetch: load }
}

export function useClassifiedComments(filters = {}) {
  const [comments, setComments] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filters.category)  params.set('category',  filters.category)
    if (filters.sentiment) params.set('sentiment', filters.sentiment)
    if (filters.song)      params.set('song',      filters.song)
    if (filters.platform)  params.set('platform',  filters.platform)
    if (filters.limit)     params.set('limit',     String(filters.limit))

    const qs = params.toString()
    fetch(`/api/comments/classified${qs ? '?' + qs : ''}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setComments(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.category, filters.sentiment, filters.song, filters.platform, filters.limit])

  useEffect(() => { load() }, [load])

  return { comments, loading, error, refetch: load }
}

export function useCommentInsights() {
  const [insights, setInsights] = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/comments/insights')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setInsights(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { insights, loading, error, refetch: load }
}

export function useReports() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/comments/reports')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setReports(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { reports, loading, error, refetch: load }
}

export function useGenerateReport() {
  const [report,   setReport]   = useState(null)
  const [running,  setRunning]  = useState(false)
  const [error,    setError]    = useState(null)

  const generate = useCallback(() => {
    setRunning(true)
    setError(null)
    fetch('/api/comments/reports/generate-weekly', { method: 'POST' })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setReport(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { report, running, error, generate }
}

export function useAlerts() {
  const [alerts,  setAlerts]  = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/comments/alerts')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setAlerts(json.data ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return { alerts, loading, error, refetch: load }
}

export function useScanAlerts() {
  const [result,   setResult]   = useState(null)
  const [running,  setRunning]  = useState(false)
  const [error,    setError]    = useState(null)

  const scan = useCallback((windowHours = 24) => {
    setRunning(true)
    setError(null)
    fetch('/api/comments/alerts/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ windowHours }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, scan }
}

export function useClassifyRun() {
  const [result,   setResult]   = useState(null)
  const [running,  setRunning]  = useState(false)
  const [error,    setError]    = useState(null)

  const run = useCallback((limit = 50) => {
    setRunning(true)
    setError(null)
    fetch('/api/comments/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, run }
}

export function useIngestTikTok() {
  const [result,  setResult]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)

  const ingest = useCallback((query, limit = 50) => {
    setRunning(true)
    setError(null)
    setResult(null)
    fetch('/api/comments/ingest/tiktok', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, limit }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, ingest }
}

export function useYouTubeDiscover() {
  const [result,  setResult]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)

  const discover = useCallback((queries = null, maxPerQuery = 10) => {
    setRunning(true)
    setError(null)
    setResult(null)
    fetch('/api/comments/ingest/youtube/discover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(queries ? { queries } : {}), maxPerQuery }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, discover }
}

export function useYouTubeIngestComments() {
  const [result,  setResult]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)

  const ingest = useCallback((videoIds, limit = 200, sourceQuery = 'PRIESST') => {
    setRunning(true)
    setError(null)
    setResult(null)
    fetch('/api/comments/ingest/youtube/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoIds, limit, sourceQuery }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, ingest }
}

export function useYouTubeFullRun() {
  const [result,  setResult]  = useState(null)
  const [running, setRunning] = useState(false)
  const [error,   setError]   = useState(null)

  const run = useCallback((limit = 200, maxPerQuery = 10) => {
    setRunning(true)
    setError(null)
    setResult(null)
    fetch('/api/comments/ingest/youtube/full-run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit, maxPerQuery }),
    })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => setResult(json.data ?? null))
      .catch(e => setError(e.message))
      .finally(() => setRunning(false))
  }, [])

  return { result, running, error, run }
}
