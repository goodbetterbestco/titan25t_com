const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {api,get,window}=require('./bend-sheet.cjs');
const {withRadius}=require('./bracket-radius.cjs');

const filename='enclosure_bracket_5.step';
const bracket=withRadius(fs.readFileSync(path.join(__dirname,'fixtures',filename),'utf8'),.328);
const steel=api.loadStock(bracket);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);

test('Air-bend lookup uses the radius-to-thickness bands, including inch conversion noise',()=>{
  for(const [family,low,mid] of [['mild',.38,.43],['stainless',.4,.45]]){
    assert.deepEqual([.124,.125+1e-15,.125001,.375,.375001].map(r=>api.estimatedK(family,r,.125)),
      [low,low,mid,mid,.5]);
  }
  for(const family of ['al6061','other'])assert.equal(api.estimatedK(family,.328,.25),null);
  assert.equal(api.estimatedK('mild',null,.25),null);
  assert.equal(api.estimatedK('mild',.328,0),null);
  const part=api.readPart(api.sampleText);
  const aluminum=api.planPart(part,api.loadStock("#1=MATERIAL_DESIGNATION('Aluminum 6061-T6',#2);"));
  assert.equal(aluminum.kSource,'Assumed');
  assert.equal(aluminum.kKey,null);
  assert.equal(aluminum.k,.410);
});

test('Only a matching, explicit stock and uniform tooling setup can use a saved measurement',t=>{
  const storage=new Map();
  window.localStorage={getItem:key=>storage.get(key)};
  t.after(()=>{delete window.localStorage});
  const stock={...steel,t:.25},tools={punch:'P2',die:'D1D'};
  const key=api.recommendRadius(steel.grade,.25,5).kKey;
  storage.set(key,'0.418');
  const measured=api.recommendRadius(steel.grade,.25,6);
  assert.equal(measured.k,.418);
  assert.equal(measured.kSource,'Measured');
  for(const [material,setup,uniform] of [
    [{...stock,assumed:true},tools,true],
    [{...stock,grade:'A1008'},tools,true],
    [{...stock,t:.251},tools,true],
    [stock,{...tools,punch:'P1'},true],
    [stock,{...tools,die:'D1C'},true],
    [stock,tools,false]
  ]){
    const rule=api.sheetMetalK(material,setup,.328,uniform);
    assert.equal(rule.k,.430);
    assert.equal(rule.kSource,'Estimated');
  }
  storage.set(key,'not a number');
  assert.equal(api.recommendRadius(steel.grade,.25,5).k,.430);
  storage.set(key,'0.418');
  api.showSheet('upload');
  api.loadPart(bracket,filename);
  assert.ok(api.prepareAnalysis());
  assert.equal(api.job.k,.418);
  assert.equal(api.job.kSource,'Measured');
  assert.deepEqual(api.job.flat,api.develop(api.job.part,.418));
  api.showSheet('pack');
  assert.match(get('setup').content,/Measured K-factor.*0\.418/);
  api.showSheet('hidden');
  api.invalidateK('unrelated setup');
  assert.ok(api.hasPassingPart());
  storage.delete(key);
  api.invalidateK(key);
  assert.ok(api.hasAcceptedPart());
  assert.equal(api.hasPassingPart(),false);
  assert.ok(api.prepareAnalysis());
  assert.equal(api.job.k,.430);
  assert.equal(api.job.kSource,'Estimated');
  api.showSheet('pack');
  assert.match(get('setup').content,/Estimated K-factor.*0\.430/);
});

test('A 1018 STEP uses the rule estimate for both allowances, developed length, gauge stops and printed settings',()=>{
  // Extend both legs by .001″ so the new X positions round to different
  // .005″ increments from the old fixed K = .410 in the printed shop pack.
  const raw=bracket.replaceAll(',-3.14));',',-3.141));').replaceAll(',-4.5));',',-4.501));');
  const rule=api.recommendRadius(steel.grade,.250,5);
  assert.equal(rule.radius,.328);
  assert.equal(rule.k,.430);
  api.showSheet('upload');
  api.loadPart(raw,filename);
  assert.equal(api.prepareAnalysis(),true,get('errors').textContent);
  api.showSheet('analysis');
  assert.ok(api.hasPassingPart());
  const {flat,rows,k}=api.job;
  assert.equal(k,rule.k);
  const allowance=Math.PI/2*(.328+.430*.250);
  close(flat.depth,2.641+3.5+4.001+2*allowance);
  for(const [id,leg] of [['B1',2.641],['B2',4.001]]){
    const row=rows.find(r=>r.id===id);
    close(row.b.ba,allowance);
    close(row.move.travel.contactX,leg+allowance/2);
    close(row.finger.to.x,leg+allowance/2);
  }
  api.showSheet('pack');
  assert.match(get('setup').content,/K-factor.*?0\.430/i);
  const stops=Array.from(get('moves').content.matchAll(/Position the back-gauge to \(X <strong class="calcValue">([\d.]+)″<\/strong>/g),m=>m[1]);
  assert.deepEqual(stops,['2.985','4.345']);
});

test('With the same 1018 radius, heavier stock moves into the smaller radius-to-thickness band',()=>{
  const rule=api.recommendRadius(steel.grade,.375,5);
  assert.equal(rule.radius,.328);
  assert.equal(rule.k,.380);
  const plan=api.planPart({...api.readPart(bracket),t:.375},steel);
  assert.equal(plan.k,rule.k);
  for(const bend of plan.flat.bends)close(bend.ba,Math.PI/2*(.328+.380*.375));
});

test('The stainless sheet metal rule applies to all four bends and both dimensions of a box blank',()=>{
  const stock=api.loadStock("#1=MATERIAL_DESIGNATION('Stainless steel, 304 annealed',#2);");
  const box=api.boxGeometry({...api.readPart(api.boxText),t:.125,r:.21504});
  const rule=api.recommendRadius(stock.grade,box.t,Math.max(box.baseX,box.baseY));
  assert.equal(rule.k,.450);
  const {flat,k}=api.planPart(box,stock);
  assert.equal(k,rule.k);
  const allowance=Math.PI/2*(box.r+.450*box.t);
  const arm=box.height-box.r-box.t+allowance;
  close(flat.width,box.baseX+2*arm);
  close(flat.depth,box.baseY+2*arm);
  assert.equal(flat.bends.length,4);
  for(const bend of flat.bends)close(bend.ba,allowance);
});
