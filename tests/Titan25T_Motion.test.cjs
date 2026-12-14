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
const api=new Function('document',page+'\nreturn {Motion,readPart,crsText,develop,boxGeometry,sampleText,motionExport,focusMotion,replayStep,showPose,intercept:fn=>download=fn};')({getElementById:get});
const M=api.Motion,p=api.readPart(api.crsText),f=api.develop(p,.41);
const tools=p.bends.map(()=>({punch:'P2',die:'D5',position:'center'}));
const original=M.analyze(p,f,tools),row=original.results.find(r=>r.key==='1234');
function near(a,b,tol=1e-6){assert.ok(Math.abs(a-b)<tol,a+' differs from '+b)}
function ranges(g,filter=()=>true){
 const pts=g.work.filter(filter).flatMap(a=>(a.rings||[a.l,a.r].map(x=>a.v.map(([y,z])=>[x,y,z]))).flat());
 return [0,1,2].flatMap(i=>[Math.min(...pts.map(a=>a[i])),Math.max(...pts.map(a=>a[i]))]);
}
function compare(a,b){a.forEach((v,i)=>near(v,b[i]))}
test('Linear time clipping catches buried obstacles and respects touching and lateral misses',()=>{
 const cube=(x,y)=>M.rect('box',x,x+1,y,y+1,0,1);
 compare(M.contactInterval(cube(0,0),cube(0,2),4,0),[.25,.75]);
 compare(M.contactInterval(cube(0,4),cube(0,2),-4,0),[.25,.75]);
 assert.equal(M.contactInterval(cube(0,0),cube(1,2),4,0),null);
 assert.equal(M.contactInterval(cube(0,0),cube(0,1),0,0),null);
 const bar=z=>M.prism('bar',0,1,[[0,z],[2,z+2],[2,z+2.1],[0,z+.1]]);
 assert.equal(M.contactInterval(bar(0),bar(.4),0,0),null);
 compare(M.contactInterval(bar(0),bar(.4),0,1),[.3,.5]);
});
test('Transfer ends coincide with the previous exit and following entry in all 72 transitions',()=>{
 for(const seq of original.results)for(const [n,m] of seq.moves.entries()){
   const c=M.context(p,f,tools,{},m.index,m.priorMask),prev=seq.moves[n-1];
   compare(ranges(M.transfer(c,m,prev,1)),ranges(M.pose(c,0,0)));
   if(!prev)continue;
   const prior=M.context(p,f,tools,{},prev.index,prev.priorMask);
   const incoming=M.transfer(c,m,prev,0),outgoing=M.pose(prior,4,1);
   compare(ranges(incoming),ranges(outgoing));
   compare(ranges(incoming,a=>a.name==='Web'),ranges(outgoing,a=>a.name==='Web'));
   for(const u of [.25,.5,.75]){
     const g=M.transfer(c,m,prev,u);
     assert.ok(ranges(g)[3]<-m.frontBound);
   }
 }
});
test('Formed box has specified dimensions. Altered angular resolution preserves contact',()=>{
 const m=row.moves[3],c=M.context(p,f,tools,{},m.index,m.priorMask);
 const [a,b,d,e,z,w]=ranges(M.pose(c,4,.5));
 compare([b-a,e-d,w-z],[6,8,1.5]);
 const precise=M.analyze(p,f,tools,{},.5).results.find(r=>r.key==='1234');
 assert.ok(precise.moves[2].checks[2].count>row.moves[2].checks[2].count);
 assert.equal(precise.moves[2].checks[2].state,'HIT');
});
test('An overlap window contains a real simultaneous intersection and reported witness',()=>{
 for(const m of row.moves.slice(2))for(const phase of [0,1]){
   const c=M.context(p,f,tools,{},m.index,m.priorMask);
   for(const hit of m.checks[phase].events){
     assert.ok(hit.windows.some(([a,b])=>hit.at>=a-1e-7&&hit.at<=b+1e-7));
     for(const [a,b] of hit.windows){
       assert.ok(0<=a&&a<b&&b<=1);
       const g=M.pose(c,phase,(a+b)/2);
       assert.ok(g.work.some(q=>q.name===hit.part&&g.tools.some(z=>z.name===hit.obstacle&&M.separation(q,z)<-1e-7)));
     }
   }
 }
});
test('Isolated size comparison uses the original inventory and preserves the source',()=>{
 const result=M.resizeStudy(p,f,tools,{trial:5.5},2,'outsideY',6.5);
 assert.equal(result.orders,24);assert.equal(result.remaining,4);
 assert.equal(result.results.find(r=>r.key==='1234').state,'REVIEW');
 assert.equal(p.outsideY,6);assert.equal(result.release,false);
 assert.equal(M.span('P2',5.42208).total,6);
 assert.throws(()=>M.resizeStudy(p,f,tools,{},2,'outsideX',.4));
});
test('Orbit, staged playback, dimensions, study export and invalidation use the live UI',()=>{
 get('crs').click();
 for(let i=0;i<24;i++){
   api.replayStep(i+.4);
   assert.doesNotMatch(get('mSvg').content,/NaN|undefined|Infinity/);
   assert.match(get('mSvg').content,/<polygon/);
 }
 api.replayStep(24);
 get('mDimValue').value='6.5';get('mDimAxis').value='outsideY';get('mDimCompare').click();
 assert.equal(api.motionExport().dimensionComparison.remaining,4);
 get('mDimValue').handlers.input();assert.equal(api.motionExport().dimensionComparison,null);
 const files=[];api.intercept((name,raw)=>files.push(JSON.parse(raw)));
 get('mExport').click();
 assert.equal(files[0].motion.status,'BLOCKED');assert.ok(!files[0].productionReleased);
 get('mControls').handlers.input({target:get('mStart')});assert.equal(api.motionExport(),null);
});

