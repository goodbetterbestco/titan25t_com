const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path');
// Run with node --test. Exercise the script from the actual offline review file.
const file='Titan25T_Part_Review.html';
const src=fs.readFileSync([path.join(__dirname,'..',file),path.join(__dirname,file)].find(f=>fs.existsSync(f)),'utf8');
const page=src.split('<script>')[1].split('</script>')[0];
const map={},get=id=>{assert.ok(map[id],"missing element "+id);return map[id]};
function stub(id,value=''){
 return map[id]={
    id,value,hidden:false,disabled:false,checked:false,handlers:{},classList:{toggle(){}},querySelectorAll(){return[]},
    addEventListener(n,f){this.handlers[n]=f},
    get validity(){return {valid:this.value!==''&&!(Number(this.value)<0)&&!(id==='k'&&Number(this.value)>1)}},
    get valueAsNumber(){return this.value===''?NaN:Number(this.value)},
    click(){if(!this.disabled)this.onclick()},
    set innerHTML(s){
      this.content=s;
      if(id==='dims'||id==='loadCards'||id==='toolList'){
        for(const m of s.matchAll(/ id="(\w+)"/g))stub(m[1]);
        for(const m of s.matchAll(/<input [^>]*id="(d\d+)" [^>]*value="([^"]*)"/g))stub(m[1],m[2]);
        for(const m of s.matchAll(/<select [^>]*id="(d\d+)">([\s\S]+?)<\/select>/g))stub(m[1],m[2].includes('selected>Up')?'Up':'Down');
      }
    }
 };
}
for(const m of src.split('<script>')[0].matchAll(/ id="(\w+)"/g))stub(m[1]);
const test=require('node:test');
const api=new Function('document',page+'\nreturn {Motion,crsText,develop,motionExport,readPart,boxText,machineLimits,capacityRows,evaluateBend,reviewLoads,loadPart,sampleText,renderReview,saveReview,openFile,readFingerOverrides,intercept:fn=>download=fn};')({getElementById:get});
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
test('Effective openings, 8t, continuous holder support and short trial tools',()=>{
  assert.equal(check({t:.25,nominal:.25},{die:'D1D'}).status,'REJECT');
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
  for(const die of ['D2','D3','D4']){
    assert.equal(check({width:4,t:.035},{die,tons:3}).status,'PASS');
    assert.equal(check({width:4.000001,t:.035},{die,tons:3}).status,'REJECT');
  }
  assert.equal(check({width:3},{die:'D2',tons:3}).effectiveV,1.949);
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
function enter(id,value,parent=id){
  const target=get(id);
  target.value=String(value);
  get(parent).handlers.input({target});
}
test('Startup, failed imports and closing leave the planner empty, with one expandable chart',async()=>{
  assert(get('workspace').hidden&&!get('empty').hidden);
  assert.equal(get('title').textContent,'');
  assert.equal(api.motionExport(),null);
  assert.deepEqual(src.match(/<details[^>]*>/g),['<details id="chart">']);
  await api.openFile({name:'bad.step',text:async()=>''});
  assert(!get('errors').hidden&&get('workspace').hidden);
  get('box').click();
  assert(!get('workspace').hidden&&get('empty').hidden);
  await api.openFile({name:'bad.stp',text:async()=>''});
  assert.equal(get('title').textContent,'BOX-01.step');
  get('closePart').click();
  assert(get('workspace').hidden&&!get('empty').hidden);
  assert.equal(get('loadCards').content,'');
  assert.equal(get('title').textContent,'');
  let finish;
  const late=api.openFile({name:'late.step',text:()=>new Promise(resolve=>{finish=resolve})});
  get('sample').click();finish(api.boxText);await late;
  assert.equal(get('title').textContent,'DEMO-01_A.step');
  get('closePart').click();
});
test('A new job starts with CRS, calculated loads, visible inherited finger values and no attestations',async()=>{
  await api.openFile({name:'Part.STP',text:async()=>api.crsText});
  assert.equal(get('title').textContent,'Part.STP');
  assert.equal(get('material').value,'CRS · A1008');
  assert.equal(get('family').value,'mild');
  assert.equal(get('k').value,'0.410');
  assert.equal(get('nominal').value,'0.12');
  assert.equal(get('tensile').value,'60');
  assert.doesNotMatch(get('loadCards').content,/checkbox|verified|hold|preview/i);
  const review=api.renderReview();
  assert.equal(review.status,'HOLD');
  for(const r of review.results){
    assert.equal(r.setup.punch,'P2');assert.equal(r.setup.die,'D5');
    assert.equal(r.setup.position,'center');
    assert.equal(r.setup.tonnageSource,'estimate');
    assert.ok(Math.abs(r.setup.tons-8.0859375*r.engagedLength/12)<1e-8);
    assert.equal(r.setup.ratings.die,null);
    assert.equal(get('finger'+r.bendId+'projection').value,'3.4375');
  }
  assert.deepEqual(api.readFingerOverrides(),{});
  assert.equal(get('mExtra').value,'1.674315');
  assert.equal(get('mProfile').value.split('\n').length,6);
  enter('fingerB2left',-2,'mControls');
  enter('mHalf',1.7,'mControls');
  assert.equal(get('fingerB1left').value,'-1.7');
  assert.equal(get('fingerB2left').value,'-2');
  assert.deepEqual(api.readFingerOverrides(),{B2:{left:-2}});
  enter('d3',.10,'dims');
  assert.equal(+get('nominal').value,.10);
  enter('nominal',.125);enter('d3',.11,'dims');
  assert.equal(+get('nominal').value,.125);
  enter('family','al6061');
  assert.equal(get('material').value,'6061-T6');
  assert.equal(get('tensile').value,'45');
  get('box').click();
  assert.equal(get('family').value,'mild');
  assert.equal(+get('nominal').value,.06);
  assert.deepEqual(api.readFingerOverrides(),{});
});
test('Explicit STEP stock labels survive import, and new jobs reset material fields',()=>{
  const tagged=label=>api.sampleText.replace('DATA;', 'DATA;\n#99990='+label+';');
  api.loadPart(tagged("MATERIAL_DESIGNATION('Aluminum 6061-T6',#1)"),'stock.step');
  assert.equal(get('family').value,'al6061');
  assert.equal(get('material').value,'Aluminum 6061-T6');
  assert.equal(get('tensile').value,'45');
  api.loadPart(tagged("DESCRIPTIVE_REPRESENTATION_ITEM('Material','AISI 304')"),'stock.step');
  assert.equal(get('family').value,'stainless');
  assert.equal(get('material').value,'AISI 304');
  api.loadPart(api.sampleText,'304.step');
  assert.equal(get('family').value,'mild');
  assert.equal(get('material').value,'CRS · A1008');
});
test('Estimated limits cannot qualify a setup, and partial references survive in a draft',()=>{
  api.loadPart(api.sampleText.replace('Open CASCADE Shape Model','Custom model'),'test.step');
  for(const k of ['B1','B2'])enter(k+'tons',4,'loadCards');
  enter('D5rate',10,'toolList');enter('D5source','synthetic die','toolList');
  enter('P2source','synthetic punch','toolList');
  const review=api.renderReview();
  assert.equal(review.status,'HOLD');
  for(const r of review.results){
    assert.equal(r.setup.ratingDetails.die.reference,'synthetic die');
    assert.equal(r.setup.ratingDetails.punch.basis,'estimate');
    assert.equal(r.setup.source,'');
  }
  enter('P2rate',10,'toolList');
  assert.equal(api.renderReview().status,'PASS');
  enter('mV','0.984','mControls');
  const changed=api.renderReview().results[0].setup;
  assert.equal(changed.ratingDetails.die.basis,'unrated');
  assert.equal(changed.ratingDetails.die.reference,null);
  assert.equal(changed.tonnageSource,'estimate');
});
test('One reference per tool, manual readings and valid geometry are needed for a passing export',()=>{
  const files=[];
  api.intercept((name,text)=>files.push({name,data:JSON.parse(text)}));
  function prepare(){
    enter('material','TEST ONLY');enter('nominal',.0625);
    for(const k of ['B1','B2']){
      for(const [field,v] of Object.entries({punch:'P1',die:'D1A',position:'center',tons:4}))
        enter(k+field,v,'loadCards');
    }
    for(const id of ['P1','D1A','H1']){
      enter(id+'rate',10,'toolList');enter(id+'source','synthetic test','toolList');
    }
    get('accept').click();
  }
  get('sample').click();prepare();
  assert.equal(api.renderReview().status,'HOLD');assert.ok(get('passed').disabled);
  api.loadPart(api.sampleText.replace('Open CASCADE Shape Model','Custom model'),'test.step',false);
  assert.ok(+get('B1tons').value>0);assert.ok(+get('nominal').value>0);
  prepare();assert.equal(api.renderReview().status,'PASS');get('passed').click();
  assert.equal(files.length,1);assert.equal(files[0].data.tonnageApproved,true);
  enter('B2tons',26,'loadCards');assert.equal(api.renderReview().status,'REJECT');
  assert.ok(get('passed').disabled);api.saveReview(true);assert.equal(files.length,1);
  get('save').click();assert.match(files[1].name,/_draft.json$/);
  assert.equal(files[1].data.tonnageApproved,false);
  assert.equal(files[1].data.tonnageReview.results[1].status,'REJECT');
  for(const {data} of files)assert.ok(data.geometryAccepted&&!data.productionReleased&&!data.clearanceChecked);
  enter('B1die','D5','loadCards');
  const reset=api.renderReview().results[0].setup;
  assert.equal(reset.tonnageSource,'estimate');assert.ok(reset.tons>0);
  assert.equal(reset.ratings.die,null);assert.equal(reset.ratings.holder,null);
  assert.equal(get('B2tons').value,'26');
  prepare();enter('d0',.375,'dims');
  assert.ok(api.renderReview().results.every(r=>r.setup.tonnageSource==='estimate'));
  assert.ok(get('passed').disabled);assert.match(get('limits').textContent,/20 tons/);
  assert.equal(api.renderReview().status,'REJECT');
  get('reset').click();prepare();enter('nominal',.375);
  assert.ok(get('passed').disabled);
  assert.equal(api.renderReview().results[0].setup.tonnageSource,'estimate');
});

test('Box STEP, developed cross, four views and a geometry-only draft',()=>{
  get('box').click();
  assert.equal(get('title').textContent,'BOX-01.step');
  assert.equal(get('errors').hidden,true);
  assert.equal(get('span').textContent,'Flat · 10.750 × 8.750 in');
  assert.match(get('svg').content,/FACE A UP/);
  const views=new Set();
  for(let i=0;i<=4;i++){
    get('view'+i).click();
    assert.doesNotMatch(get('svg').content,/undefined|NaN|Infinity/);
    views.add(get('svg').content);
  }
  assert.equal(views.size,5);
  const files=[];
  api.intercept((name,text)=>files.push({name,data:JSON.parse(text)}));
  get('accept').click();get('save').click();api.saveReview(true);
  assert.equal(files.length,1);
  const {name,data}=files[0],model=data.model,v=data.previewFlat;
  assert.equal(name,'BOX-01_draft.json');
  assert.equal(data.example,true);
  assert.deepEqual([model.outsideX,model.outsideY,model.height,model.t,model.r],[8,6,1.5,.06,.1]);
  assert.equal(v.outline.length,12);
  assert.ok(Math.abs(v.width-10.749557489045134)<1e-9&&Math.abs(v.depth-8.749557489045134)<1e-9);
  const area=Math.abs(v.outline.reduce((a,[x,y],i)=>{
    const [u,w]=v.outline[(i+1)%v.outline.length];return a+x*w-y*u;
  },0)/2);
  assert.ok(Math.abs(area-(v.width*v.depth-4*v.arm**2))<1e-8);
  for(const b of v.bends){
    const [[x,y],[u,w]]=b.centerline;
    assert.ok(Math.abs(Math.hypot(x-u,y-w)-b.engagedLength)<1e-9);
    assert.ok(Math.abs(b.d-1.4373893722612838)<1e-9);
  }
  assert.equal(data.tonnageReview.status,'HOLD');
  assert.deepEqual(data.tonnageReview.results.map(r=>r.engagedLength),[7.68,7.68,5.68,5.68]);
  assert.ok(data.geometryAccepted&&!data.tonnageApproved&&!data.calibrated&&!data.clearanceChecked&&!data.productionReleased);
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
test('Box edits propagate to both opposite bends, invalidate loads and reject impossible walls',()=>{
  get('box').click();
  const edit=(id,value)=>{get(id).value=String(value);get('dims').handlers.input({target:get(id)});};
  get('accept').click();
  enter('B4tons',3,'loadCards');edit('d1',7);
  assert.equal(get('B4tons').value,'1.125');assert.equal(get('save').hidden,true);
  assert.deepEqual(api.renderReview().results.map(r=>r.engagedLength),[7.68,7.68,6.68,6.68]);
  edit('d2',.15);assert.ok(get('accept').disabled);
  get('reset').click();assert.equal(get('span').textContent,'Flat · 10.750 × 8.750 in');
  get('k').value='0.5';get('k').handlers.input();
  assert.equal(get('span').textContent,'Flat · 10.768 × 8.768 in');
  const broken=api.boxText.replace(/CYLINDRICAL_SURFACE\(([^,]+),([^,]+),[^)]+\)/,'CYLINDRICAL_SURFACE($1,$2,9.0)');
  assert.notEqual(broken,api.boxText);assert.throws(()=>api.readPart(broken),/Unsupported box/);
  get('sample').click();
  assert.ok(get('boxViews').hidden);
  assert.equal(get('span').textContent,'8.000 × 7.625 in');
});

test('All 40 segments counted once, including the shared four-way die',()=>{
  const {segments}=api.renderReview().toolingInventory;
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
  assert.deepEqual(v.map(m=>m.clockwise),[180,180,90,180]);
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
  assert.equal(Object.values(api.renderReview().toolingInventory.segments).flat().length,40);
});
test('Motion is continuous across clamp, forming, recovery, lift and staging',()=>{
  const c=M.context(crs,crsFlat,centerP2,{},2,3);
  almost(c.travel.contactX,1.3823824633);almost(c.travel.fingerEdgeMargin,.21104);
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
  assert.ok(out.results.every(r=>r.moves[1].flip));
  assert.deepEqual(out.results[0].moves[0].setup.holderSections,[6,6]);
  p.bends.pop();assert.equal(M.analyze(p,api.develop(p,.4),setups.slice(0,1)).results.length,1);
});
test('Motion UI exports both cases, prints current order, and discards stale studies',()=>{
  const files=[];api.intercept((name,data)=>files.push({name,data:JSON.parse(data)}));
  get('crs').click();
  assert.match(get('mCounts').textContent,/24 of 24/);
  assert.equal(api.motionExport().status,'BLOCKED');
  for(const projection of ['front','side','wide','iso']){
    get('mView').value=projection;get('mView').handlers.change();
    assert.doesNotMatch(get('mSvg').content,/NaN|Infinity|undefined/);
  }
  get('mOrder').value='3412';get('mOrder').handlers.change();
  get('mPreview').click();const pages=get('mPages').content;
  assert.match(pages,/B3 .*1 OF 4/);
  assert.equal(pages.split('PLANNING ONLY').length,5);
  assert.doesNotMatch(pages,/NaN|Infinity|undefined|OPEN|HOLD/);
  assert.match(pages,/Estimated tons/);
  get('mExport').click();assert.equal(files[0].data.motion.selectedOrder,'3412');
  get('mToggle').click();assert.equal(api.motionExport().status,'REVIEW');
  get('mExport').click();assert.equal(files[1].data.motion.trialTool,true);assert.equal(files[1].data.motion.selectedOrder,'3412');
  assert.equal(files[1].data.tonnageReview.status,'HOLD');
  assert.ok(files.every(f=>!f.data.productionReleased&&!f.data.clearanceChecked));
  get('mToggle').click();assert.equal(get('mTrial').value,'0');
  assert.equal(api.motionExport().trialTool,false);
  enter('B1tons',12,'loadCards');get('mV').value='0.984';
  get('mControls').handlers.input({target:get('mV')});
  assert.ok(+get('B1tons').value>5);assert.equal(api.renderReview().results[0].setup.tonnageSource,'estimate');
  assert.equal(api.renderReview().results[0].effectiveV,.984);
  assert.equal(api.motionExport(),null);assert.equal(get('mSheets').hidden,true);
  get('mRun').click();assert.ok(api.motionExport());
  get('d1').value='6.4';get('dims').handlers.input({target:get('d1')});
  assert.equal(api.motionExport(),null);get('mExport').click();assert.equal(files.length,2);
  get('mRun').click();get('B2die').value='D2';get('loadCards').handlers.input({target:get('B2die')});
  assert.equal(api.motionExport(),null);get('mRun').click();assert.equal(api.motionExport(),null);assert.match(get('mNote').textContent,/continuous tool length/);
  get('sample').click();assert.equal(get('mTrial').value,'0');assert.equal(get('mV').value,'1.024');
});

