import { useState, useEffect, useCallback } from 'react'

const ACT_POINTS   = [7, 5, 4, 3, 2, 1, 0]
const POS_LABELS   = ['1er', '2e', '3e', '4e', '5e', '6e', '7e']

const FIXED = [
  { id: 1, icon: '🔮', name: 'Prédiction weekend',    pts: 4, desc: 'Avoir correctement prédit un événement du weekend' },
  { id: 2, icon: '📸', name: 'Photo de groupe',        pts: 3, desc: 'Prendre la photo de groupe officielle' },
  { id: 3, icon: '🗣️', name: 'Mot allemand',           pts: 2, desc: 'Apprendre et utiliser un mot en allemand' },
  { id: 4, icon: '🧭', name: 'Sans Google Maps',       pts: 4, desc: 'Naviguer dans Berlin sans Google Maps' },
  { id: 5, icon: '🌅', name: 'Premier debout',         pts: 2, desc: 'Être le premier levé le matin' },
  { id: 6, icon: '🤝', name: 'Photo avec Berlinois',   pts: 3, desc: 'Prendre une photo avec un vrai Berlinois' },
]

export default function Challenges({ players, onUpdate, showToast }) {
  const [activities,    setActivities]    = useState([{ id: 1, rankings: [], completed: false }, { id: 2, rankings: [], completed: false }])
  const [selections,    setSelections]    = useState({ 1: [], 2: [] })
  const [completions,   setCompletions]   = useState([])
  const [freeChallenges, setFree]         = useState([])
  const [freeForm,      setFreeForm]      = useState({ playerId: '', desc: '', pts: 3 })
  const [busy,          setBusy]          = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const [a, f, fr] = await Promise.all([
        fetch('/api/activities'),
        fetch('/api/challenges/fixed'),
        fetch('/api/challenges/free'),
      ])
      if (a.ok)  setActivities(await a.json())
      if (f.ok)  setCompletions((await f.json()).completions)
      if (fr.ok) setFree(await fr.json())
    } catch {}
  }, [])

  useEffect(() => {
    fetchData()
    const id = setInterval(fetchData, 3000)
    return () => clearInterval(id)
  }, [fetchData])

  // ── Activity ranking helpers ──────────────────────────────────────────────

  const addToSel = (actId, player) => {
    setSelections(prev => {
      const cur = prev[actId]
      if (cur.length >= 7 || cur.find(p => p.id === player.id)) return prev
      return { ...prev, [actId]: [...cur, player] }
    })
  }

  const removeFromSel = (actId, idx) => {
    setSelections(prev => {
      const cur = [...prev[actId]]
      cur.splice(idx, 1)
      return { ...prev, [actId]: cur }
    })
  }

  const submitActivity = async (actId) => {
    const sel = selections[actId]
    if (sel.length !== 7) return
    setBusy(true)
    try {
      const res = await fetch(`/api/activities/${actId}/ranking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerIds: sel.map(p => p.id) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      await fetchData()
      await onUpdate()
      showToast('Classement enregistré !')
    } catch (e) {
      showToast(e.message || 'Erreur', 'error')
    } finally {
      setBusy(false)
    }
  }

  const resetActivity = async (actId) => {
    if (!window.confirm(`Réinitialiser le classement Activité ${actId} ? Les points seront retirés.`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/activities/${actId}/ranking`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json()).error)
      await fetchData()
      await onUpdate()
      showToast('Classement réinitialisé')
    } catch (e) {
      showToast(e.message || 'Erreur', 'error')
    } finally {
      setBusy(false)
    }
  }

  // ── Fixed challenge helpers ───────────────────────────────────────────────

  const claimFixed = async (playerId, challenge) => {
    setBusy(true)
    try {
      const res = await fetch('/api/challenges/fixed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, challengeId: challenge.id, challengeName: challenge.name, challengePoints: challenge.pts }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      await fetchData()
      await onUpdate()
      showToast(`+${challenge.pts} pts pour ${players.find(p => p.id === playerId)?.name} !`)
    } catch (e) {
      showToast(e.message || 'Erreur', 'error')
    } finally {
      setBusy(false)
    }
  }

  const unclaimFixed = async (playerId, challenge) => {
    if (!window.confirm(`Annuler "${challenge.name}" pour ce joueur ?`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/challenges/fixed/${playerId}/${challenge.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengePoints: challenge.pts, challengeName: challenge.name }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      await fetchData()
      await onUpdate()
      showToast('Défi annulé')
    } catch (e) {
      showToast(e.message || 'Erreur', 'error')
    } finally {
      setBusy(false)
    }
  }

  // ── Free challenge submit ─────────────────────────────────────────────────

  const submitFree = async () => {
    if (!freeForm.playerId || !freeForm.desc.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/challenges/free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: parseInt(freeForm.playerId), description: freeForm.desc, points: freeForm.pts }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setFreeForm({ playerId: '', desc: '', pts: 3 })
      await fetchData()
      await onUpdate()
      showToast('Défi libre soumis !')
    } catch (e) {
      showToast(e.message || 'Erreur', 'error')
    } finally {
      setBusy(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="challenges">

      {/* ── Activities ── */}
      <section className="section">
        <h2 className="section-title">🏅 Activités</h2>

        {activities.map(activity => {
          const actId    = activity.id
          const sel      = selections[actId]
          const done     = activity.completed
          const rankings = activity.rankings
          const avail    = players.filter(p => !sel.find(s => s.id === p.id))

          return (
            <div key={actId} className="act-card">
              <div className="act-header">
                <span className="act-name">Activité {actId}</span>
                {done
                  ? <div className="act-badges">
                      <span className="badge-done">Validé ✓</span>
                      <button className="btn-reset" onClick={() => resetActivity(actId)} disabled={busy}>↩</button>
                    </div>
                  : <span className="act-hint">{sel.length}/7 joueurs</span>
                }
              </div>

              {done ? (
                <div className="ranking-result">
                  {rankings.map((r, i) => (
                    <div key={r.player_id} className="rr-row">
                      <span className="rr-pos">{POS_LABELS[i]}</span>
                      <span className="rr-name">{r.player_name}</span>
                      <span className="rr-pts">+{r.points} pts</span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="ranking-slots">
                    {POS_LABELS.map((label, i) => (
                      <div key={i} className={`rs-slot${sel[i] ? ' filled' : ''}`}>
                        <span className="rs-pos">{label}</span>
                        <span className="rs-name">{sel[i]?.name ?? '—'}</span>
                        <span className="rs-pts">+{ACT_POINTS[i]}</span>
                        {sel[i] && (
                          <button className="rs-remove" onClick={() => removeFromSel(actId, i)}>×</button>
                        )}
                      </div>
                    ))}
                  </div>

                  {avail.length > 0 && (
                    <div className="player-chips">
                      {avail.map(p => (
                        <button key={p.id} className="chip" onClick={() => addToSel(actId, p)}>
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    className="btn-primary"
                    disabled={sel.length !== 7 || busy}
                    onClick={() => submitActivity(actId)}
                  >
                    Valider le classement
                  </button>
                </>
              )}
            </div>
          )
        })}
      </section>

      {/* ── Fixed challenges ── */}
      <section className="section">
        <h2 className="section-title">⚡ Défis fixes</h2>
        <div className="fixed-list">
          {FIXED.map(ch => (
            <div key={ch.id} className="ch-card">
              <div className="ch-top">
                <span className="ch-icon">{ch.icon}</span>
                <div className="ch-info">
                  <span className="ch-name">{ch.name}</span>
                  <span className="ch-desc">{ch.desc}</span>
                </div>
                <span className="ch-pts">+{ch.pts}</span>
              </div>
              <div className="ch-players">
                {players.map(p => {
                  const claimed = completions.some(c => c.player_id === p.id && c.challenge_id === ch.id)
                  return (
                    <button
                      key={p.id}
                      className={`claim-btn${claimed ? ' claimed' : ''}`}
                      onClick={() => claimed ? unclaimFixed(p.id, ch) : claimFixed(p.id, ch)}
                      disabled={busy}
                      title={claimed ? 'Cliquer pour annuler' : 'Cliquer pour valider'}
                    >
                      {claimed ? '✓ ' : ''}{p.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Free challenges ── */}
      <section className="section">
        <h2 className="section-title">🎲 Défi libre <span className="section-sub">1 par joueur par jour · 1-5 pts</span></h2>

        <div className="free-form">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Joueur</label>
              <select
                className="form-control"
                value={freeForm.playerId}
                onChange={e => setFreeForm(f => ({ ...f, playerId: e.target.value }))}
              >
                <option value="">Choisir...</option>
                {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <input
              className="form-control"
              placeholder="Ex: Parler à un inconnu en Klingon..."
              value={freeForm.desc}
              onChange={e => setFreeForm(f => ({ ...f, desc: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Points</label>
            <div className="pts-picker">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  className={`pts-opt${freeForm.pts === n ? ' sel' : ''}`}
                  onClick={() => setFreeForm(f => ({ ...f, pts: n }))}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={submitFree}
            disabled={!freeForm.playerId || !freeForm.desc.trim() || busy}
          >
            Soumettre le défi
          </button>
        </div>

        {freeChallenges.length > 0 && (
          <div className="free-hist">
            {freeChallenges.map(fc => (
              <div key={fc.id} className="free-item">
                <div className="free-meta">
                  <span className="free-player">{fc.player_name}</span>
                  <span className="free-date">{fc.date}</span>
                </div>
                <div className="free-row">
                  <span className="free-desc">{fc.description}</span>
                  <span className="free-pts">+{fc.points}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  )
}