test('BOX-01 default fingers fit every edge in every sequence. CONTACT stays visible',()=>{
 for(const seq of original.results){
  assert.equal(seq.relocations,0);
  for(const [i,m] of seq.moves.entries()){
   const g=m.fingers;
   assert.equal(g.from,seq.moves[i-1]?.id??null);
   assert.equal(g.manual.action,i?'KEEP BOTH':'SET BOTH');
   assert.equal(g.manual.relocationRequired,i?false:null);
   assert.equal(g.powered.action,i?'KEEP X/R':'SET X/R');
   compare([g.manual.left,g.manual.right,g.manual.projection,g.manual.clearGap],[-1.5,1.5,3.4375,1]);
   compare(g.contactMargins,[0,1].map(()=>m.index<2?1.21104:.21104));
   assert.equal(g.status,'REVIEW');assert.equal(g.verified,false);
  }
 }
});
test('Per-bend centers drive solids and actions in the selected order, independent of the pose cache',()=>{
 const o={fingers:{B1:{left:-2},B2:{right:2},B4:{projection:3.5}}};
 const s=M.analyze(p,f,tools,o,4);
 const a=s.results.find(x=>x.key==='1234').moves.map(m=>m.fingers);
 assert.equal(a[1].manual.action,'MOVE BOTH');
 compare([a[1].manual.delta.left,a[1].manual.delta.right],[.5,.5]);
 assert.equal(a[2].manual.action,'MOVE RIGHT');near(a[2].manual.delta.right,-.5);
 assert.equal(a[3].manual.projectionAction,'RESET BOTH E');assert.equal(a[3].manual.action,'RESET BOTH E');
 assert.equal(a[3].manual.relocationRequired,true);assert.equal(a[3].powered.action,'RECHECK ZERO');
 const b=s.results.find(x=>x.key==='2134').moves[2].fingers;
 assert.equal(b.from,'B1');assert.equal(b.manual.action,'MOVE LEFT');near(b.manual.delta.left,.5);
 const scene=M.pose(M.context(p,f,tools,o,0,0),0,1);
 assert.equal(scene.tools.find(x=>x.name==='Left finger').l,-3);
 assert.equal(scene.tools.find(x=>x.name==='Right finger').r,2.5);
});
test('Shared setup, invalid gap and contact, X only and datum changes',()=>{
 assert.deepEqual(M.sharedSetup(p,f,1.5,3.4375,.03),{half:1.5,projection:3.4375});
 const fit=M.sharedSetup(p,f,6.21875,2.125,.03);
 near(fit.half,1.68104);near(fit.projection,2.68612);
 assert.throws(()=>M.sharedSetup(p,{bends:[{engagedLength:4.1,d:1.2}]},1.5,3,.03));
 assert.throws(()=>M.sharedSetup(p,{bends:[{engagedLength:5,d:21}]},1.5,3,.03));
 const bad=M.analyze(p,f,tools,{fingers:{B3:{left:-2},B2:{left:-1,right:1}}},4).results.find(x=>x.key==='1234');
 assert.equal(bad.moves[2].fingers.status,'BLOCKED');assert.equal(bad.moves[1].fingers.status,'BLOCKED');
 assert.equal(bad.moves[3].fingers.manual.verifyAfterInvalid,true);
 assert.equal(bad.moves[2].fingers.manual.action,'HOLD');assert.equal(bad.moves[3].fingers.manual.action,'VERIFY BOTH');
 const ch=api.readPart(api.sampleText),cf=api.develop(ch,.41),set=ch.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 const second=M.analyze(ch,cf,set,{projection:4,dieHeight:2.65},4).results.find(r=>r.key==='12').moves[1];
 assert.equal(second.fingers.powered.action,'CHANGE X');
 assert.equal(second.fingers.manual.relocationRequired,false);
 const change=M.fingerPlan({...row.moves[1],setup:{...row.moves[1].setup,die:'D1C'}},row.moves[0]);
 assert.equal(change.powered.action,'RECHECK ZERO');
});
test('Finger table, overrides, automatic fit, print and export agree and clear on reload',()=>{
 get('crs').click();get('mOrder').value='1234';get('mOrder').handlers.change();
 assert.equal(get('mFingersTable').content.split('KEEP BOTH').length,4);
 assert.match(get('mFingersTable').content,/Recheck datum after die section change/);
 assert.match(get('mFingersTable').content,/3\.4375</);
 get('fingerB2left').value='-2';get('mControls').handlers.input({target:get('fingerB2left')});
 assert.equal(api.motionExport(),null);get('mRun').click();get('mOrder').value='1234';get('mOrder').handlers.change();
 assert.match(get('mFingersTable').content,/MOVE LEFT/);
 assert.equal(api.motionExport().moves[1].fingers.manual.delta.left,-.5);
 get('mPreview').click();
 const pages=get('mPages').content;
 assert.equal(pages.split('printFinger').length,5);
 assert.match(pages,/B1 → B2/);assert.match(pages,/After removal → B2 · MOVE LEFT/);
 assert.doesNotMatch(pages,/undefined|NaN|Infinity/);
 get('fingerFit').click();assert.equal(+get('fingerB2left').value,-Number(get('mHalf').value));
 assert.equal(api.motionExport(),null);get('sample').click();assert.equal(get('fingerRow3').hidden,true);
});

