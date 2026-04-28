import { useState, useEffect, useCallback } from 'react'
import Scoreboard from './components/Scoreboard'
import Challenges from './components/Challenges'
import Log from './components/Log'

export default function App() {
  const [activeTab, setActiveTab] = useState('scores')
  const [players, setPlayers] = useState([])
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 2800)
  }, [])

  const fetchPlayers = useCallback(async () => {
    try {
      const res = await fetch('/api/players')
      if (res.ok) setPlayers(await res.json())
    } catch {}
  }, [])

  useEffect(() => {
    fetchPlayers()
    const id = setInterval(fetchPlayers, 3000)
    return () => clearInterval(id)
  }, [fetchPlayers])

  const tabs = [
    { id: 'scores', label: 'Scores', icon: '🏆' },
    { id: 'defis',  label: 'Défis',  icon: '⚡' },
    { id: 'log',    label: 'Log',    icon: '📋' },
  ]

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <span className="header-flag">🇩🇪</span>
          <div>
            <h1 className="header-title">The Berlin Games</h1>
            <p className="header-sub">EVG de Julian · Berlin 2026</p>
          </div>
        </div>
      </header>

      <nav className="app-nav">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`nav-btn${activeTab === t.id ? ' active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            <span className="nav-icon">{t.icon}</span>
            <span className="nav-label">{t.label}</span>
          </button>
        ))}
      </nav>

      <main className="app-main">
        {activeTab === 'scores' && (
          <Scoreboard players={players} onUpdate={fetchPlayers} showToast={showToast} />
        )}
        {activeTab === 'defis' && (
          <Challenges players={players} onUpdate={fetchPlayers} showToast={showToast} />
        )}
        {activeTab === 'log' && <Log />}
      </main>

      {toast && (
        <div key={toast.message} className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? '✓ ' : '✕ '}{toast.message}
        </div>
      )}
    </div>
  )
}
