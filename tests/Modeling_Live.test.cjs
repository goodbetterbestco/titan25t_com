const {test, beforeEach} = require('node:test');
const assert = require('node:assert/strict');
const {api, get, pending, window, src, plainValues} = require('./bend-sheet.cjs');

// Extend the short flange of the channel fixture by 1/8 in for a passing review.
const revised = api.sampleText.replaceAll('19.116309944563','22.291309944563');
const file = (name, text) => ({name, text: async () => text});

const drop = (...files) => get('drop').ondrop({preventDefault(){}, dataTransfer:{files}});
function review() {
  assert.equal(api.prepareAnalysis(),true);
  api.showSheet('analysis');
}

beforeEach(() => {
  get('closePart').click();
  api.showSheet('upload');
});

test('Only a supported file enables Analyze Bends and planning waits for the second page', async () => {
  assert.equal(get('sheetView').parentNode, get('mSheetSlot'));
  assert.equal(get('sheetActions').hidden, true);
  assert.equal(get('empty').hidden, false);
  assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
  assert.equal(get('examples').hidden, true);
  assert.equal(get('mNext').hidden, false);
  assert.equal(get('mNext').disabled, true);
  assert.equal(api.prepareAnalysis(),false);
  await drop(file('Folded.STP',revised));
  assert.equal(get('dropTitle').textContent,'Folded.STP');
  assert.equal(get('dropHint').textContent,'File accepted. Select Analyze Bends.');
  assert.equal(get('mNext').disabled,false);
  assert.equal(api.hasAcceptedPart(),true);
  assert.equal(api.hasAcceptedPart(true),false);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(api.job,null);
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('moves').content,'');
  assert.equal(get('drawing').content,'');
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('print').hidden,true);
  api.showSheet('upload');
  review();
  const plan=api.job;
  assert.ok(plan);
  assert.equal(get('empty').hidden,true);
  api.showSheet('upload');
  assert.equal(get('dropTitle').textContent,'Folded.STP');
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mNext').disabled,false);
  review();
  assert.equal(api.job,plan);
  api.showSheet('upload');
  get('removeFile').click();
  assert.equal(api.job,null);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
  assert.equal(get('mNext').disabled,true);
});

test('Internal example plans cannot bypass the planner’s STEP requirement', () => {
  api.showSheet('sheet');
  assert.equal(get('dropTitle').textContent,'Open a STEP file');
  get('box').click();
  assert.equal(get('workspace').hidden,false);
  api.showSheet('upload');
  assert.equal(get('mNext').disabled,true);
  assert.equal(api.prepareAnalysis(),false);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
});

test('Failed analysis keeps results in the bend rows and blocks both generation and shop pack printing', async t => {
  await api.openFile(file('Box.step',api.crsText));
  assert.equal(get('mNext').disabled,false);
  review();
  assert.equal(get('workspace').hidden, false);
  assert.equal(get('movie').hidden, false);
  assert.equal(get('setupPanel').hidden, true);
  assert.equal(get('print').hidden, true);
  assert.equal(get('setup').content, '');
  const moves = get('moves');
  assert.deepEqual(moves.rows.map(r=>Number(r.dataset.move)),[0,1,2,3,4,5,6,7]);
  assert.deepEqual(Array.from(moves.content.matchAll(/<strong>([BR]\d)/g),m=>m[1]),
    ['B1','R1','B2','R2','B3','R3','B4','R4']);
  assert.doesNotMatch(moves.content, /<svg|fingerStep|<b>[FT]\d/);
  assert.doesNotMatch(moves.content, /class="change"|Gauge X|Side 1 up|Punch hits/);
  assert.match(moves.content, /FAIL.*Widen base A between flanges B and C by at least <strong class="calcValue">0\.34″<\/strong>/);
  assert.match(moves.content, /<strong>R4<.*PASS/);
  assert.equal((moves.content.match(/class="estimate"/g)||[]).length,4);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('mDecision').hidden,false);
  assert.match(src, /id="mDecision"[^>]*>Update bracket design and re-analyze\.<\/p>/);
  assert.doesNotMatch(src,/failed the modeled fit check|id="phase"|id="packAlert"/);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,true);
  moves.onclick({target:moves.rows[4]});
  assert.equal(api.elapsed,11000);
  assert.equal(moves.rows[4].attrs['aria-current'],'step');
  api.showSheet('upload');
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('mNext').disabled,false);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('print').hidden,true);
  const print=t.mock.method(window,'print');
  get('print').click();
  assert.equal(print.mock.callCount(),0);
  assert.equal(get('mNext').hidden, true);
});

