const assert=require('node:assert/strict'), test=require('node:test');
const {src,get,api,plainValues}=require('./bend-sheet.cjs');
const {machineLimits,capacityRows,evaluateBend,reviewLoads}=api;
// Synthetic fixtures for the code paths. These are not usable material or tool records.
const sheet={family:'mild',nominal:.125,t:.120,width:12,grade:'TEST ONLY'};
const bend={id:'B1',angle:90};
const tool={punch:'P1',die:'D1C',tons:15,position:'center',tonnageSource:'BendControl',source:'synthetic test fixture',ratings:{punch:40,die:40,holder:40}};
function check(stock={},setup={}){return evaluateBend({...sheet,...stock},bend,{...tool,...setup})}
test('Seven OEM rows, unmodified die openings, separate shop length and total force',()=>{
  assert.deepEqual(capacityRows.map(r=>{
    const l=machineLimits(r.family,r.thickness,r.thickness);
    return [r.family,r.thickness,r.v,r.length,r.tons,l.maxLength,l.total];
  }),[
    ['mild',.0625,.5,33,10,33,25],['mild',.125,1,33,22,33,25],
    ['al6061',.125,1,33,22,33,25],['stainless',.125,1,24,25,24,25],
    ['mild',.25,2,19,25,19,25],['mild',.375,3.5,15,25,12,20],['mild',.5,4,9,25,7.2,20]
  ]);
  for(const r of capacityRows){
    const stock={family:r.family,t:r.thickness,nominal:r.thickness};
    const {maxLength,total}=machineLimits(r.family,r.thickness,r.thickness);
    assert.equal(check({...stock,width:maxLength},{tons:total}).machineStatus,'PASS');
    assert.equal(check({...stock,width:maxLength+.000001},{tons:1}).machineStatus,'REJECT');
    assert.equal(check({...stock,width:maxLength},{tons:total+.000001}).machineStatus,'REJECT');
  }
});
test('Heavy band applies once to all classes if either thickness reaches the threshold',()=>{
  for(const family of ['mild','al6061','stainless','other','']){
    assert.equal(machineLimits(family,.37499,.37499).total,25);
    for(const [nominal,t] of [[.375,.360],[.360,.375],[.375,.375],[.376,.376],[.5,.5]]){
      const l=machineLimits(family,nominal,t);
      assert.deepEqual([l.total,l.perRam,l.width],[20,10,26.4]);
      const stock={family,nominal,t,width:7};
      assert.equal(check(stock,{tons:20.00000001}).machineStatus,'REJECT');
      assert.equal(check(stock,{tons:10.000001,position:'offset'}).machineStatus,'REJECT');
      if(family)assert.equal(check(stock,{tons:10,position:'offset'}).machineStatus,'PASS');
    }
  }
  assert.equal(machineLimits('mild',.375,.5).maxLength,7.2);
  assert.equal(machineLimits('mild',null,.37499999999999994).maxLength,12);
  assert.equal(machineLimits('mild',.120,.120).rows.length,0);
  assert.equal(check({t:.501}).machineStatus,'REJECT');
});
test('Complete centered load, per-ram threshold and strict total comparison',()=>{
  assert.equal(check().status,'PASS');
  assert.equal(check().ramBound,7.5);
  assert.equal(check({},{position:'offset',tons:12.5}).status,'PASS');
  assert.equal(check({},{position:'offset',tons:12.500001}).status,'REJECT');
  assert.equal(check({},{tons:25}).status,'PASS');
  assert.equal(check({},{tons:25.00000001}).status,'REJECT');
  assert.equal(check({},{position:''}).status,'HOLD');
  assert.equal(check({},{position:'offset',tons:10}).ramBound,10);
});
test('Langmuir steel rows constrain each opening and bend length independently of press capacity',()=>{
  const rated=(t,width,die,stock={})=>check({nominal:t,t,width,...stock},{die,tons:2});
  for(const [t,die,width] of [
    [.0359,'D3',4],[.0478,'D4',4],[.0598,'D1A',33],[.0747,'D1A',33],
    [.1046,'D1B',33],[.1196,'D4',4],[.1345,'D5',15],[.1875,'D1C',33],
    [.1875,'D5',13.2],[.25,'D1D',19],[.25,'D2',4],[.3125,'D1D',12],
    [.3125,'D2',4],[.375,'D1D',6.24],[.375,'D2',4]
  ]){
    assert.equal(rated(t,width,die).status,'PASS',[t,die,width].join(' '));
    assert.equal(rated(t,width+.00001,die).status,'REJECT',[t,die,width].join(' '));
  }
  // Machine chart caps D1D at 19 despite the tooling guide's 20.
  assert.equal(rated(.25,19.5,'D1D').machineStatus,'REJECT');
  assert.equal(rated(.25,5,'D1D').effectiveV,1.97);
  assert.equal(rated(.25,5,'D1C').status,'REJECT');
  assert.equal(rated(.25,5,'D2').status,'REJECT');
  assert.equal(rated(.25,5,'D1D',{family:'stainless'}).status,'REJECT');
  assert.equal(rated(.25,5,'D1D',{family:'al6061'}).status,'REJECT');
  assert.equal(rated(.125,5,'D5',{family:'al6061'}).status,'PASS');
  assert.equal(rated(.125,5,'D4').status,'REJECT');
  assert.equal(rated(.375,5,'').status,'HOLD');
  assert.equal(rated(.375,6.25,'').status,'REJECT');
  assert.match(rated(.375,6.25,'D1D').failures.join(),/6\.24/);
  assert.match(rated(.375,6.1,'D2').failures.join(),/6\.08/);
  assert.equal(rated(.375,5,'D1D').machineStatus,'PASS');
  for(const t of [.375001,.5]){
    assert.equal(rated(t,4,'D1D').status,'REJECT');
    assert.equal(rated(t,4,'D2').status,'REJECT');
    assert.equal(rated(t,4,'').status,'REJECT');
  }
  assert.equal(rated(.250001,13,'D1D').status,'REJECT');
  assert.equal(rated(.24,13,'D1D',{nominal:.3125}).status,'REJECT');
  assert.equal(rated(.25,5,'D1D',{nominal:.375}).status,'PASS');
});
test('Effective openings, continuous holder support and short trial tools',()=>{
  assert.equal(check({t:.25,nominal:.25},{die:'D1D'}).status,'PASS');
  assert.equal(check({t:.375,nominal:.375},{die:''}).status,'REJECT');
  assert.equal(check({t:.375,nominal:.375},{die:'D1D',tons:20}).status,'REJECT');
  assert.equal(check({t:.24625},{die:'D1D'}).status,'PASS');
  assert.equal(check({width:33}).status,'PASS');
  assert.equal(check({width:33.001}).status,'REJECT');
  assert.equal(check({width:31},{die:''}).status,'HOLD');
  assert.equal(check({width:33.001},{die:''}).status,'REJECT');
  for(const punch of ['P3','P5']){
    assert.equal(check({width:15},{punch,die:'D5',tons:3}).status,'PASS');
    assert.equal(check({width:15.000001},{punch,tons:3}).status,'REJECT');
  }
  assert.equal(check({width:15.000001},{die:'D5',tons:3}).status,'REJECT');
  assert.equal(check({width:4},{punch:'P4',tons:3}).status,'PASS');
  assert.equal(check({width:4.000001},{punch:'P4',tons:3}).status,'REJECT');
  for(const [die,t] of [['D2',.25],['D3',.0359],['D4',.0747]]){
    assert.equal(check({width:4,t,nominal:t},{die,tons:3}).status,'PASS');
    assert.equal(check({width:4.000001,t,nominal:t},{die,tons:3}).status,'REJECT');
  }
  assert.equal(check({width:3},{die:'D2',tons:3}).effectiveV,1.949);
});
test('Die selection, motion and load review agree on stock, effective length and available tooling',()=>{
  const p=api.readPart(api.sampleText),mild=api.loadStock('');
  p.bends=p.bends.slice(0,1);
  function auto(t,width){
    const part={...p,t,width};
    return api.planPart(part,mild,.41);
  }
  for(const [t,width,die] of [[.0359,4,'D3'],[.06,8,'D1A'],[.1046,8,'D1B'],
    [.12,8,'D5'],[.125,16,'D1C'],[.1875,10,'D1C'],[.1875,22,'D1D'],[.25,5,'D1D']]){
    const plan=auto(t,width);
    assert.equal(plan.loads.results[0].setup.die,die);
    assert.equal(plan.rows[0].move.setup.die,die);
    assert.equal(plan.loads.results[0].effectiveV,plan.rows[0].ctx.V);
    assert.deepEqual(plan.loads.results[0].failures,[]);
  }
  for(const [t,width] of [[.035,5],[.0359,5],[.3125,12.1],[.375,6.25],[.5,4]]){
    const plan=auto(t,width);
    assert.equal(plan.loads.status,'REJECT');
    assert.equal(plan.rows[0].ctx,undefined);
    assert.equal(plan.loads.results[0].setup.die,null);
    assert.match(plan.rows[0].why,/die in inventory/);
  }
  const q={...p,t:.25,width:5};
  const ctx=(die,family)=>api.Motion.context(q,api.develop(q,.41),
    [{die,family,punch:'P2',position:'center'}],{},0,0);
  assert.match(ctx('D1C','mild').constraints.join(),/D1C.*recommended/);
  assert.match(ctx('D1D','al6061').constraints.join(),/No die in inventory/);
  assert.doesNotMatch(ctx('D1D','mild').constraints.join(),/recommended/);
  for(const t of [.3125,.375]){
    const plan=auto(t,5),load=plan.loads.results[0];
    assert.equal(load.setup.die,'D1D');
    assert.equal(load.setup.punch,'P1');
    assert.equal(plan.rows[0].move.setup.punch,'P1');
    assert.ok(load.lineLoad>26&&load.lineLoad<44);
    assert.equal(load.status,'HOLD');
    assert.deepEqual(load.failures,[]);
  }
  assert.match(auto(.375,6).loads.results[0].failures.join(),/exceeds 20 tons/);
});
test('Engaged length and weakest component, with no credit for extra tooling length',()=>{
  assert.equal(check({width:6}).lineLoad,30);
  for(const item of ['punch','die','holder']){
    for(const [value,status] of [[undefined,'HOLD'],[0,'HOLD'],[NaN,'HOLD'],[Infinity,'HOLD'],[29.9999,'REJECT'],[30,'PASS']])
      assert.equal(check({width:6},{ratings:{...tool.ratings,[item]:value}}).status,status);
  }
});
test('Unknown inputs cannot produce a pass',()=>{
  for(const tons of [null,undefined,'10',0,-1,NaN,Infinity])assert.equal(check({},{tons}).status,'HOLD');
  for(const setup of [{die:'unknown'},{punch:'unknown'},{tonnageSource:'estimate'},{tonnageSource:undefined},{source:'  '},{ratings:{}}])
    assert.equal(check({},setup).status,'HOLD');
  for(const input of [{grade:''},{nominal:0},{family:''},{t:NaN},{width:0}])assert.equal(check(input).status,'HOLD');
  assert.equal(check({grade:''},{tons:26}).status,'REJECT');
});
test('Every stroke must pass, no summing successive bends or approving the example',()=>{
  const two=[bend,{id:'B2',angle:87}];
  assert.equal(reviewLoads(sheet,two,[tool,tool]).status,'PASS');
  assert.equal(reviewLoads(sheet,two,[tool,{...tool,tons:25.1}]).status,'REJECT');
  assert.equal(reviewLoads(sheet,two,[tool]).status,'HOLD');
  assert.equal(reviewLoads(sheet,[],[]).status,'HOLD');
  assert.equal(reviewLoads({...sheet,example:true},two,[tool,tool]).status,'HOLD');
});
test('Startup, failed imports and closing leave the planner empty, with one expandable chart',async()=>{
  assert(get('workspace').hidden&&!get('empty').hidden);
  assert.equal(get('title').textContent,'');
  assert.equal(api.job,null);
  const bendSheet=src.split('<main id="modeling"')[0];
  assert.deepEqual(bendSheet.match(/<details[^>]*>/g),['<details id="chart">']);
  await api.openFile({name:'bad.step',text:async()=>''});
  assert(!get('errors').hidden&&get('workspace').hidden);
  get('box').click();
  assert(!get('workspace').hidden&&get('empty').hidden);
  assert.equal(get('title').textContent,'BOX-01.step');
  await api.openFile({name:'bad.stp',text:async()=>''});
  assert(!get('errors').hidden&&get('workspace').hidden);
  assert.equal(get('title').textContent,'');
  assert.equal(api.job,null);
  for(const id of ['drawing','moves','setup'])assert.equal(get(id).content,'');
  get('sample').click();
  assert.equal(get('title').textContent,'DEMO-01_A.step');
  get('closePart').click();
  assert(get('workspace').hidden&&!get('empty').hidden);
  for(const id of ['drawing','moves','setup'])assert.equal(get(id).content,'');
  assert.equal(get('title').textContent,'');
  let finish;
  const late=api.openFile({name:'late.step',text:()=>new Promise(resolve=>{finish=resolve})});
  get('sample').click();finish(api.boxText);await late;
  assert.equal(get('title').textContent,'DEMO-01_A.step');
  get('closePart').click();
});
test('STEP import prepares a read-only bend sheet with automatic estimates and no approvals',async()=>{
  await api.openFile({name:'Part.STP',text:async()=>api.crsText});
  assert.equal(get('title').textContent,'Part.STP');
  const {stock,loads,rows,flat}=api.job;
  assert.equal(stock.grade,'CRS · A1008');
  assert.equal(stock.family,'mild');
  almost(stock.nominal,.120);almost(stock.tensileKsi,60);
  almost(flat.bends[0].d,1.3842674189);
  assert.equal(get('info').textContent,'CRS · A1008 (assumed), 0.12″');
  assert.match(get('moves').content,/7\.42″/);
  assert.match(get('drawing').content,/10\.54″/);
  assert.match(get('capacityRows').content,/>0\.13<\/td><td>1\.00<\/td><td>33\.00</);
  assert.match(get('setup').content,/Est. peak load/);
  assert.equal(loads.status,'HOLD');
  for(const r of loads.results){
    assert.equal(r.setup.punch,'P2');assert.equal(r.setup.die,'D5');
    assert.equal(r.setup.position,'center');
    assert.equal(r.setup.tonnageSource,'estimate');
    almost(r.setup.tons,8.0859375*r.engagedLength/12);
    assert.equal(r.status,'HOLD');
    assert.ok(r.pending.includes('Die rating missing.'));
  }
  assert.equal(rows.length,4);
  const markup=src.split('<script>')[0];
  assert.deepEqual(markup.match(/<input[^>]*>/g),['<input id="pick" type="file" accept=".stp,.step" hidden>']);
  assert.doesNotMatch(markup,/<select|<textarea|contenteditable|Accept dimensions|Check all orders|Compare box dimensions|Apply P2/);
  assert.doesNotMatch(get('moves').content,/blocked orders|tonnage approved|clearance checked/i);
});
test('Shop dimensions round to hundredths, gauge X/R to the nearest five thousandths',()=>{
  assert.deepEqual([1,1.005,-1.005,-.0002,.125,3.4375].map(api.dim),
    ['1.00″','1.01″','-1.01″','0.00″','0.13″','3.44″']);
  assert.deepEqual([1.38238,1.3825,-1.3825,1.388,-.002,.875].map(api.gaugeDim),
    ['1.380″','1.385″','-1.385″','1.390″','0.000″','0.875″']);
  get('sample').click();
  assert.match(get('drawing').content,/7\.63″/);
  almost(api.job.flat.depth,7.630654866776163);
  assert.doesNotMatch(get('moves').content,/fingerStep|class="change"|<b>[TF]\d/);
  const pack=plainValues(api.bendRows(api.job,'pack'));
  assert.match(pack,/F1.*B1.*X<b>0\.750″.*R<b>0\.395″.*B2.*X<b>0\.875″.*R<b>0\.395″/);
  assert.doesNotMatch(pack,/<b>F2<|rearward/);
});
test('STEP stock labels survive import and new jobs reset material assumptions',()=>{
  const tagged=label=>api.sampleText.replace('DATA;', 'DATA;\n#99990='+label+';');
  api.loadPart(tagged("MATERIAL_DESIGNATION('Aluminum 6061-T6',#1)"),'stock.step');
  assert.equal(api.job.stock.family,'al6061');
  assert.equal(api.job.stock.grade,'Aluminum 6061-T6');
  assert.equal(api.job.stock.tensileKsi,45);
  api.loadPart(tagged("DESCRIPTIVE_REPRESENTATION_ITEM('Material','AISI 304')"),'stock.step');
  assert.equal(api.job.stock.family,'stainless');
  assert.equal(api.job.stock.grade,'AISI 304');
  api.loadPart(api.sampleText,'304.step');
  assert.equal(api.job.stock.family,'mild');
  assert.equal(api.job.stock.grade,'CRS · A1008');
});
test('Unrecognized stock cannot silently receive a passing fit or a peak load',()=>{
  const raw=api.sampleText.replace('DATA;', "DATA;\n#99990=MATERIAL_DESIGNATION('Test alloy',#1);");
  api.loadPart(raw,'unrecognized.step');
  assert.equal(api.job.stock.family,'other');
  assert.equal(api.job.loads.status,'HOLD');
  assert.ok(api.job.rows.every(r=>r.why.startsWith('No load estimate for this material.')));
  assert.match(api.job.rows[0].why,/Punch hits both fingers/);
  assert.doesNotMatch(get('setup').content,/peak load/);
  assert.doesNotMatch(get('moves').content,/PASS/);
});
test('No continuous tooling leaves a drawing and reasons without fabricated motion',()=>{
  const p=api.boxGeometry({...api.readPart(api.boxText),outsideX:42});
  const job=api.planPart(p,api.loadStock(api.boxText),.41);
  assert.equal(job.flat.outline.length,12);
  assert.equal(job.loads.status,'REJECT');
  assert.ok(job.rows.every(r=>r.why&&!r.ctx));
  const rows=api.bendRows(job);
  assert.equal(rows.match(/✕ FAIL/g).length,4);
  assert.doesNotMatch(rows,/<svg|PASS|undefined/);
});
test('Box STEP, developed cross, four bends and read-only modeled fit',()=>{
  get('box').click();
  assert.equal(get('title').textContent,'BOX-01.step');
  assert.equal(get('errors').hidden,true);
  assert.match(get('drawing').content,/10\.76″/);
  assert.match(get('drawing').content,/8\.76″/);
  assert.match(get('drawing').content,/SIDE 1 UP/);
  const {part:model,flat:v,loads}=api.job;
  const moves=get('moves');
  assert.equal(moves.rows.length,8);
  assert.match(moves.content,/<strong>B1 · Front<.*PASS.*<strong>R1<.*PASS.*<strong>B2 · Back<.*PASS.*<strong>R2<.*PASS/);
  assert.match(moves.content,/<strong>B3 · Left<.*FAIL.*Widen base A between flanges B and C by at least <strong class="calcValue">0\.18″<\/strong>/);
  assert.match(moves.content,/<strong>B4 · Right<.*FAIL.*Apply the change shown for B3/);
  assert.doesNotMatch(moves.content,/Shorten all four/);
  moves.onclick({target:moves.rows[5]});
  assert.equal(api.elapsed,14950);
  moves.onclick({target:moves.rows[6]});
  assert.equal(api.elapsed,16000);
  assert.deepEqual([model.outsideX,model.outsideY,model.height,model.t,model.r],[8,6,1.5,.06,.1]);
  assert.equal(v.outline.length,12);
  assert.ok(Math.abs(v.width-10.755212355821596)<1e-9&&Math.abs(v.depth-8.755212355821596)<1e-9);
  const area=Math.abs(v.outline.reduce((a,[x,y],i)=>{
    const [u,w]=v.outline[(i+1)%v.outline.length];return a+x*w-y*u;
  },0)/2);
  assert.ok(Math.abs(area-(v.width*v.depth-4*v.arm**2))<1e-8);
  for(const b of v.bends){
    const [[x,y],[u,w]]=b.centerline;
    assert.ok(Math.abs(Math.hypot(x-u,y-w)-b.engagedLength)<1e-9);
    assert.ok(Math.abs(b.d-1.438803088955399)<1e-9);
  }
  assert.equal(loads.status,'HOLD');
  assert.deepEqual(loads.results.map(r=>r.engagedLength),[7.68,7.68,5.68,5.68]);
});
test('Each box face gets its own length for inventory, line load and missing evidence',()=>{
  get('box').click();
  const stock={...sheet,kind:'box',width:null,t:.060,nominal:.060};
  const bends=api.readPart(api.boxText).bends;
  const items=bends.map(()=>({...tool,tons:6,die:'D1A',ratings:{punch:11,die:20,holder:20}}));
  const trial=reviewLoads(stock,bends,items);
  assert.deepEqual(trial.results.map(r=>r.status),['PASS','PASS','REJECT','REJECT']);
  assert.equal(trial.status,'REJECT');
  const adequate=items.map(s=>({...s,ratings:tool.ratings}));
  assert.equal(reviewLoads(stock,bends,adequate).status,'PASS');
  assert.equal(reviewLoads(stock,bends.slice(0,3),adequate.slice(0,3)).status,'HOLD');
  assert.equal(reviewLoads(stock,bends,adequate.map(s=>({...s,punch:'P4'}))).results.filter(r=>r.status==='REJECT').length,4);
  for(const punch of ['P2','P3']){
    const result=reviewLoads({...stock,example:true},bends,bends.map(()=>({punch,die:'D1A',position:'center'})));
    assert.equal(result.status,'HOLD');
    assert.ok(result.results.every(r=>r.status==='HOLD'&&r.failures.length===0));
  }
  assert.equal(reviewLoads({...stock,example:true},bends,adequate).status,'HOLD');
});
test('Reopening a different file resets dimensions, results, and diagrams',()=>{
  get('box').click();
  const old=api.job;
  const wide=api.boxGeometry({...old.part,outsideY:7});
  const revised=api.planPart(wide,old.stock,.4);
  assert.deepEqual(revised.loads.results.map(r=>r.engagedLength),[7.68,7.68,6.68,6.68]);
  assert.deepEqual(old.loads.results.map(r=>r.engagedLength),[7.68,7.68,5.68,5.68]);
  const broken=api.boxText.replace(/CYLINDRICAL_SURFACE\(([^,]+),([^,]+),[^)]+\)/,'CYLINDRICAL_SURFACE($1,$2,9.0)');
  assert.notEqual(broken,api.boxText);assert.throws(()=>api.readPart(broken),/Unsupported box/);
  get('sample').click();
  assert.equal(get('moves').rows.length,4);
  assert.doesNotMatch(get('moves').content,/Before B3|B4 after|<b>[FT]\d|Change tooling|fingerStep/);
  const pack=api.bendRows(api.job,'pack');
  assert.match(pack,/<b>T1<.*<b>F1</);
  assert.doesNotMatch(pack,/<b>T2<|B4 after/);
  almost(api.job.flat.width,8);almost(api.job.flat.depth,7.630654866776163);

});

