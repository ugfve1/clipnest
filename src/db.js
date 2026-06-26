const fs = require('node:fs');
const path = require('node:path');
const initSqlJs = require('sql.js');
const { normalizeClipText, shouldCaptureText } = require('./clipboard');

let sqlPromise;

function getSqlJs() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: (file) => path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', file)
    });
  }

  return sqlPromise;
}

async function createClipDatabase({ filePath } = {}) {
  const SQL = await getSqlJs();
  const database = filePath && fs.existsSync(filePath)
    ? new SQL.Database(fs.readFileSync(filePath))
    : new SQL.Database();
  const clipDb = new ClipDatabase(database, filePath);
  clipDb.initialize();
  return clipDb;
}

class ClipDatabase {
  constructor(database, filePath) {
    this.database = database;
    this.filePath = filePath;
  }

  initialize() {
    this.database.run(`
      CREATE TABLE IF NOT EXISTS clips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        normalized_content TEXT NOT NULL UNIQUE,
        favorite INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        last_used_at TEXT,
        use_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_clips_favorite_created
        ON clips (favorite DESC, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_clips_normalized
        ON clips (normalized_content);
    `);
    this.save();
  }

  insertClip(content, now = new Date().toISOString()) {
    if (!shouldCaptureText(content)) {
      return { created: false, ignored: true };
    }

    const normalized = normalizeClipText(content);
    const existing = this.getByNormalized(normalized);

    if (existing) {
      this.database.run(
        'UPDATE clips SET content = ?, created_at = ? WHERE id = ?',
        [content, now, existing.id]
      );
      this.save();
      return { ...this.getById(existing.id), created: false };
    }

    this.database.run(
      'INSERT INTO clips (content, normalized_content, created_at) VALUES (?, ?, ?)',
      [content, normalized.toLowerCase(), now]
    );
    const id = Number(this.database.exec('SELECT last_insert_rowid() AS id')[0].values[0][0]);
    this.prune();
    this.save();
    return { ...this.getById(id), created: true };
  }

  getByNormalized(normalized) {
    return this.queryOne(
      'SELECT * FROM clips WHERE normalized_content = ?',
      [normalized.toLowerCase()]
    );
  }

  getById(id) {
    return this.queryOne('SELECT * FROM clips WHERE id = ?', [id]);
  }

  searchClips(query, limit = 50) {
    const normalized = normalizeClipText(query || '').toLowerCase();
    const sql = normalized
      ? `SELECT * FROM clips
         WHERE normalized_content LIKE ?
         ORDER BY favorite DESC, COALESCE(last_used_at, created_at) DESC, use_count DESC
         LIMIT ?`
      : `SELECT * FROM clips
         ORDER BY favorite DESC, COALESCE(last_used_at, created_at) DESC, use_count DESC
         LIMIT ?`;
    const params = normalized ? [`%${normalized}%`, limit] : [limit];
    return this.queryAll(sql, params);
  }

  setFavorite(id, favorite) {
    this.database.run('UPDATE clips SET favorite = ? WHERE id = ?', [favorite ? 1 : 0, id]);
    this.save();
    return this.getById(id);
  }

  markUsed(id, now = new Date().toISOString()) {
    this.database.run(
      'UPDATE clips SET last_used_at = ?, use_count = use_count + 1 WHERE id = ?',
      [now, id]
    );
    this.save();
    return this.getById(id);
  }

  clearNonFavorites() {
    this.database.run('DELETE FROM clips WHERE favorite = 0');
    this.save();
  }

  prune(maxRows = 5000) {
    this.database.run(
      `DELETE FROM clips
       WHERE id IN (
         SELECT id FROM clips
         WHERE favorite = 0
         ORDER BY created_at ASC
         LIMIT MAX((SELECT COUNT(*) FROM clips) - ?, 0)
       )`,
      [maxRows]
    );
  }

  save() {
    if (!this.filePath) {
      return;
    }

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, Buffer.from(this.database.export()));
  }

  queryOne(sql, params = []) {
    return this.queryAll(sql, params)[0] || null;
  }

  queryAll(sql, params = []) {
    const statement = this.database.prepare(sql);
    statement.bind(params);
    const rows = [];
    while (statement.step()) {
      rows.push(statement.getAsObject());
    }
    statement.free();
    return rows;
  }
}

module.exports = {
  ClipDatabase,
  createClipDatabase
};
