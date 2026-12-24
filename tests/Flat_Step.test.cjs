const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api,get,window}=require('./bend-sheet.cjs');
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

test('A flat job has an empty bend sequence, its own drawing, stock and checklist state',async()=>{
  const load=raw=>api.openFile({name:'blank.step',text:async()=>raw});
  api.showSheet('upload');
  await load(flatStep());
  assert.equal(api.hasAcceptedPart(),true);
  assert.equal(api.prepareAnalysis(),true);
  assert.equal(api.hasPassingPart(),false);
  assert.deepEqual(api.job.rows,[]);
  assert.deepEqual(api.job.steps,[]);
  assert.match(get('drawing').content,/Flat sheet, 6.00″ by 4.00″/);
  assert.match(get('drawing').content,/data-hole="H1"/);
  assert.equal(api.currentTitanProgram(),null);
  assert.equal(api.cuttingStock().t,.25);
  const first=api.cuttingPartKey();
  assert.ok(Number.isInteger(first));
  assert.equal(api.plasmaPlan(api.cuttingStock()).feed,'48 in/min');
  await load(flatStep({slot:true}));
  assert.notEqual(api.cuttingPartKey(),first);
  assert.equal(get('drawing').content.match(/ A/g)?.length,4);
  assert.doesNotMatch(get('drawing').content,/NaN|undefined|Infinity/);
  await load(flatStep({t:.125}));
  assert.equal(api.plasmaPlan(api.cuttingStock()).recommended,'428926');
  await load(flatStep({t:.125,hole:false}));
  assert.equal(api.plasmaPlan(api.cuttingStock()).recommended,'428925');
  assert.doesNotMatch(get('drawing').content,/data-hole/);
  await load(flatStep({outline:[[5,2,3,2]],rotate:true,mm:true}));
  assert.match(get('drawing').content,/Flat sheet, 4.00″ by 4.00″/);
  assert.equal(get('drawing').content.match(/ A/g)?.length,4);
  assert.doesNotMatch(get('drawing').content,/NaN|undefined|Infinity/);
  await load(flatStep({blind:true}));
  assert.equal(api.cuttingStock(),null);
  assert.equal(api.cuttingPartKey(),null);
});

test('A dropped flat STEP waits for Generate cutting instructions, including after a replacement',async()=>{
  get('removeFile').click();
  api.mountGuide({getItem:()=>null,setItem(){}});
  const nav=get('mNav').children;
  const drop=raw=>get('drop').ondrop({preventDefault(){},dataTransfer:{files:[
    {name:'test <plate>.stp',text:async()=>raw}
  ]}});
  nav[1].click();
  assert.equal(get('mNext').disabled,true);
  await drop(flatStep({t:.375}));
  assert.equal(get('sheetView').className,'upload');
  assert.equal(get('mHeading').textContent,'Analyze the bends');
  assert.equal(get('dropTitle').textContent,'test <plate>.stp');
  assert.equal(get('mNext').textContent,'Generate cutting instructions');
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,false);
  assert.doesNotMatch(get('mSteps').content,/CAM Setup|cam-export/);
  get('mNext').click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  assert.match(get('mCaption').content,/test &lt;plate&gt;\.stp.*1018.*0\.375″/);
  assert.deepEqual(nav.slice(2).map(b=>b.disabled),[false,false,true]);
  assert.equal(get('mNext').hidden,true);
  assert.equal(get('mPrev').textContent,'← STEP file');
  const html=get('mSteps').content;
  assert.match(html,/Round holes.*WARNING.*CAM Setup.*flat sheet body.*cam-export/s);
  assert.doesNotMatch(html,/flat pattern|titan-|bend radius/i);
  assert.equal(nav[3].querySelector('small').textContent,'0/'+html.match(/data-id=/g).length);
  nav[4].click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  get('mPrev').click();
  assert.equal(get('sheetView').className,'upload');
  assert.equal(get('mNext').textContent,'Generate cutting instructions');
  get('mNext').click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  get('mSteps').onchange({target:{dataset:{id:'cam-export'},checked:true}});
  assert.match(nav[3].querySelector('small').textContent,/^1\//);
  get('mPrev').click();
  await drop(flatStep({t:.375,slot:true}));
  assert.equal(get('sheetView').className,'upload');
  assert.match(nav[3].querySelector('small').textContent,/^0\//);
  await drop(flatStep({grade:''}));
  assert.equal(get('sheetView').className,'upload');
  get('mNext').click();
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

test('Replacing a reviewed bracket gives analysis and printing only the new zero-bend sheet',async t=>{
  const nav=get('mNav').children;
  if(!nav.length)api.mountGuide({getItem:()=>null,setItem(){}});
  const bracket=api.sampleText.replaceAll('19.116309944563','22.291309944563');
  const print=t.mock.method(window,'print');
  nav[1].click();
  await api.openFile({name:'old-bracket.step',text:async()=>bracket});
  get('mNext').click();
  nav[2].click();
  assert.match(get('moves').content,/B1/);
  nav[4].click();
  assert.match(get('mSteps').content,/B2/);
  nav[1].click();
  const read=Promise.withResolvers();
  const next=api.openFile({name:'sheet.step',text:()=>read.promise});
  assert.equal(api.job,null);
  assert.equal(api.currentTitanProgram(),null);
  for(const id of ['drawing','moves','setup','featureRows'])assert.equal(get(id).content,'');
  for(const id of ['title','info','time'])assert.equal(get(id).textContent,'');
  assert.equal(get('seek').attrs['aria-valuemax'],undefined);
  assert.deepEqual(nav.slice(2).map(b=>b.disabled),[true,true,true]);
  get('print').click();
  assert.equal(print.mock.callCount(),0);
  read.resolve(flatStep({mm:true,slot:true,rotate:true}));
  await next;
  assert.equal(get('sheetView').className,'upload');
  assert.equal(get('mHeading').textContent,'Analyze the bends');
  assert.equal(get('mNext').textContent,'Generate cutting instructions');
  assert.equal(get('mNext').disabled,false);
  assert.equal(api.currentTitanProgram(),null);
  for(const index of [2,1,2]){
    nav[index].click();
    assert.equal(get('sheetView').className,index===2?'pack':'analysis');
    assert.equal(get('title').textContent,'sheet.step');
    assert.match(get('info').textContent,/1018.*0 bends/);
    assert.match(get('setup').content,/Bends<\/dt><dd>0.*Round holes<\/dt><dd>1.*Other openings<\/dt><dd>1/);
    assert.match(get('drawing').content,/Flat sheet, 6.00″ by 4.00″/);
    assert.doesNotMatch(get('drawing').content,/B[12]|NaN|Infinity|undefined/);
    assert.equal(get('moves').content,'');
    for(const id of ['machinePanel','movie','sequence','chart','mDecision'])assert.equal(get(id).hidden,true,id);
    assert.equal(get('print').hidden,index!==2);
    assert.match(get('featureRows').content,/H1/);
    assert.equal(nav[4].disabled,true);
  }
  get('print').click();
  assert.equal(print.mock.callCount(),1);
  get('mNext').click();
  assert.equal(get('mHeading').textContent,'Generate cutting instructions');
  get('mPrev').click();
  await api.openFile({name:'new-bracket.step',text:async()=>bracket});
  get('mNext').click();
  nav[2].click();
  assert.equal(get('title').textContent,'new-bracket.step');
  assert.equal(get('sequence').hidden,false);
  assert.equal(get('machinePanel').hidden,false);
  assert.match(get('moves').content,/B2/);
  assert.equal(nav[4].disabled,false);
});
