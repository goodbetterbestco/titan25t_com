const {test} = require('node:test');
const assert = require('node:assert/strict');
const {src} = require('./bend-sheet.cjs');

function worksheet(storage = new Map()) {
  const nodes = {};
  function element() {
    const children = [], fields = {};
    return {
      children, append: child => children.push(child),
      querySelector: s => fields[s] ??= {},
      classList: {toggle() {}}, setAttribute() {}, removeAttribute() {},
      focus() {}, scrollIntoView() {}
    };
  }
  const get = id => nodes[id] ??= element();
  let paused = false;
  const window = {scrollTo() {}, addEventListener() {}};
  const localStorage = {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v)};
  const script = src.split('<script>')[2].split('</script>')[0];
  new Function('$','document','window','location','localStorage','pause','confirm',script)(
    get, {createElement: element}, window, {hash:'#modeling'}, localStorage, () => paused=true, () => true);
  assert.ok(paused && get('sheetView').hidden && !get('modeling').hidden);
  return get;
}

test('Modeling keeps job and stage notes across reloads and excludes reference checks',()=>{
  const store = new Map();
  let get = worksheet(store);
  assert.equal(get('mProgress').max,53);
  get('mName').value='Part 1';get('mName').oninput();
  get('mNotes').oninput({target:{value:'Check flange'}});
  const check = id => get('mSteps').onchange({target:{checked:true,dataset:{id}}});
  check('0-0');
  get('mNav').children[6].onclick();
  check('6-0');
  get = worksheet(store);
  assert.equal(get('mProgress').value,1);
  assert.equal(get('mNotes').value,'');
  assert.equal(get('mName').value,'Part 1');
  get('mNext').onclick();
  assert.equal(get('mNotes').value,'Check flange');
  get('mNew').onclick();
  assert.equal(worksheet(store)('mProgress').value,0);
});

test('Stock calculations work with browser storage blocked',()=>{
  const get=worksheet(null);
  get('mThickness').value='0.120';get('mThickness').oninput();
  get('mDie').value='0.95';get('mDie').oninput();
  assert.match(get('mCalc').textContent,/below/);
  get('mDie').value='1.378';get('mDie').oninput();
  assert.match(get('mCalc').textContent,/0.96″.*1.0335″/);
  assert.doesNotMatch(get('mCalc').textContent,/below/);
  assert.match(get('mStatus').textContent,/unavailable/);
});