test('Analysis pairs each estimate and numbered removal with its original bend in the chosen order', () => {
  const part = api.boxGeometry({kind:'box', t:.1875, outsideX:8.5, outsideY:6.25,
    height:1.52, r:.1, sourceUnit:'mm', holes:[]});
  const plan = api.planPart(part,api.loadStock(''),.410);
  const html = api.bendRows(plan,'analysis');
  assert.deepEqual(Array.from(html.matchAll(/<strong>([BR]\d)/g), m=>m[1]),
    ['B3','R3','B4','R4','B1','R1','B2','R2']);
  assert.deepEqual(Array.from(html.matchAll(/<strong>(B\d).*?class="estimate"><strong class="calcValue">([\d.]+) tons<\/strong><\/span>/g),
    ([, id, tons]) => [id, tons]), [['B3','6.94'],['B4','6.94'],['B1','9.69'],['B2','9.69']]);
});

test('T1 and T2 place the right-side profiles to the right of the ordered front elevations',()=>{
  const plan=api.planPart(api.readPart(api.crsText),api.loadStock(api.crsText),.410);
  const tools=plan.rows.filter(row=>row.toolId);
  assert.deepEqual(tools.map(({toolId,move:{setup:s}})=>[toolId,s.punch,s.die,s.punchSections,s.dieSections]),[
    ['T1','P2','D5',[8],[8]],['T2','P2','D5',[4,2],[4,2]]
  ]);
  const pack=api.bendRows(plan,'pack');
  const sketches=Array.from(pack.matchAll(/<svg class="toolSketch"[^>]*>.*?<\/svg>/gs),m=>m[0]);
  assert.equal(sketches.length,2);
  assert.match(pack,/<b>T1<.*?Install tooling.*?toolSketch.*?<b>T2<.*?Change tooling.*?toolSketch/s);
  assert.doesNotMatch(api.bendRows(plan,'analysis'),/toolSketch/);
  for(const [i,svg] of sketches.entries()){
    const {setup}=tools[i].move;
    assert.match(svg,/aria-label="[^"]*right-side section[^"]*88° standard gooseneck punch[^"]*25 mm acute die/);
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    for(const kind of ['punch','die']){
      const sections=setup[kind+'Sections'];
      const profile=svg.match(new RegExp('<polygon class="'+kind+'Profile" points="([^"]+)"'));
      assert.ok(profile,kind+' outline');
      const points=profile[1].split(' ').map(pair=>pair.split(',').map(Number));
      assert.ok(points.length>4);
      if(kind==='die')assert.equal(points.length,8,'single V with plain sides and base');
      const elevation=svg.match(new RegExp('<g class="'+kind+'Elevation">(.*?)</g>','s'))[1];
      const labels=Array.from(elevation.matchAll(/<text [^>]*>([\d.]+)″<\/text>/g),m=>+m[1]);
      assert.deepEqual(labels,sections);
      const blocks=Array.from(elevation.matchAll(/<rect [^>]*>/g),([tag])=>({
        x:+tag.match(/ x="([^"]+)"/)[1],width:+tag.match(/ width="([^"]+)"/)[1]
      }));
      assert.equal(blocks.length,sections.length);
      assert.ok(blocks.every(block=>block.width>0));
      const rightEdge=Math.max(...blocks.map(b=>b.x+b.width));
      assert.ok(points.every(([x])=>x>rightEdge&&x<300),kind+' profile fits to the right');
      if(sections.length===2){
        assert.ok(blocks[0].x<blocks[1].x);
        assert.ok(Math.abs(blocks[0].width/blocks[1].width-2)<.05);
      }
    }
  }
});

test('Four-way section rotates all four grooves with the selected V facing up',()=>{
  const part=api.readPart(api.sampleText),plan=api.planPart(part,api.loadStock(api.sampleText),.41);
  const row=plan.rows[0];
  for(const [die,expected] of Object.entries({
    D1A:[16,50,22,35],D1B:[22,35,16,50],D1C:[35,16,50,22],D1D:[50,22,35,16]
  })){
    const setups=part.bends.map(()=>({...row.ctx.s,die}));
    const ctx=api.Motion.context(part,plan.flat,setups,{},row.move.index,row.move.priorMask);
    const move={...row.move,setup:{...row.move.setup,die,V:ctx.V}};
    const pack=api.bendRows({...plan,rows:[{...row,ctx,move}]},'pack');
    const outline=pack.match(/<polygon class="dieProfile" points="([^"]+)"/)[1];
    const points=outline.split(' ').map(pair=>pair.split(',').map(Number));
    assert.equal(points.length,16);
    const scale=(points[4][0]-points[0][0])/60;
    // Measure the mouth and inward depth of each V in clockwise order.
    const widths=expected.map((_,side)=>{
      const [a,b,c]=points.slice(side*4+1,side*4+4);
      const width=Math.hypot(c[0]-a[0],c[1]-a[1]);
      const depth=(side<2?1:-1)*(side%2?a[0]-b[0]:b[1]-a[1]);
      assert.ok(Math.abs(depth-width/(2*Math.tan(85*Math.PI/360)))<.02);
      return Math.round(width/scale);
    });
    assert.deepEqual(widths,expected,die+' top, rear, bottom, front');
  }
});

