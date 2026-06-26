const test = require('node:test');
const assert = require('node:assert/strict');

const { createClipDatabase } = require('../src/db');

test('insertClip deduplicates normalized content and updates timestamp', async () => {
  const db = await createClipDatabase();

  const first = db.insertClip('Hello', '2026-01-01T00:00:00.000Z');
  const second = db.insertClip(' Hello ', '2026-01-01T00:01:00.000Z');
  const rows = db.searchClips('');

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].content, ' Hello ');
  assert.equal(rows[0].created_at, '2026-01-01T00:01:00.000Z');
});

test('favorites sort first and persist when clearing non-favorites', async () => {
  const db = await createClipDatabase();

  const oldClip = db.insertClip('old clip', '2026-01-01T00:00:00.000Z');
  const favoriteClip = db.insertClip('favorite clip', '2026-01-01T00:01:00.000Z');
  db.setFavorite(favoriteClip.id, true);
  db.clearNonFavorites();

  const rows = db.searchClips('');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, favoriteClip.id);
  assert.equal(rows[0].favorite, 1);
  assert.ok(oldClip.id);
});

test('copy usage updates last_used_at and use_count', async () => {
  const db = await createClipDatabase();
  const clip = db.insertClip('copy me', '2026-01-01T00:00:00.000Z');

  const used = db.markUsed(clip.id, '2026-01-01T00:05:00.000Z');

  assert.equal(used.use_count, 1);
  assert.equal(used.last_used_at, '2026-01-01T00:05:00.000Z');
});

test('search filters by normalized content', async () => {
  const db = await createClipDatabase();

  db.insertClip('alpha command', '2026-01-01T00:00:00.000Z');
  db.insertClip('beta note', '2026-01-01T00:01:00.000Z');

  const rows = db.searchClips('ALPHA');

  assert.equal(rows.length, 1);
  assert.equal(rows[0].content, 'alpha command');
});
