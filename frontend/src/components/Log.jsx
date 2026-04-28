import { useState, useEffect, useCallback } from 'react'

function fmtDate(ts) {
  const d = new Date(ts + 'Z')
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

export default function Log() {
  const [logs, setLogs] = useState([])

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/log')
      if (res.ok) setLogs(await res.json())
    } catch {}
  }, [])

  useEffect(() => {
    fetchLogs()
    const id = setInterval(fetchLogs, 3000)
    return () => clearInterval(id)
  }, [fetchLogs])

  if (logs.length === 0) {
    return <p className="empty-state">Aucune action pour le moment…</p>
  }

  return (
    <div className="log-list">
      {logs.map(log => (
        <div key={log.id} className="log-item">
          <span className="log-desc">{log.description}</span>
          <span className="log-time">{fmtDate(log.created_at)}</span>
        </div>
      ))}
    </div>
  )
}
