import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTIFACTS } from './catalog';
import {
  clampExplode,
  clampScale,
  createInitialState,
  filterArtifacts,
  formatIndexLabel,
  getDefaultLightingForMode,
  parseFavoritesJson,
  selectArtifact,
  selectCollection,
  serializeFavorites,
  stepArtifactId,
  toggleFavorite,
} from './state';

test('filterArtifacts returns all exhibits for "all" and scoped items per collection', () => {
  assert.equal(filterArtifacts('all').length, ARTIFACTS.length);
  const antiquity = filterArtifacts('antiquity');
  assert.equal(antiquity.length, 2);
  assert.ok(antiquity.every((item) => item.collection === 'antiquity'));
});

test('stepArtifactId wraps forward and backward within the active collection', () => {
  const first = ARTIFACTS[0].id;
  const last = ARTIFACTS[ARTIFACTS.length - 1].id;
  assert.equal(stepArtifactId(first, -1, 'all'), last);
  assert.equal(stepArtifactId(last, 1, 'all'), first);

  const ceramics = filterArtifacts('ceramics');
  assert.equal(stepArtifactId(ceramics[0].id, 1, 'ceramics'), ceramics[1].id);
  assert.equal(stepArtifactId(ceramics[0].id, -1, 'ceramics'), ceramics[1].id);
  assert.equal(
    stepArtifactId('non-existent', 1, 'ceramics'),
    ceramics[0].id,
  );
});

test('toggleFavorite adds, removes, and ignores unknown IDs', () => {
  const id = ARTIFACTS[1].id;
  assert.deepEqual(toggleFavorite([], id), [id]);
  assert.deepEqual(toggleFavorite([id], id), []);
  assert.deepEqual(toggleFavorite([id], 'unknown-item'), [id]);
});

test('favorites serialization round-trips safely and rejects corrupt input', () => {
  const raw = serializeFavorites([
    ARTIFACTS[0].id,
    ARTIFACTS[0].id,
    'bad-id',
    ARTIFACTS[2].id,
  ]);
  assert.deepEqual(parseFavoritesJson(raw), [ARTIFACTS[0].id, ARTIFACTS[2].id]);
  assert.deepEqual(parseFavoritesJson('{invalid json'), []);
  assert.deepEqual(parseFavoritesJson(null), []);
});

test('clampScale and clampExplode enforce bounds and handle non-finite values', () => {
  assert.equal(clampScale(0.1), 0.5);
  assert.equal(clampScale(3.5), 1.9);
  assert.equal(clampScale(1.234), 1.23);
  assert.equal(clampScale(Number.NaN), 1);

  assert.equal(clampExplode(-0.4), 0);
  assert.equal(clampExplode(2.0), 1);
  assert.equal(clampExplode(0.456), 0.46);
  assert.equal(clampExplode(Number.POSITIVE_INFINITY), 0);
});

test('selectCollection updates active artifact only if filtered out', () => {
  const initial = createInitialState();
  const kept = selectCollection(
    { ...initial, activeArtifactId: 'armillary-sphere', explode: 0.6 },
    'celestial',
  );
  assert.equal(kept.activeArtifactId, 'armillary-sphere');
  assert.equal(kept.explode, 0.6);

  const switched = selectCollection(
    { ...initial, activeArtifactId: 'armillary-sphere', explode: 0.6 },
    'antiquity',
  );
  assert.equal(switched.activeArtifactId, 'corinthian-bust');
  assert.equal(switched.explode, 0);
});

test('selectArtifact resets dissect state and restores exhibit default scale', () => {
  const initial = { ...createInitialState(), explode: 0.85, scale: 1.7 };
  const target = ARTIFACTS.find((a) => a.id === 'marine-chronometer')!;
  const next = selectArtifact(initial, target.id);
  assert.equal(next.activeArtifactId, target.id);
  assert.equal(next.explode, 0);
  assert.equal(next.scale, target.defaultScale);
});

test('formatIndexLabel and getDefaultLightingForMode return expected labels', () => {
  assert.equal(formatIndexLabel('armillary-sphere', 'all'), '1 / 6');
  assert.equal(formatIndexLabel('ming-amphora', 'ceramics'), '1 / 2');
  assert.equal(getDefaultLightingForMode('gallery'), 'spotlight');
  assert.equal(getDefaultLightingForMode('full'), 'daylight');
});
