const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Run the real offline sheet. Only the DOM and display clock are simulated.
const src = fs.readFileSync(path.join(__dirname, '..', 'Titan25T_Part_Review.html'), 'utf8');
const [markup, script] = src.split('<script>');
const [page, modeling] = script.split('</script>');
const elements = new Map();
function get(id) {
  assert.ok(elements.has(id), 'Missing element ' + id);
  return elements.get(id);
}
function element(id) {
  return {
    id, style: {}, attrs: {}, rows: [], classList:{add() {}, remove() {}},
    append(child) { child.parentNode = this; },
    cloneNode() { return element('headerCopy'); },
    removeAttribute(key) { delete this.attrs[key]; },
    setAttribute(key, value) { this.attrs[key] = String(value); },
    click() { this.onclick(); },
    set innerHTML(value) {
      this.content = value;
      if (id === 'moves') {
        this.rows = Array.from(value.matchAll(/data-move="(\d+)"/g), ([, move]) =>
          Object.assign(element('row'), { dataset: { move }, closest() { return this; } }));
      }
    },
    querySelectorAll(selector) {
      if (id === 'moves' && selector === '.repeatHeading')
        return Array.from(this.content.matchAll(/class="repeatHeading"/g), () => element('headingSlot'));
      if (id === 'headerCopy') return [];
      assert.equal(selector, '.bend');
      return this.rows;
    },
  };
}
for (const [, id] of (markup + modeling).matchAll(/ id="(\w+)"/g)) elements.set(id, element(id));
const document = { getElementById: get, addEventListener(name, fn) { this[name] = fn; } };
const window = {print() {}};
const pending = new Map();
let serial = 0;
function nextFrame(fn) { pending.set(++serial, fn); return serial; }
function tick(now) {
  assert.equal(pending.size, 1);
  const [id, fn] = pending.entries().next().value;
  pending.delete(id);
  fn(now);
}
const api = new Function('document', 'window', 'requestAnimationFrame', 'cancelAnimationFrame', page + `
  return {plasmaName, plasmaPreset, plasmaPlan, plasmaTools, cuttingStock, cuttingPartKey, Motion, crsText, boxText, sampleText, readPart, develop, boxGeometry, stripPattern, boxPattern,
          machineLimits, capacityRows, evaluateBend, reviewLoads, toolingInventory, reviewHoles, featureRows, cuttingRadiusNotice, recommendRadius, radiusNumber,
          estimatedK, sheetMetalK, measuredK, invalidateK,
          loadPart, openFile, loadStock, hasAcceptedPart, hasPassingPart, prepareAnalysis, planPart, bendRows, setupChanges, fingerAdjustment, frameAt,
          poseFor, bendMs, showFrame, showSheet, dim, gaugeDim, facesFor, projectAt, rasterize,
          get job(){return job}, get elapsed(){return elapsed}};
`)(document, window, nextFrame, id => pending.delete(id));
// Keep the surrounding row and SVG markup intact in checks of instruction text.
const plainValues = html => html.replace(/<strong class="calcValue">([^<]*)<\/strong>/g,'$1');
module.exports = { src, api, get, document, window, pending, tick, plainValues };
