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
  get('mNav').children[3].onclick();
  get('mDie').value='0.95';get('mDie').oninput();
  assert.match(get('mCalc').textContent,/below/);
  get('mDie').value='1.378';get('mDie').oninput();
  assert.match(get('mCalc').textContent,/0.96″.*1.0335″/);
  assert.doesNotMatch(get('mCalc').textContent,/below/);
  assert.match(get('mStatus').textContent,/unavailable/);
});

test('Stock entries persist across stages and the optional die check stays in review',()=>{
  const store=new Map();
  let get=worksheet(store);
  assert.equal(get('mFields').hidden,false);
  assert.equal(get('mReview').hidden,true);
  for(const [id,value] of Object.entries({mMaterial:'CRS',mRange:'0.119–0.121',mNominal:'0.125',mThickness:'0.120'})){
    get(id).value=value;
    get(id).oninput();
  }
  get('mNext').onclick();
  assert.equal(get('mFields').hidden,true);
  assert.match(get('mSummary').textContent,/CRS.*0.120.*0.125.*0.119–0.121/);
  get('mNav').children[3].onclick();
  get=worksheet(store);
  assert.equal(get('mReview').hidden,false);
  assert.match(get('mCalc').textContent,/0.96″/);
  get('mNew').onclick();
  for(const id of ['mMaterial','mNominal','mRange','mThickness','mDie'])assert.equal(get(id).value,'');
});

test('Earlier jobs retain notes and unrelated checks without marking new Fusion steps done',()=>{
  const old={stage:0,checked:{'0-0':true,'0-4':true,'0-8':true,'2-1':true},notes:{0:'Bracket'},name:'A',thickness:'0.120',die:'1.378'};
  const store=new Map([['titan25t.modeling.v1',JSON.stringify(old)]]);
  const get=worksheet(store);
  assert.equal(get('mProgress').value,2);
  assert.equal(get('mNotes').value,'Bracket');
  assert.equal(get('mMaterial').value,'');
  get('mSteps').onchange({target:{checked:true,dataset:{id:'0-4'}}});
  assert.equal(worksheet(store)('mProgress').value,3);
});
