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

test('All 62 steps have a location and unique checkboxes in reading order',()=>{
  const get=worksheet();
  let count=0;
  for(const [i,n] of [9,9,8,7,10,10,9].entries()){
    get('mNav').children[i].onclick();
    const rendered=get('mLead').innerHTML+get('mTail').innerHTML;
    assert.match(rendered,/^<h2><small>[^<]+<\/small>[^<]+<\/h2>/);
    assert.doesNotMatch(rendered,/undefined|\*|job record|stock record|At the bench/i);
    const ids=Array.from(rendered.matchAll(/data-id="([^"]+)"/g),m=>m[1]);
    assert.deepEqual(ids,Array.from({length:n},(_,j)=>i+'-'+j));
    for(const id of ids)get('mSteps').onchange({target:{checked:true,dataset:{id}}});
    count+=ids.length;
  }
  assert.equal(count,62);
  assert.equal(get('mProgress').value,53);
  assert.doesNotMatch(src,/Fusion_Sheet_Metal\.pdf/i);
});

test('Paper instructions precede website fields and earlier notes remain plain text',()=>{
  const get=worksheet();
  const [paper,site]=get('mLead').innerHTML.split('<small>Titan25T website</small>');
  assert.equal((paper.match(/data-id=/g)||[]).length,4);
  assert.doesNotMatch(paper,/Titan25T|Modeling|Fusion|BendControl/);
  assert.match(site,/Thickness for Fusion/);
  assert.match(get('mTail').innerHTML,/Notes for this stage/);
  const notes='<b>0.120</b> inside radius';
  get('mNotes').oninput({target:{value:notes}});
  get('mNext').onclick();
  assert.equal(get('mPrior').hidden,false);
  assert.ok(get('mPriorText').textContent.includes(notes));
  get('mNotes').oninput({target:{value:'Check K-factor'}});
  get('mNav').children[5].onclick();
  assert.match(get('mPriorText').textContent,/inside radius[\s\S]*Check K-factor/);
  get('mNew').onclick();
  assert.equal(get('mPriorText').textContent,'');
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

test('Migration associates completed checks with the revised steps',()=>{
  const prior={version:2,stage:0,checked:{'0-0':true,'0-1':true,'0-2':true,'0-4':true,'2-4':true,'2-6':true},
    notes:{0:'Drawing'},name:'Tray',material:'CRS',nominal:'0.125',range:'0.119–0.121',thickness:'0.120'};
  const store=new Map([['titan25t.modeling.v1',JSON.stringify(prior)]]);
  const get=worksheet(store);
  assert.match(get('mLead').innerHTML,/data-id="0-6" checked/);
  assert.doesNotMatch(get('mTail').innerHTML,/ checked/);
  get('mNav').children[2].onclick();
  assert.doesNotMatch(get('mLead').innerHTML,/data-id="2-4" checked/);
  assert.match(get('mLead').innerHTML,/data-id="2-7" checked/);
  assert.equal(worksheet(store)('mProgress').value,get('mProgress').value);
});