test('Landscape sheets keep adjustments with their bend and use five slots per page',()=>{
  const part=api.boxGeometry({kind:'box',t:.12,outsideX:8.72,outsideY:6.72,height:1.5,r:.25,sourceUnit:'mm',holes:[]});
  const plan=api.planPart(part,api.loadStock(''),.410);
  assert.ok(plan.rows.every(row=>!row.why));
  const pack=api.bendRows(plan,'pack');
  const pages=pack.split('<div class="actionPage">').slice(1);
  assert.equal(pages.length,2);
  assert.deepEqual(pages.map(page=>Array.from(page.matchAll(/<(?:b|strong)>([TFB]\d+)<|class="blankAction" aria-hidden="true"/g),m=>m[1]||'')),
    [['T1','F1','B1','B2',''],['T2','B3','B4','','']]);
  assert.doesNotMatch(pages[0],/repeatHeading/);
  assert.match(pages[1],/repeatHeading/);
  assert.doesNotMatch(api.bendRows(plan,'analysis'),/actionPage|blankAction|Side 1 up/);
  const one=api.bendRows({...plan,rows:[plan.rows[0]]},'pack');
  assert.equal(one.match(/class="blankAction"/g).length,2);
  assert.doesNotMatch(one,/pageCount|repeatHeading/);
});

test('The initial top view uses the incoming slot and both sketch scales hold across the page break',()=>{
  const part=api.boxGeometry({kind:'box',t:.12,outsideX:8.72,outsideY:6.72,height:1.5,r:.25,sourceUnit:'mm',holes:[]});
  const plan=api.planPart(part,api.loadStock(''),.410);
  const pack=api.bendRows(plan,'pack');
  const sketches=Array.from(pack.matchAll(/<div class="bendDiagrams">(.*?)<\/div>/g),m=>
    Array.from(m[1].matchAll(/<svg[^>]*viewBox="([^"]+)".*?<\/svg>/g),([svg,viewBox])=>({
      viewBox:viewBox.split(' ').map(Number),
      points:Array.from(svg.matchAll(/<polygon points="([^"]+)"/g),p=>p[1].split(' ').map(pair=>pair.split(',').map(Number))).flat()
    })).filter(view=>view.points.length));
  assert.equal(sketches.length,plan.rows.length);
  const scales={},frames={};
  function check({points,viewBox},row,pose,top){
    frames[top]??=viewBox;
    assert.deepEqual(viewBox,frames[top]);
    const projected=api.facesFor(row.ctx,pose,top?api.projectAt(0,Math.PI/2):api.projectAt(.48,.58)).flatMap(f=>f.points);
    const extent=(ps,k)=>{
      const a=ps.map(p=>p[k]);
      return [Math.min(...a),Math.max(...a)];
    };
    assert.equal(points.length,projected.length);
    for(const k of [0,1]){
      const center=viewBox[k]+viewBox[k+2]/2;
      const [lo,hi]=extent(points,k),[a,b]=extent(projected,k);
      assert.ok(lo>viewBox[k]&&hi<viewBox[k]+viewBox[k+2]);
      assert.ok(Math.abs((lo+hi)/2-center)<.01,'aligned slot for '+row.id);
      scales[top]??=(hi-lo)/(b-a);
      assert.ok(Math.abs(hi-lo-scales[top]*(b-a))<.04,'same scale for '+row.id);
    }
  }
  for(const [i,row] of plan.rows.entries()){
    const views=sketches[i];
    assert.equal(views.length,i?4:3);
    const {ctx,move,previous}=row;
    const turn=u=>api.Motion.transfer(ctx,move,previous,u);
    check(views[0],row,turn(i?0:1),true);
    if(i)check(views[1],row,turn(1),true);
    check(views.at(-2),row,api.Motion.pose(ctx,0,1),false);
    check(views.at(-1),row,api.Motion.pose(ctx,4,.5),false);
  }
});

