const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const ACTIVITY_POINTS = [7, 5, 4, 3, 2, 1, 0];

// ─── helper: wrap statements in a manual transaction ───────────────────────
function transaction(fn) {
  db.exec('BEGIN');
  try {
    fn();
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// ─── Players ───────────────────────────────────────────────────────────────

app.get('/api/players', (req, res) => {
  const players = db.prepare('SELECT * FROM players ORDER BY score DESC, name ASC').all();
  res.json(players);
});

app.post('/api/score', (req, res) => {
  const { playerId, points, reason } = req.body;
  if (!playerId || points === undefined) return res.status(400).json({ error: 'Paramètres manquants' });

  const player = db.prepare('SELECT * FROM players WHERE id = ?').get([playerId]);
  if (!player) return res.status(404).json({ error: 'Joueur introuvable' });

  db.prepare('UPDATE players SET score = score + ? WHERE id = ?').run([points, playerId]);

  const sign = points > 0 ? '+' : '';
  const label = reason ? ` (${reason})` : '';
  db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
    [`${player.name} : ${sign}${points} pt${Math.abs(points) > 1 ? 's' : ''}${label}`]
  );

  res.json({ success: true });
});

// ─── Activities ────────────────────────────────────────────────────────────

app.get('/api/activities', (req, res) => {
  const activities = [1, 2].map(actId => {
    const rankings = db.prepare(`
      SELECT ar.*, p.name as player_name
      FROM activity_rankings ar
      JOIN players p ON p.id = ar.player_id
      WHERE ar.activity_id = ?
      ORDER BY ar.position ASC
    `).all([actId]);
    return { id: actId, rankings, completed: rankings.length === 7 };
  });
  res.json(activities);
});

app.post('/api/activities/:id/ranking', (req, res) => {
  const activityId = parseInt(req.params.id);
  const { playerIds } = req.body;

  if (!Array.isArray(playerIds) || playerIds.length !== 7) {
    return res.status(400).json({ error: 'Il faut exactement 7 joueurs' });
  }

  const existing = db.prepare(
    'SELECT COUNT(*) as count FROM activity_rankings WHERE activity_id = ?'
  ).get([activityId]);
  if (existing.count > 0) {
    return res.status(400).json({ error: 'Classement déjà soumis pour cette activité' });
  }

  try {
    transaction(() => {
      playerIds.forEach((playerId, index) => {
        const points = ACTIVITY_POINTS[index];
        db.prepare(
          'INSERT INTO activity_rankings (activity_id, player_id, position, points) VALUES (?, ?, ?, ?)'
        ).run([activityId, playerId, index + 1, points]);
        db.prepare('UPDATE players SET score = score + ? WHERE id = ?').run([points, playerId]);
        const player = db.prepare('SELECT name FROM players WHERE id = ?').get([playerId]);
        db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
          [`Activité ${activityId} — ${player.name} : ${index + 1}e place (+${points} pts)`]
        );
      });
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/activities/:id/ranking', (req, res) => {
  const activityId = parseInt(req.params.id);
  const rankings = db.prepare(
    'SELECT * FROM activity_rankings WHERE activity_id = ?'
  ).all([activityId]);

  if (rankings.length === 0) return res.status(404).json({ error: 'Aucun classement à réinitialiser' });

  try {
    transaction(() => {
      rankings.forEach(r => {
        db.prepare('UPDATE players SET score = score - ? WHERE id = ?').run([r.points, r.player_id]);
      });
      db.prepare('DELETE FROM activity_rankings WHERE activity_id = ?').run([activityId]);
      db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
        [`Classement Activité ${activityId} réinitialisé`]
      );
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Fixed challenges ──────────────────────────────────────────────────────

app.get('/api/challenges/fixed', (req, res) => {
  const completions = db.prepare(`
    SELECT fc.*, p.name as player_name
    FROM fixed_challenges fc
    JOIN players p ON p.id = fc.player_id
  `).all();
  res.json({ completions });
});

app.post('/api/challenges/fixed', (req, res) => {
  const { playerId, challengeId, challengeName, challengePoints } = req.body;
  if (!playerId || !challengeId) return res.status(400).json({ error: 'Paramètres manquants' });

  const player = db.prepare('SELECT * FROM players WHERE id = ?').get([playerId]);
  if (!player) return res.status(404).json({ error: 'Joueur introuvable' });

  try {
    db.prepare('INSERT INTO fixed_challenges (player_id, challenge_id) VALUES (?, ?)').run([playerId, challengeId]);
    db.prepare('UPDATE players SET score = score + ? WHERE id = ?').run([challengePoints, playerId]);
    db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
      [`Défi "${challengeName}" validé par ${player.name} (+${challengePoints} pts)`]
    );
    res.json({ success: true });
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) {
      res.status(409).json({ error: 'Défi déjà validé pour ce joueur' });
    } else {
      res.status(500).json({ error: e.message });
    }
  }
});

app.delete('/api/challenges/fixed/:playerId/:challengeId', (req, res) => {
  const { playerId, challengeId } = req.params;
  const { challengePoints, challengeName } = req.body;

  const entry = db.prepare(
    'SELECT * FROM fixed_challenges WHERE player_id = ? AND challenge_id = ?'
  ).get([playerId, challengeId]);
  if (!entry) return res.status(404).json({ error: 'Entrée introuvable' });

  const player = db.prepare('SELECT name FROM players WHERE id = ?').get([playerId]);
  db.prepare('DELETE FROM fixed_challenges WHERE player_id = ? AND challenge_id = ?').run([playerId, challengeId]);
  db.prepare('UPDATE players SET score = score - ? WHERE id = ?').run([challengePoints, playerId]);
  db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
    [`Défi "${challengeName}" annulé pour ${player.name} (-${challengePoints} pts)`]
  );
  res.json({ success: true });
});

// ─── Free challenges ───────────────────────────────────────────────────────

app.get('/api/challenges/free', (req, res) => {
  const challenges = db.prepare(`
    SELECT fc.*, p.name as player_name
    FROM free_challenges fc
    JOIN players p ON p.id = fc.player_id
    ORDER BY fc.created_at DESC
  `).all();
  res.json(challenges);
});

app.post('/api/challenges/free', (req, res) => {
  const { playerId, description, points } = req.body;
  if (!playerId || !description || !points) return res.status(400).json({ error: 'Paramètres manquants' });
  if (points < 1 || points > 5) return res.status(400).json({ error: 'Les points doivent être entre 1 et 5' });

  const player = db.prepare('SELECT * FROM players WHERE id = ?').get([playerId]);
  if (!player) return res.status(404).json({ error: 'Joueur introuvable' });

  const today = new Date().toISOString().split('T')[0];
  const existing = db.prepare(
    'SELECT * FROM free_challenges WHERE player_id = ? AND date = ?'
  ).get([playerId, today]);
  if (existing) return res.status(409).json({ error: `${player.name} a déjà soumis un défi libre aujourd'hui` });

  db.prepare('INSERT INTO free_challenges (player_id, description, points, date) VALUES (?, ?, ?, ?)').run(
    [playerId, description.trim(), points, today]
  );
  db.prepare('UPDATE players SET score = score + ? WHERE id = ?').run([points, playerId]);
  db.prepare('INSERT INTO action_log (description) VALUES (?)').run(
    [`Défi libre de ${player.name} : "${description.trim()}" (+${points} pts)`]
  );

  res.json({ success: true });
});

// ─── Log ───────────────────────────────────────────────────────────────────

app.get('/api/log', (req, res) => {
  const logs = db.prepare(
    'SELECT * FROM action_log ORDER BY created_at DESC LIMIT 150'
  ).all();
  res.json(logs);
});

// ─── Serve frontend in production ──────────────────────────────────────────

if (process.env.NODE_ENV === 'production') {
  const publicDir = path.resolve(__dirname, 'public');
  app.use(express.static(publicDir));
  app.get('*', (_req, res) => {
    res.sendFile('index.html', { root: publicDir });
  });
}

// ─── Start ─────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Berlin Games backend → http://localhost:${PORT}`);
});
