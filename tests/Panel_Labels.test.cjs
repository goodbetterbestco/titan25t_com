const {test} = require('node:test');
const assert = require('node:assert/strict');
const {api} = require('./bend-sheet.cjs');

function diagram(part, letters) {
  const flat = api.develop(part, .41);
  const svg = part.kind === 'box' ? api.boxPattern(flat) : api.stripPattern(flat);
  const panels = {};
  for (const [, tag, letter] of svg.matchAll(/<text ([^>]*data-panel="[^"]+"[^>]*)>([^<]*)<\/text>/g)) {
    assert.equal(tag.match(/data-panel="([^"]+)"/)[1], letter);
    assert.ok(!panels[letter], 'Duplicate panel ' + letter);
    panels[letter] = {x: Number(tag.match(/\bx="([^"]+)"/)[1]), y: Number(tag.match(/\by="([^"]+)"/)[1])};
  }
  assert.equal(Object.keys(panels).sort().join(''), letters);
  const bends = Array.from(svg.matchAll(/<line ([^>]*stroke-dasharray[^>]*)>/g), ([, tag]) =>
    ({x: Number(tag.match(/x1="([^"]+)"/)[1]), y: Number(tag.match(/y1="([^"]+)"/)[1])}));
  return {...panels, bends};
}

test('Angle labels A on the long base and B beyond the single bend', () => {
  const part = api.readPart(api.sampleText);
  const {A, B, bends: [fold]} = diagram({...part, bends: [part.bends[0]], holes: []}, 'AB');
  assert.ok(A.y < fold.y && fold.y < B.y);
});

test('A channel keeps A between bends and clear of a centered hole', () => {
  const part = api.readPart(api.sampleText);
  const center = diagram({...part, holes: []}, 'ABC').A;
  const holes = [{x: part.width / 2, y: part.web / 2, r: .25}];
  const {A, B, C, bends: [first, second]} = diagram({...part, holes}, 'ABC');
  assert.ok(C.y < second.y && second.y < A.y && A.y < first.y && first.y < B.y);
  assert.notDeepEqual(A, center);
});

test('Box flanges B through E surround base A at their original numbered bends', () => {
  const {A, B, C, D, E, bends: [front, back, left, right]} = diagram(api.readPart(api.boxText), 'ABCDE');
  assert.ok(C.y < back.y && back.y < A.y && A.y < front.y && front.y < B.y);
  assert.ok(D.x < left.x && left.x < A.x && A.x < right.x && right.x < E.x);
});
