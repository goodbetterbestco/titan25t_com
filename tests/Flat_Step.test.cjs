const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api}=require('./bend-sheet.cjs');
const {flatStep}=require('./flat-step.cjs');

test('A rectangular blank has no bends and retains the 1018 material label',()=>{
  const raw=flatStep({hole:false});
  const part=api.readPart(raw);
  assert.equal(part.kind,'flat');
  assert.equal(part.sourceUnit,'in');
  assert.equal(part.t,.25);
  assert.deepEqual(part.bends,[]);
  assert.deepEqual(part.holes,[]);
  assert.equal(api.loadStock(raw).grade,'Steel, AISI 1018, Cold Drawn');
});

test('A rotated metric plate distinguishes a through-hole from a slot with round ends',()=>{
  const raw=flatStep({mm:true,rotate:true,t:.125,slot:true});
  const reversed=raw.replace(/CLOSED_SHELL\('',\(([^)]+)\)/,
    (_,faces)=>"CLOSED_SHELL('',("+faces.split(',').reverse().join(',')+")");
  assert.notEqual(raw,reversed);
  for(const file of [raw,reversed]){
    const part=api.readPart(file);
    assert.equal(part.kind,'flat');
    assert.equal(part.sourceUnit,'mm');
    assert.ok(Math.abs(part.t-.125)<1e-8);
    assert.deepEqual(part.bends,[]);
    assert.equal(part.holes.length,1);
    assert.ok(Math.abs(part.holes[0].r-.25)<1e-8);
  }
});

test('A circular outside contour is not a through-hole',()=>{
  const plate=api.readPart(flatStep({outline:[[5,2,3,2]]}));
  assert.equal(plate.kind,'flat');
  assert.equal(plate.t,.25);
  assert.equal(plate.holes.length,1);
  assert.equal(plate.holes[0].r,.25);
});

test('A blind pocket, a missing side and a tall angle extrusion cannot bypass bend validation',()=>{
  const open=flatStep().replace(/CLOSED_SHELL\('',\(#\d+,/,"CLOSED_SHELL('',(");
  assert.notEqual(open,flatStep());
  const angle=flatStep({outline:[[0,0],[3,0],[3,.25],[.25,.25],[.25,2],[0,2]],t:8,hole:false});
  for(const file of [flatStep({blind:true}),open,angle])assert.throws(()=>api.readPart(file));
});

test('Flat uploads enable only cutting, with per-part stock, features and checklist state',async()=>{
  const load=raw=>api.openFile({name:'blank.step',text:async()=>raw});
  api.showSheet('upload');
  await load(flatStep());
  assert.equal(api.hasAcceptedPart(),true);
  assert.equal(api.prepareAnalysis(),false);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(api.job,null);
  assert.equal(api.currentTitanProgram(),null);
  assert.equal(api.cuttingStock().t,.25);
  const first=api.cuttingPartKey();
  assert.ok(Number.isInteger(first));
  assert.equal(api.plasmaPlan(api.cuttingStock()).feed,'48 in/min');
  await load(flatStep({slot:true}));
  assert.notEqual(api.cuttingPartKey(),first);
  await load(flatStep({t:.125}));
  assert.equal(api.plasmaPlan(api.cuttingStock()).recommended,'428926');
  await load(flatStep({t:.125,hole:false}));
  assert.equal(api.plasmaPlan(api.cuttingStock()).recommended,'428925');
  await load(flatStep({blind:true}));
  assert.equal(api.cuttingStock(),null);
  assert.equal(api.cuttingPartKey(),null);
});

test('Dropping a flat STEP goes directly to CAM and Back allows replacing it with a folded part',async()=>{
  const {get}=require('./bend-sheet.cjs');
  get('removeFile').click();
  api.mountGuide({getItem:()=>null,setItem(){}});
  const nav=get('mNav').children;
  const drop=raw=>get('drop').ondrop({preventDefault(){},dataTransfer:{files:[
    {name:'test <plate>.stp',text:async()=>raw}
  ]}});
  nav[1].click();
  await drop(flatStep({t:.375}));
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  assert.match(get('mCaption').content,/test &lt;plate&gt;\.stp.*1018.*0\.375″/);
  assert.deepEqual(nav.slice(2).map(b=>b.disabled),[true,false,true]);
  assert.equal(get('mNext').hidden,true);
  assert.equal(get('mPrev').textContent,'← STEP file');
  const html=get('mSteps').content;
  assert.match(html,/Round holes.*WARNING.*CAM Setup.*flat sheet body.*cam-export/s);
  assert.doesNotMatch(html,/flat pattern|titan-|bend radius/i);
  assert.equal(nav[3].querySelector('small').textContent,'0/'+html.match(/data-id=/g).length);
  nav[2].click();nav[4].click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  get('mPrev').click();
  assert.equal(get('sheetView').className,'upload');
  assert.equal(get('mNext').textContent,'Generate cutting instructions');
  get('mNext').click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  get('mPrev').click();
  await drop(flatStep({grade:''}));
  assert.match(get('mSteps').content,/Confirm material/);
  assert.doesNotMatch(get('mSteps').content,/cam-export/);
  get('camMaterial').onchange({target:{value:'stock'}});
  assert.match(get('mSteps').content,/cam-export/);
  get('mPrev').click();
  await drop(api.sampleText);
  assert.equal(get('mNext').textContent,'Analyze Bends');
  assert.deepEqual(nav.slice(2).map(b=>b.disabled),[true,true,true]);
  get('mNext').click();
  assert.equal(get('sheetView').className,'analysis');
});