test('All 40 segments counted once, including the shared four-way die',()=>{
  const {segments}=api.toolingInventory;
  assert.deepEqual(Object.keys(segments),['P1','P2','P3','P4','P5','D1','D2','D3','D4','D5','H1']);
  for(const id of ['P1','P2','D1'])assert.deepEqual(segments[id],[16,8,4,2,2,1]);
  for(const id of ['P3','P5','D5'])assert.deepEqual(segments[id],[8,4,2,1]);
  for(const id of ['P4','D2','D3','D4'])assert.deepEqual(segments[id],[4]);
  assert.deepEqual(segments.H1,[6,6,6,6,6,6]);
  assert.equal(Object.values(segments).flat().length,40);
});

// The same inline application and event handlers as the offline HTML file.
const M=api.Motion,crs=api.readPart(api.crsText),crsFlat=api.develop(crs,.410);
const centerP2=crs.bends.map(()=>({punch:'P2',die:'D5',position:'center'}));
const almost=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
const owned=M.analyze(crs,crsFlat,centerP2,{},.5);
const trial=M.analyze(crs,crsFlat,centerP2,{trial:5.5},.5);
const originalOrder=result=>result.results.find(t=>t.key==='1234').moves;
test('3D axis separation and swept translations catch a mid-path obstacle',()=>{
  const a=M.rect('a',-1,1,-2,-1,0,1),b=M.rect('b',-.2,.2,-.1,.1,.2,.6);
  assert.ok(M.separation(a,b)>0);
  assert.ok(M.separation(M.rect('end',-1,1,1,2,0,1),b)>0);
  const sweep=M.translatedSweep(a,3,0);
  assert.ok(M.separation(sweep,b)<0);
  assert.ok(M.separation(sweep,{...b,l:1.01,r:2})>0);
  assert.equal(M.separation(sweep,{...b,l:1,r:2}),0);
  const tri=M.prism('tri',-1,1,[[0,0],[2,0],[0,2]]);
  assert.ok(M.separation(tri,M.rect('box',0,1,1.1,1.9,1.1,1.9))>0);
});
test('CRS box evaluates every order and every prior-wall state with finite results',()=>{
  assert.equal(owned.results.length,24);assert.equal(new Set(owned.results.map(r=>r.key)).size,24);
  assert.equal(owned.uniqueMoves,32);
  for(const result of owned.results){
    assert.equal(result.state,'BLOCKED');
    assert.equal(new Set(result.order).size,4);
    let mask=0;
    for(const m of result.moves){
      assert.equal(m.priorMask,mask);mask|=1<<m.index;
      assert.deepEqual(m.checks.map(q=>q.phase),['Insert','Clamp','Bend','Retract','Remove']);
      assert.ok(m.checks.every(q=>q.count>=1&&Number.isFinite(q.minTip)));
      assert.ok(m.checks[2].count>=183);
      assert.ok(m.outsideGap>0);
    }
    assert.ok(result.moves.at(-1).checks.some(q=>q.events.some(h=>h.obstacle==='Punch')));
  }
  const v=originalOrder(owned);
  assert.deepEqual(v.map(m=>m.clockwise),[0,180,90,180]);
  assert.deepEqual(v.map(m=>m.blocked),[false,false,true,true]);
  assert.deepEqual(v[2].setup.punchSections,[4,2]);
  assert.deepEqual(v[2].sideMargins.map(m=>m.margin),[-.12,-.12]);
  for(const i of [2,3]){
    const m=v[i];
    assert.deepEqual(m.checks.slice(0,4).map(q=>q.state),['HIT','HIT','HIT','HIT']);
    const e=m.checks[0].worst,ctx=M.context(crs,crsFlat,centerP2,{},i,m.priorMask);
    const g=M.pose(ctx,0,e.at);
    almost(e.axisGap,-.120);
    assert.ok(g.work.some(w=>w.name===e.part&&g.tools.some(t=>t.name===e.obstacle&&M.separation(w,t)<-.119)));
  }
});
test('Additional P2 section changes simulated coverage only, gauge and load checks remain open',()=>{
  assert.equal(trial.results.length,24);
  assert.ok(trial.results.every(r=>r.state==='REVIEW'&&!r.hits));
  const v=originalOrder(trial);
  assert.deepEqual(v.map(m=>m.setup.punchSections.reduce((a,b)=>a+b)),[7.5,7.5,5.5,5.5]);
  assert.deepEqual(v[3].setup.dieSections,[4,2]);
  assert.deepEqual(v[3].sideMargins.map(x=>x.margin),[.13,.13]);
  for(const m of v){
    assert.equal(m.checks[2].state,'CONTACT');
    assert.ok(m.checks[2].events.every(e=>e.obstacle.endsWith('finger')));
  }
  assert.equal(M.span('P2',5.42208).total,6);
  assert.equal(M.span('P4',5.42208),null);
  assert.equal(Object.values(api.toolingInventory.segments).flat().length,40);
});
test('Motion is continuous across clamp, forming, recovery, lift and staging',()=>{
  const c=M.context(crs,crsFlat,centerP2,{},2,3);
  almost(c.travel.contactX,1.3823824633);almost(c.travel.fingerEdgeMargin,2.21104);
  almost(c.travel.nominalOpening,1.874315);
  for(let stage=1;stage<5;stage++){
    const a=M.pose(c,stage-1,1),b=M.pose(c,stage,0);
    almost(a.tip,b.tip);almost(a.angle,b.angle);
    a.baseCenter.forEach((x,i)=>almost(x,b.baseCenter[i]));
    assert.equal(a.work.length,b.work.length);
    a.work.forEach((part,i)=>part.v.forEach((p,j)=>p.forEach((v,k)=>almost(v,b.work[i].v[j][k]))));
  }
  almost(M.pose(c,2,1).angle,90.8);almost(M.pose(c,3,1).angle,90);
  almost(M.pose(c,4,1).baseCenter[0],-c.park);almost(M.pose(c,0,0).baseCenter[0],-c.park);
  almost(M.pose(c,4,1).baseCenter[1],c.o.lift);
  const short=M.analyze(crs,crsFlat,centerP2,{trial:5.5,extra:0},4);
  assert.ok(originalOrder(short).every(m=>m.checks[4].events.some(e=>e.obstacle==='Punch')));
});
test('Invalid inputs fail closed and unreachable stops, spacing and opening limits are explicit',()=>{
  const ctx=o=>M.context(crs,crsFlat,centerP2,o,0,0);
  assert.throws(()=>ctx({lift:NaN}));assert.throws(()=>ctx({start:-1}));
  assert.throws(()=>ctx({profile:'0,0,0\n1,-1,1'}));
  assert.throws(()=>ctx({profile:'0,0,0\n3.744,0,0'}));
  assert.deepEqual(ctx({profile:'0,0,0\n3.744,-1,1',reverse:true}).lines[1],[3.744,-1,1]);
  assert.match(ctx({projection:2.125}).constraints.join(),/travel/);
  assert.match(ctx({half:6.21875}).constraints.join(),/fit/);
  assert.match(ctx({half:1}).constraints.join(),/spacing/);
  assert.match(ctx({extra:2}).constraints.join(),/opening/);
  assert.equal(ctx({opening:.984}).V,.984);
  assert.throws(()=>M.context(crs,crsFlat,[{...centerP2[0],position:'offset'}],{},0,0),/centered/);
  assert.throws(()=>M.context(crs,crsFlat,[{...centerP2[0],die:'D2'}],{},0,0),/continuous/);
  assert.throws(()=>M.analyze(crs,crsFlat,centerP2,{},0));
});
test('Other supported parts, opposite directions, one bend, and D1 holder coverage',()=>{
  const p=api.readPart(api.sampleText);p.bends[1].dir='Down';
  const setups=p.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
  const out=M.analyze(p,api.develop(p,.4),setups,{dieHeight:2.65});
  assert.equal(out.results.length,2);
  assert.ok(out.results.every(r=>!r.moves[0].flip&&r.moves[0].clockwise===0));
  assert.equal(out.results.find(r=>r.key==='21').moves[0].materialFace,'B');
  assert.ok(out.results.every(r=>r.moves[1].flip));
  assert.deepEqual(out.results[0].moves[0].setup.holderSections,[6,6]);
  p.bends.pop();assert.equal(M.analyze(p,api.develop(p,.4),setups.slice(0,1)).results.length,1);
});
