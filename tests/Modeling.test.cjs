const {test} = require('node:test');
const assert = require('node:assert/strict');
const {src} = require('./bend-sheet.cjs');

const key = 'titan25t.modeling.v4';
const legacyKey = 'titan25t.modeling.v1';
const modeling = src.split('<main id="modeling"')[1].split('</main>')[0];
const legacyStore = data => new Map([[legacyKey, JSON.stringify(data)]]);

function worksheet(storage = new Map(), confirm = () => true) {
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
    get, {createElement: element}, window, {hash:'#modeling'}, localStorage, () => paused=true, confirm);
  assert.ok(paused && get('sheetView').hidden && !get('modeling').hidden);
  return get;
}

function fill(get, id, value) {
  const field = get(id);
  field.value = value;
  field.oninput({target:field});
}
function check(get, id, checked = true) {
  get('mSteps').onchange({target:{checked,dataset:{id}}});
}
const steps = get => get('mLead').innerHTML + get('mTail').innerHTML;

test('Modeling only asks for material ID and nominal thickness after the paper steps',()=>{
  assert.deepEqual(Array.from(modeling.matchAll(/<input\b[^>]*\bid="([^"]+)"/g),m=>m[1]), ['mMaterial','mNominal']);
  assert.match(modeling,/Material ID/i);
  assert.match(modeling,/Nominal thickness/i);
  assert.match(modeling,/Reset checklist/i);
  assert.doesNotMatch(modeling,/<textarea|<select|mCalc|mPrior|New job/i);
  assert.doesNotMatch(src,/Fusion_Sheet_Metal\.pdf/i);
  const get=worksheet();
  const [paper,site]=get('mLead').innerHTML.split('<small>Titan25T website</small>');
  assert.equal((paper.match(/data-id=/g)||[]).length,4);
  assert.doesNotMatch(paper,/Titan25T|Modeling|Fusion|BendControl/);
  assert.match(site,/Material ID/i);
  assert.match(site,/Nominal thickness/i);
});

test('Stock details persist as plain text across stage changes and reloads',()=>{
  const store=new Map();
  let get=worksheet(store);
  const material='<b>A1008</b>';
  fill(get,'mMaterial',material);
  fill(get,'mNominal','0.125');
  get('mNext').onclick();
  get=worksheet(store);
  assert.equal(get('mFields').hidden,true);
  assert.ok(get('mSummary').textContent.includes(material));
  assert.match(get('mSummary').textContent,/0\.125/);
  get('mPrev').onclick();
  assert.equal(get('mFields').hidden,false);
  assert.equal(get('mMaterial').value,material);
  assert.equal(get('mNominal').value,'0.125');
});

test('Reset can be cancelled and clears both fields and progress only after confirmation',()=>{
  const store=new Map();
  let get=worksheet(store,()=>false);
  fill(get,'mMaterial','A1008');
  fill(get,'mNominal','0.125');
  check(get,'0-0');
  get('mNext').onclick();
  const before=store.get(key);
  get('mNew').onclick();
  assert.equal(store.get(key),before);
  get=worksheet(store);
  assert.equal(get('mProgress').value,1);
  get('mNew').onclick();
  get=worksheet(store);
  assert.equal(get('mFields').hidden,false);
  assert.equal(get('mProgress').value,0);
  assert.equal(get('mMaterial').value,'');
  assert.equal(get('mNominal').value,'');
});

test('Stock details and checkmarks still work in the current tab with storage blocked',()=>{
  const get=worksheet(null);
  fill(get,'mMaterial','A1008');
  fill(get,'mNominal','0.125');
  check(get,'0-0');
  get('mNext').onclick();
  assert.match(get('mSummary').textContent,/A1008.*0\.125/);
  assert.equal(get('mProgress').value,1);
  assert.match(get('mStatus').textContent,/unavailable/i);
  get('mPrev').onclick();
  check(get,'0-0',false);
  assert.equal(get('mProgress').value,0);
});

test('All 53 workflow tasks are checkable and the nine Reference steps are read-only',()=>{
  const get=worksheet();
  assert.equal(get('mProgress').max,53);
  let done=0;
  for(const [i,n] of [9,9,8,7,10,10,9].entries()){
    get('mNav').children[i].onclick();
    const rendered=steps(get);
    assert.equal(get('mFields').hidden,i!==0);
    assert.match(rendered,/^<h2><small>[^<]+<\/small>[^<]+<\/h2>/);
    assert.doesNotMatch(rendered,/undefined|\*|job record|stock record|At the bench|Notes for this stage|five fields|calculator|<textarea|<select/i);
    const numbers=Array.from(rendered.matchAll(/class="mNum">(\d+)</g),m=>Number(m[1]));
    assert.deepEqual(numbers,Array.from({length:n},(_,j)=>j+1));
    const ids=Array.from(rendered.matchAll(/data-id="([^"]+)"/g),m=>m[1]);
    if(i===6){
      assert.doesNotMatch(rendered,/<input|data-id=/);
    }else{
      assert.deepEqual(ids,Array.from({length:n},(_,j)=>i+'-'+j));
      assert.equal((rendered.match(/<input\b/g)||[]).length,n);
      for(const id of ids)check(get,id);
      done+=n;
    }
    assert.equal(get('mProgress').value,done);
  }
  assert.equal(done,53);
});

test('Reference returns to the originating stage, including after a reload',()=>{
  const store=new Map();
  const get=worksheet(store);
  get('mNav').children[4].onclick();
  get('mNav').children[6].onclick();
  const again=worksheet(store);
  assert.match(again('mNext').textContent,/Return to BendControl/);
  again('mNext').onclick();
  assert.equal(again('mStage').textContent,'STAGE 05 / 06');
});

test('Version 3 migration retains stock and workflow progress without copying retired fields',()=>{
  const store=legacyStore({version:3,stage:6,resume:4,checked:{'1-0':true,'3-2':true,'6-0':true},
    material:'A1008',nominal:'0.125',name:'Old job',range:'0.119–0.121',thickness:'0.120',die:'1.378',notes:{1:'Old notes'}});
  const backup=store.get(legacyKey);
  const get=worksheet(store);
  assert.equal(get('mProgress').value,2);
  get('mNext').onclick();
  const saved=JSON.parse(store.get(key));
  assert.equal(saved.version,4);
  assert.equal(saved.stage,4);
  assert.equal(saved.material,'A1008');
  assert.equal(saved.nominal,'0.125');
  assert.equal(saved.checked['1-0'],true);
  assert.equal(saved.checked['3-2'],true);
  assert.ok(!('6-0' in saved.checked));
  assert.deepEqual(Object.keys(saved).sort(),['checked','material','nominal','resume','stage','version']);
  assert.equal(store.get(legacyKey),backup);
  assert.equal(worksheet(store)('mProgress').value,2);
  get('mNew').onclick();
  const reset=worksheet(store);
  assert.equal(reset('mProgress').value,0);
  assert.equal(reset('mMaterial').value,'');
  assert.equal(reset('mNominal').value,'');
  assert.equal(store.get(legacyKey),backup);
});

test('Original worksheets retain unrelated progress without carrying over superseded tasks',()=>{
  const store=legacyStore({stage:0,checked:{'0-0':true,'0-4':true,'0-8':true,'2-1':true},
    notes:{0:'Bracket'},name:'A',thickness:'0.120',die:'1.378'});
  const get=worksheet(store);
  assert.equal(get('mProgress').value,2);
  assert.equal(get('mMaterial').value,'');
  assert.equal(get('mNominal').value,'');
  check(get,'0-4');
  assert.equal(worksheet(store)('mProgress').value,3);
});

test('Version 2 migration associates completed import checks with the revised steps',()=>{
  const store=legacyStore({version:2,stage:0,checked:{'0-0':true,'0-1':true,'0-2':true,'0-4':true,'2-4':true,'2-6':true},
    notes:{0:'Drawing'},name:'Tray',material:'CRS',nominal:'0.125',range:'0.119–0.121',thickness:'0.120'});
  const get=worksheet(store);
  assert.equal(get('mMaterial').value,'CRS');
  assert.equal(get('mNominal').value,'0.125');
  for(const j of [4,5,6])assert.match(steps(get),new RegExp('data-id="0-'+j+'" checked'));
  assert.doesNotMatch(steps(get),/data-id="0-[78]" checked/);
  get('mNav').children[2].onclick();
  assert.doesNotMatch(steps(get),/data-id="2-4" checked/);
  assert.match(steps(get),/data-id="2-7" checked/);
  assert.equal(worksheet(store)('mProgress').value,get('mProgress').value);
});