test('The selected order has a provable zero minimum while contact and tooling blocks remain',()=>{
 const pick=M.optimizeFingers(p,f,tools,original,'1234',{all:true});
 assert.equal(pick.summary.ordersCompared,24);
 assert.equal(pick.summary.order,'1234');
 assert.equal(pick.summary.relocations,0);
 assert.equal(pick.summary.status,'BLOCKED');
 assert.equal(pick.summary.verified,false);
 for(const m of pick.chosen.moves){
   const a=m.fingers.manual;
   compare([a.left,a.right,a.projection],[-1.5,1.5,3.4375]);
   assert.equal(m.fingers.status,'REVIEW');
 }
});
test('Disjoint X travel windows require one manual stop, both projections, no lateral shifts',()=>{
 const ch=api.readPart(api.sampleText);
 ch.bends[1].leg=17.25;
 const cf=api.develop(ch,.41),set=ch.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 const rep=M.analyze(ch,cf,set,{projection:4,dieHeight:2.65},3);
 const result=M.optimizeFingers(ch,cf,set,rep,'12');
 assert.equal(result.summary.before,null);
 assert.equal(result.summary.relocations,1);assert.equal(result.summary.adjustments,2);
 const [a,b]=result.chosen.moves;
 assert.ok(a.gaugeDomain.projection[0][0]>b.gaugeDomain.projection[0][1]);
 assert.equal(b.fingers.manual.action,'RESET BOTH E');
 assert.equal(b.fingers.manual.lateralAction,'KEEP BOTH');
 assert.equal(b.fingers.powered.action,'CHANGE X');
 assert.ok([a,b].every(m=>m.fingers.status!=='BLOCKED'));
 assert.equal(rep.params.projection,4);
});
test('Keep constraints by bend ID, group compatible stops, and allow explicit relaxation',()=>{
 const fingers={B1:{left:-1.4},B2:{left:-1.6},B3:{left:-1.4},B4:{left:-1.6}};
 const rep=M.analyze(p,f,tools,{trial:5.5,fingers},4);
 const same=M.optimizeFingers(p,f,tools,rep,'1234');
 const group=M.optimizeFingers(p,f,tools,rep,'1234',{all:true});
 const free=M.optimizeFingers(p,f,tools,rep,'1234',{allowEdits:true});
 assert.equal(same.summary.order,'1234');assert.equal(same.summary.relocations,3);
 assert.equal(group.summary.before,3);assert.equal(group.summary.relocations,1);
 assert.equal(group.summary.adjustments,1);near(group.summary.travel,.2);
 assert.equal(group.chosen.blocked,0);
 for(const m of group.chosen.moves)near(m.fingers.manual.left,fingers[m.id].left);
 assert.equal(free.summary.order,'1234');assert.equal(free.summary.relocations,0);
 assert.deepEqual(free.report.params.fingers,{});
 assert.deepEqual(rep.params.fingers,fingers);
});
test('Search preserves non-gauge conflicts, honors edge limits, and refuses impossible locks',()=>{
 const bad=M.analyze(p,f,tools,{half:6,fingers:{B3:{right:2}}},4);
 assert.throws(()=>M.optimizeFingers(p,f,tools,bad,'1234'),/B3.*Fixed right/);
 const ok=M.optimizeFingers(p,f,tools,bad,'1234',{allowEdits:true});
 assert.equal(ok.summary.before,null);assert.equal(ok.summary.relocations,0);
 near(ok.report.params.half,1.68104);
 assert.equal(ok.chosen.blocked,row.blocked);
 for(const m of ok.chosen.moves)assert.ok(m.travel.fingerEdgeMargin>=.03-1e-7);
 const small=M.analyze(p,f,tools,{buffer:.6},4);
 assert.throws(()=>M.optimizeFingers(p,f,tools,small,'1234'),/Edge too short/);
});
test('Shift count matches independent exhaustive partitions for irregular ranges and fixed entries',()=>{
 const cases=[
  [[-3,-2],[1,2]], [[-3,-2],[2,3]], [[-1,3]], [[-1,-1],[2,3]]
 ];
 // Brute-force small integer-position grids for 4 moves. A change of both
 // centers and projection across one boundary must count only once.
 const list=[-3,-2,-1,0,1,2,3],depth=[3,4,5];
 const domain=(lo,hi)=>[[lo,hi]];
 for(let mask=0;mask<16;mask++){
   const moves=cases.map((zones,i)=>({
     id:'B'+(i+1),gaugeDomain:{
       centers:zones,
       projection:mask&(1<<i)?domain(3,3):domain(i===0?3:4,5)
     }
   }));
   const possible=moves.map(({gaugeDomain:g})=>{
     const centers=list.filter(x=>g.centers.some(([a,b])=>a<=x&&x<=b));
     return new Set(centers.flatMap(l=>centers.filter(r=>r-l>=2.4375).flatMap(r=>
       depth.filter(e=>g.projection.some(([a,b])=>a<=e&&e<=b)).map(e=>[l,r,e].join(',')))));
   });
   let best=4;
   for(let split=0;split<8;split++){
     let choices=possible[0],n=0;
     for(let j=1;j<4&&choices.size;j++){
       if(split&(1<<(j-1))){n++;choices=possible[j]}
       else choices=new Set([...choices].filter(k=>possible[j].has(k)));
     }
     if(choices.size)best=Math.min(best,n);
   }
   const plan=M.planFingers(moves,M.defaultInputs);
   assert.equal(plan.cost[0],best);
 }
});
test('UI previews changes without mutating the study, invalidates stale proposals, then applies to sheets and JSON',()=>{
 get('crs').click();get('fingerB2left').value='-1.6';get('mStep').value='2';
 get('mRun').click();get('mOrder').value='1234';get('mOrder').handlers.change();
 assert.equal(api.motionExport().relocations,2);
 get('fingerUnlock').checked=true;get('fingerSeek').click();
 assert.match(get('fingerSummary').textContent,/2 manual shifts.*0 manual shifts/);
 assert.match(get('fingerPreview').content,/KEEP BOTH/);
 assert.equal(get('fingerB2left').value,'-1.6');
 assert.equal(api.motionExport().fingerOptimization,null);
 get('mOrder').value='2134';get('mOrder').handlers.change();
 assert.equal(get('fingerSuggestion').hidden,true);
 get('fingerApply').click();assert.equal(api.motionExport().selectedOrder,'2134');
 get('fingerSeek').click();get('fingerApply').click();
 const m=api.motionExport();
 assert.equal(m.fingerOptimization.order,'2134');assert.equal(m.status,'BLOCKED');
 assert.equal(m.relocations,0);assert.equal(+get('fingerB2left').value,-Number(get('mHalf').value));
 get('mPreview').click();
 assert.match(get('mPages').content,/After removal → B1 · KEEP BOTH/);
 get('fingerSeek').click();get('mControls').handlers.input({target:get('mHalf')});
 assert.equal(api.motionExport(),null);assert.equal(get('fingerSuggestion').hidden,true);
});
test('A powered-only transition costs zero, and a modeled punch spanning the stops permits no lateral solution',()=>{
 const ch=api.readPart(api.sampleText),cf=api.develop(ch,.41),set=ch.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 const rep=M.analyze(ch,cf,set,{projection:4,dieHeight:2.65},3);
 const pick=M.optimizeFingers(ch,cf,set,rep,'12');
 assert.equal(pick.summary.relocations,0);
 assert.equal(pick.chosen.moves[1].fingers.powered.action,'CHANGE X');
 const clash=M.analyze(p,f,tools,{profile:'0 0 0\n0.05 -0.1 1.6\n3.744 -0.5 0.5'},4);
 assert.throws(()=>M.optimizeFingers(p,f,tools,clash,'1234',{all:true}),/Insert interference with Punch/);
});