test('The reviewed revision survives a static shop pack, a return to analysis and an internal sheet render', async t => {
  await api.openFile(file('Revised.step', revised));
  review();
  const plan = api.job;
  assert.equal(api.hasPassingPart(),true);
  assert.equal(get('mNext').hidden, false);
  assert.equal(get('mNext').disabled,false);
  assert.equal(get('mDecision').hidden,true);
  assert.equal((get('moves').content.match(/✓ PASS/g)||[]).length, 4);
  assert.match(get('moves').content, /<strong>R1<.*PASS.*<strong>R2<.*PASS/);
  assert.equal(get('moves').content.match(/<span class="result"><b>✓ PASS<\/b><\/span>/g).length,4);
  assert.doesNotMatch(get('moves').content,/Flange touches stops/);
  get('play').click();
  api.showSheet('pack');
  assert.equal(pending.size, 0);
  assert.equal(get('movie').hidden, true);
  assert.equal(get('setupPanel').hidden, false);
  assert.equal(get('setupTitle').textContent,'Machine setup');
  assert.match(get('info').textContent,/CRS · A1008 \(assumed\)/);
  assert.match(get('setup').content,/Reference edge stop.*Bends.*K-factor.*Est. peak load/);
  assert.doesNotMatch(get('setup').content,/Program name|Material|Backgauge jog speed|punch|die|holder|tool|Fingers L|Projection E|Gauge X/i);
  const pack=get('moves').content;
  assert.match(pack,/<div class="actionRows"><div class="change"[^>]*>.*?<b>T1<\/b>.*?<div class="fingerStep">.*?<b>F1<\/b>.*?<svg class="fingerSketch".*?<strong>B1/);
  assert.equal((pack.match(/class="blankAction" aria-hidden="true"/g)||[]).length,1);
  assert.deepEqual(Array.from(pack.matchAll(/<(?:b|strong)>([TFBR]\d)/g),m=>m[1]),['T1','F1','B1','B2']);
  assert.match(plainValues(pack),/Position the finger carriers at \(-1\.50″, \+1\.50″\)\..*Adjust the finger projection to 3\.44″\..*<svg class="fingerSketch"/);
  assert.equal(plainValues(pack).match(/X<b>0\.875″.*?R<b>0\.395″.*?Jog speed<b>50 IPM/g).length,2);
  assert.match(get('drawing').content, /<svg/);
  assert.match(pack,/Top view.*aria-label="B1 before bending".*aria-label="B1 after bending"/);
  assert.doesNotMatch(pack,/>(Before|After)<|<\/svg><b>/);
  assert.equal((pack.match(/Top Side<b>1<\/b>/g)||[]).length,2);
  assert.match(pack,/<span class="turnCue"><svg.*?<\/svg><span>180° CW<\/span>/);
  assert.doesNotMatch(pack,/Side removal|90° up|>Side 1 up</);
  const orientations=Array.from(get('moves').content.matchAll(/aria-label="Top view, gauge at top\. ([^"]+)"/g),m=>m[1]);
  assert.deepEqual(orientations,['Side 1 up','180° CW · Side 1 up']);
  assert.doesNotMatch(get('moves').content,/class="result|PASS|Flange touches stops|<strong>R\d/);
  const header=src.match(/id="sequence"[^>]*>([\s\S]*?)<div id="moves"/)[1];
  assert.equal(header.replace(/<[^>]+>/g,'').trim(),'Action');
  assert.doesNotMatch(get('moves').content, /<button|data-move=/);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('print').hidden, false);
  assert.equal(get('print').attrs['aria-label'],'Print shop pack');
  assert.equal(get('title').textContent, 'Revised.step');
  assert.equal(get('mNext').hidden, false);
  const print = t.mock.method(window, 'print');
  get('print').click();
  assert.equal(print.mock.callCount(), 1);
  // A click on a static row should never seek the animation to an undefined index.
  const row = {dataset:{}, closest(selector) { return selector === '.bend' ? this : null; }};
  get('moves').onclick({target:row});
  assert.equal(api.elapsed, 0);
  api.showSheet('analysis');
  assert.equal(api.job,plan);
  assert.equal(get('sheetView').parentNode,get('mSheetSlot'));
  assert.equal(get('sheetActions').hidden,true);
  assert.equal(get('movie').hidden,false);
  assert.equal(get('print').hidden,true);
  assert.equal(get('moves').rows.length,4);
  assert.doesNotMatch(get('moves').content,/Before|After|fingerSketch|<b>[FT]\d/);
  api.showSheet('hidden');
  assert.equal(get('sheetView').hidden, true);
  api.showSheet('sheet');
  assert.equal(api.job, plan);
  assert.equal(get('sheetView').parentNode, get('sheetHome'));
  assert.equal(get('sheetActions').hidden,false);
  assert.equal(get('movie').hidden, false);
  assert.equal(get('print').attrs['aria-label'], 'Print sheet');
  assert.equal(get('moves').content.match(/<span class="result"><b>✓ PASS<\/b><\/span>/g).length,4);
  assert.doesNotMatch(get('moves').content,/Flange touches stops/);
  assert.match(get('moves').content, /data-move="0".*<strong>B1.*<svg.*data-move="1".*<strong>R1/);
  assert.doesNotMatch(get('moves').content, /fingerStep|fingerSketch|class="change"|<b>[FT]\d/);
  get('closePart').click();
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden, true);
  assert.equal(get('mNext').hidden, true);
  assert.equal(api.hasPassingPart(),false);
});

