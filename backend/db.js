const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'berlin-games.db');

// Clean up stale lock directory left by abrupt shutdowns (Windows)
const lockDir = DB_PATH + '.lock';
if (fs.existsSync(lockDir)) {
  try { fs.rmdirSync(lockDir, { recursive: true }); } catch {}
}

const db = new Database(DB_PATH);
db.exec('PRAGMA journal_mode = DELETE');
db.exec('PRAGMA busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    score INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS activity_rankings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    position INTEGER NOT NULL,
    points INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS fixed_challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    challenge_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(player_id, challenge_id)
  );

  CREATE TABLE IF NOT EXISTS free_challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    description TEXT NOT NULL,
    points INTEGER NOT NULL,
    date TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS action_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const playerCount = db.prepare('SELECT COUNT(*) as count FROM players').get();
if (playerCount.count === 0) {
  const players = ['Julian', 'Clément 1', 'Clément 2', 'Thomas', 'Yanis', 'Alexis', 'Quentin'];
  const insert = db.prepare('INSERT INTO players (name, score) VALUES (?, 0)');
  players.forEach(name => insert.run([name]));
  console.log('✅ Joueurs initialisés');
}

module.exports = db;
