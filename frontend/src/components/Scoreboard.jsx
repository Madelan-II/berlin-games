import { useState } from 'react'

const MEDALS = ['🥇', '🥈', '🥉']
const POINT_OPTIONS = [-1, 1, 2, 3, 5, 10]

function getRankBadge(rank) {
  if (rank <= 3) return <span className="medal">{MEDALS[rank - 1]}</span>
  return <span className="rank-num">{rank}<sup>e</sup></span>
}

export default function Scoreboard({ players, onUpdate, showToast }) {
  const [busy, setBusy] = useState(false)

  const sorted = [...players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))

  const addPoints = async (playerId, points) => {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, points }),
      })
      if (!res.ok) throw new Error()
      await onUpdate()
      showToast(`${points > 0 ? '+' : ''}${points} pt${Math.abs(points) > 1 ? 's' : ''} !`)
    } catch {
      showToast('Erreur réseau', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scoreboard">
      {sorted.map((player, i) => (
        <div
          key={player.id}
          className={`player-card${i === 0 ? ' gold' : i === 1 ? ' silver' : i === 2 ? ' bronze' : ''}`}
        >
          <div className="player-top">
            <div className="player-rank">{getRankBadge(i + 1)}</div>
            <span className="player-name">{player.name}</span>
            <span className="player-score">{player.score}</span>
          </div>
          <div className="player-btns">
            {POINT_OPTIONS.map(pts => (
              <button
                key={pts}
                className={`pts-btn${pts < 0 ? ' neg' : pts === 1 ? ' pos' : ' big'}`}
                onClick={() => addPoints(player.id, pts)}
                disabled={busy}
              >
                {pts > 0 ? `+${pts}` : pts}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