test('Every failed upload clears the picker, the accepted file and any prior analysis', async () => {
  const badFiles=[
    [file('Part.dxf',revised),/\.step or \.stp/i],
    [{name:'Big.step',size:12e6},/12 MB/],
    [{name:'Unreadable.step',text:async()=>{throw Error()}},/could not read/i],
    [file('Empty.step',''),/text STEP/i],
    [file('Broken.step',revised.split('END-ISO')[0]),/incomplete/i],
    [file('NoHeader.step',revised.slice(revised.indexOf('DATA;'))),/incomplete/i],
    [file('Duplicate.step',revised.replace('DATA;', 'DATA;#1=PRODUCT();')),/duplicate/i],
    [file('Bodies.step',revised.replace('DATA;', 'DATA;#9999=MANIFOLD_SOLID_BREP();')),/single formed solid/i],
  ];
  for (const [bad,message] of badFiles){
    await api.openFile(file('Part.step',revised));
    review();
    api.showSheet('upload');
    await api.openFile(bad);
    assert.equal(get('errors').hidden,false,bad.name);
    assert.match(get('errors').textContent,message);
    assert.equal(get('pick').value,'');
    assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
    assert.equal(get('removeFile').hidden,true);
    assert.equal(get('empty').hidden,false);
    assert.equal(get('mNext').hidden,false);
    assert.equal(get('mNext').disabled,true);
    assert.equal(api.job,null);
    assert.equal(api.hasAcceptedPart(),false);
    api.showSheet('pack');
    assert.equal(get('sheetView').hidden,true);
    api.showSheet('upload');
  }
  const valid=file('Revised.step',revised);
  await drop(valid,valid);
  assert.match(get('errors').textContent,/one .* at a time/i);
  assert.equal(get('mNext').disabled,true);
  await drop(valid);
  assert.equal(get('errors').hidden,true);
  assert.equal(get('mNext').disabled,false);
});

test('A failed internal replacement cannot expose the prior revision in the planner', async () => {
  api.showSheet('sheet');
  await api.openFile(file('Original.step',revised));
  assert.equal(api.hasPassingPart(),true);
  await api.openFile(file('New.step', 'bad data'));
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('errors').hidden, false);
  assert.match(get('errors').textContent, /New.step/);
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('title').textContent,'');
  assert.equal(api.job,null);
  assert.equal(get('moves').content,'');
  api.showSheet('upload');
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mNext').disabled,true);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('mNext').hidden,true);
});

test('Pending or superseded reads cannot print stale data or reopen a closed part', async () => {
  await api.openFile(file('A.step',api.sampleText));
  review();
  api.showSheet('upload');
  const read = Promise.withResolvers();
  const pendingFile = api.openFile({name:'Late.step', text:() => read.promise});
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('workspace').hidden, true);
  assert.equal(get('mNext').disabled,true);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden, true);
  assert.equal(get('mNext').hidden, true);
  api.showSheet('upload');
  await api.openFile(file('Current.step',revised));
  review();
  api.showSheet('pack');
  read.resolve(api.sampleText);
  await pendingFile;
  assert.equal(get('title').textContent,'Current.step');
  assert.equal(get('mNext').hidden,false);
  api.showSheet('upload');
  const closing = api.openFile(file('Cancelled.step',api.sampleText));
  get('closePart').click();
  await closing;
  assert.equal(api.job, null);
  assert.equal(get('mNext').disabled,true);
  assert.equal(get('empty').hidden,false);
});
