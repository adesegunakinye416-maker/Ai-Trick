import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDualMarqueeRows } from './creationMarquee';

test('buildDualMarqueeRows returns empty rows for empty input', () => {
  assert.deepEqual(buildDualMarqueeRows([]), { topRow: [], bottomRow: [] });
});

test('buildDualMarqueeRows splits 6 genres into top 3 and bottom 3 filled to avoid wide-screen gaps', () => {
  const genres = ['cinema', 'action', 'horror', 'ads', 'animation', 'visuals'];
  const { topRow, bottomRow } = buildDualMarqueeRows(genres, 4);

  assert.ok(topRow.length >= 4);
  assert.ok(bottomRow.length >= 4);
  assert.ok(topRow.includes('cinema'));
  assert.ok(topRow.includes('action'));
  assert.ok(topRow.includes('horror'));
  assert.ok(bottomRow.includes('ads'));
  assert.ok(bottomRow.includes('animation'));
  assert.ok(bottomRow.includes('visuals'));
});

test('buildDualMarqueeRows keeps single-category filter populated on both opposite rows', () => {
  const single = ['horror-clip'];
  const { topRow, bottomRow } = buildDualMarqueeRows(single, 4);

  assert.equal(topRow.length, 4);
  assert.equal(bottomRow.length, 4);
  assert.equal(topRow[0], 'horror-clip');
  assert.equal(bottomRow[0], 'horror-clip');
});
