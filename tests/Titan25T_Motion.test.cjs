const assert=require('node:assert/strict'), test=require('node:test');
const {get,api,document,pending,tick,plainValues}=require('./bend-sheet.cjs');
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
 for(const sign of [-1,1]){
   const start=cube(0,0),middle=cube(2*sign,0),end=cube(4*sign,0);
   assert.ok(M.separation(start,middle)>0&&M.separation(end,middle)>0);
   const sweep=M.translatedSweep(start,0,0,4*sign);
   assert.ok(M.separation(sweep,middle)<0);
   compare(M.contactInterval(start,middle,0,0,4*sign),[.25,.75]);
   assert.equal(M.contactInterval(start,cube(2*sign,1),0,0,4*sign),null);
 }
 assert.throws(()=>M.translatedSweep(cube(0,0),1,0,1),/Split lateral/);
});
test('Quarter-inch clearance measures the 3D gap and only applies to part versus machine structure',()=>{
 const work=M.rect('B1',0,1,0,1,0,1);
 const block=(type,dx,dy=0,dz=0)=>M.rect('Obstacle',1+dx,2+dx,1+dy,2+dy,1+dz,2+dz,type);
 const inspect=(solid,a=work)=>{
   const short=new Set(),g={work:[a],tools:[solid],phase:0,active:'B1'};
   const hits=M.collidingParts(g,short);
   return [hits.has('B1'),short.has('B1')];
 };
 for(const type of ['ram','frame','gauge','holder']){
   assert.deepEqual(inspect(block(type,.25)),[false,false]);
   assert.deepEqual(inspect(block(type,.249)),[false,true]);
   assert.deepEqual(inspect(block(type,0)),[false,true]);
   assert.deepEqual(inspect(block(type,-.01,-.01,-.01)),[true,false]);
 }
 for(const type of ['punch','die','finger']){
   assert.deepEqual(inspect(block(type,.01)),[false,false]);
   assert.deepEqual(inspect(block(type,-.01,-.01,-.01)),[true,false]);
 }
 // Pure axis tests reject all three of these diagonal configurations.
 for(const offsets of [[.15,.20,0],[0,.15,.20],[.15,.12,.16]]){
   const obstacle=block('frame',...offsets);
   near(M.separation(work,obstacle,Infinity,true),.25);
   assert.deepEqual(inspect(obstacle),[false,false]);
   assert.deepEqual(inspect(block('frame',...offsets.map(v=>v*.99))),[false,true]);
 }
 // Neither endpoint of this slide is close to the support.
 const support=M.rect('Gauge beam',2,3,.2,.8,1.2,2,'gauge');
 assert.deepEqual(inspect(support),[false,false]);
 assert.deepEqual(inspect(support,{...work,l:4,r:5}),[false,false]);
 assert.deepEqual(inspect(support,M.translatedSweep(work,0,0,4)),[false,true]);
});
test('The 29″ frame leaves exactly 0.25″ per side at 28.50″, even with the review buffer off',()=>{
 const channel=api.readPart(api.sampleText),stock=api.loadStock(api.sampleText);
 for(const width of [28.49,28.50,28.51]){
   // The 165° leg clears the punch when the four-way holder is installed.
   // Keep the full 3.5″ reach so the frame limits the width in all phases.
   const part={...channel,width,bends:[{...channel.bends[0],leg:3.5,angle:165}]};
   const row=api.planPart(part,stock,.41).rows[0];
   const {moves:[move]}=M.analyze(part,api.develop(part,.41),[row.ctx.s],{buffer:0}).results[0];
   assert.equal(move.blocked,width>28.50);
   assert.ok(move.outsideGap>=.25);
   if(!move.blocked){assert.equal(row.why,'');continue}
   assert.match(row.why,/less than 0\.25″ clearance.*frame/);
   for(const check of move.checks){
     assert.equal(check.state,'CLEARANCE');
     near(check.worst.clearance,(29-width)/2);
   }
 }
});
test('A side exit dips below 0.25″ between two clear leveling samples',()=>{
 const part={...api.readPart(api.sampleText),width:5,t:.12,
   bends:[{id:'B1',leg:5.179,angle:68,r:.16,dir:'Up'}]};
 const flat=api.develop(part,.41),setup=[{punch:'P1',die:'D5',position:'center'}];
 const m=M.analyze(part,flat,setup,{},5).results[0].moves[0];
 const ctx=M.context(part,flat,setup,{},0,0,m.slide);
 assert.ok(m.slide);
 const gap=u=>{
   const g=M.pose(ctx,4,u),wall=g.work.find(a=>a.name==='B1');
   return Math.min(...g.tools.filter(b=>b.type==='ram').map(b=>M.separation(wall,b,Infinity,true)));
 };
 const n=Math.ceil(.75*Math.ceil(ctx.peak/5));
 for(let i=0;i<=n;i++)assert.ok(gap(.38+.12*i/n)>.25);
 const removal=m.checks[4];
 assert.equal(removal.state,'CLEARANCE');
 assert.equal(removal.worst.obstacle,'Clamps');
 assert.ok(gap(removal.worst.at)<.25);
 assert.equal(m.blocked,true);
 assert.ok(!m.constraints.length&&m.checks.slice(0,4).every(check=>!check.blocked));
});
test('All 24 box orders start aligned and preserve all 72 transitions between bends',()=>{
 for(const seq of original.results)for(const [n,m] of seq.moves.entries()){
   const c=M.context(p,f,tools,{},m.index,m.priorMask),prev=seq.moves[n-1];
   compare(ranges(M.transfer(c,m,prev,1)),ranges(M.pose(c,0,0)));
   if(!prev){
     assert.equal(m.clockwise,0);
     assert.equal(m.flip,false);
     for(const u of [0,.5,1]){
       const incoming=M.transfer(c,m,prev,u);
       compare(ranges(incoming,a=>a.name===m.id),ranges(M.pose(c,0,0),a=>a.name===m.id));
     }
     continue;
   }
   const prior=M.context(p,f,tools,{},prev.index,prev.priorMask);
   const incoming=M.transfer(c,m,prev,0),outgoing=M.pose(prior,4,1);
   compare(ranges(incoming),ranges(outgoing));
   compare(ranges(incoming,a=>a.name==='Web'),ranges(outgoing,a=>a.name==='Web'));
   for(const u of [.25,.5,.75]){
     const g=M.transfer(c,m,prev,u);
     assert.ok(ranges(g)[3]<=-m.frontBound-.25);
   }
 }
});
test('Web and flange holes stay on the same panels across either bend order, turn and flip',()=>{
 const part=api.readPart(api.sampleText);
 part.holes=[{x:2,y:.42,r:.1,bendId:'B2'},{x:1,y:.25,r:.15,bendId:'B1'},{x:3,y:1.25,r:.2}];
 const setup=part.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 // Distinct radii identify each hole even if projected depth changes their draw order.
 function marks(c,g,project,press){
   const holes=api.facesFor(c,g,project,press).filter(a=>a.fill==='#ffffff').map(({points})=>{
     const a=points[0],b=points[points.length/2];
     return {r:Math.hypot(...a.map((v,i)=>v-b[i]))/2,center:a.map((v,i)=>(v+b[i])/2)};
   }).sort((a,b)=>a.r-b.r);
   assert.equal(holes.length,3,'no extra marks on the bend segments');
   compare(holes.map(h=>h.r),part.holes.map(h=>h.r));
   return holes.flatMap(h=>h.center);
 }
 for(const dir of ['Up','Down']){
   part.bends[1].dir=dir;
   const flat=api.develop(part,.41);
   for(const {moves:[first,next]} of M.analyze(part,flat,setup,{},4).results){
     const c=M.context(part,flat,setup,{},first.index,first.priorMask);
     const d=M.context(part,flat,setup,{},next.index,next.priorMask);
     // The selected flange starts toward the gauge. The chosen upper face
     // determines whether the hole pattern is mirrored across the feed axis.
     const start=M.transfer(c,first,null,0),[b1,b2]=flat.bends,half=part.web/2;
     const y=first.index===0?1:-1,x=first.materialFace==='A'?y:-y;
     compare(marks(c,start,api.projectAt(0,Math.PI/2),false),[
       2*x,c.park+y*(half+b2.ba+.42),part.t,3*x,c.park-y*(half+b1.ba+.25),part.t,x,c.park-y*(half-1.25),part.t
     ]);
     for(const tilt of [.47,-.47]){
       const project=api.projectAt(.55,tilt);
       const outgoing=marks(c,M.pose(c,4,1),project,true);
       compare(marks(d,M.transfer(d,next,first,0),project,true),outgoing);
       compare(marks(d,M.transfer(d,next,first,1),project,true),marks(d,M.pose(d,0,0),project,false));
     }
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
test('Only the obstructed flanges turn red, and only during overlap, including reverse seeking',()=>{
 get('crs').click();
 const {rows}=api.job,project=api.projectAt(.55,.47);
 for(const [i,r] of rows.entries()){
   for(const [phase,u] of [[-1,.5],[0,0],[0,1],[1,.5],[2,.5],[2,1],[3,1],[4,.5],[2,.5],[0,0]]){
     const g=api.poseFor(r,phase,u);
     const hit=i>=2&&((phase===0&&u===1)||phase===1||phase===2);
     assert.deepEqual([...M.collidingParts(g)].sort(),hit?['B1','B2']:[],[r.id,phase,u].join(' '));
     const faces=api.facesFor(r.ctx,g,project,true);
     assert.equal(faces.some(a=>a.stroke==='#850f1a'),hit);
     assert.ok(faces.some(a=>a.fill==='#f4922d'),'active flange stays orange');
     assert.ok(!api.facesFor(r.ctx,g,project).some(a=>a.stroke==='#850f1a'),'static views keep orientation colors');
   }
 }
});
test('A flange-to-flange overlap colors both sides, tangency and tool-only hits color neither',()=>{
 const box=(name,x,type='part')=>M.rect(name,x,x+1,0,1,0,1,type);
 const g={work:[box('B1',0),box('B2',.8)],tools:[],phase:2,active:'B1'};
 assert.deepEqual([...M.collidingParts(g)],['B1','B2']);
 g.work[1]=box('B2',1);
 assert.equal(M.collidingParts(g).size,0);
 g.tools=[box('Left finger',-.5,'finger'),box('Punch',-1,'punch')];
 assert.equal(M.collidingParts(g).size,0);
 g.tools=[box('Punch',1.8,'punch')];
 assert.deepEqual([...M.collidingParts(g)],['B2']);
});
test('Backgauge supports recede behind the frame while the fingers remain distinct',()=>{
 const move=row.moves[0],ctx=M.context(p,f,tools,{},move.index,move.priorMask);
 const g=M.pose(ctx,0,1);
 const opacity=name=>{
   const solid=g.tools.find(x=>x.name===name);
   return api.facesFor(ctx,{...g,work:[],tools:[solid]},api.projectAt(.55,.47),true)[0].opacity;
 };
 const frame=opacity('Left frame');
 assert.ok(frame>.17&&frame<opacity('Left finger'));
 for(const name of ['Rail','Gauge block','Gauge riser','Gauge beam'])assert.ok(opacity(name)<frame);
});
test('Punch, die and both fingers share a single opaque warm grey finish',()=>{
 const move=row.moves[0],ctx=M.context(p,f,tools,{},move.index,move.priorMask);
 const g=M.pose(ctx,0,1);
 const palette=new Set();
 for(const name of ['Punch','Die','Left finger','Right finger']){
   const geometry={...g,work:[],tools:g.tools.filter(t=>t.name===name)};
   const faces=api.facesFor(ctx,geometry,api.projectAt(.55,.47),true);
   assert.ok(faces.length);
   for(const face of faces){
     assert.equal(face.opacity,1);
     palette.add(face.fill);
   }
 }
 assert.equal(palette.size,1);
 const [r,gc,b]=[...palette][0].slice(1).match(/../g).map(channel=>parseInt(channel,16));
 assert.ok(r>gc&&gc>b&&r-b<30);
});
test('Isolated size comparison uses the original inventory and preserves the source',()=>{
 const result=M.resizeStudy(p,f,tools,{trial:5.5},2,'outsideY',6.5);
 assert.equal(result.orders,24);assert.equal(result.remaining,4);
 assert.equal(result.results.find(r=>r.key==='1234').state,'REVIEW');
 assert.equal(p.outsideY,6);assert.equal(result.release,false);
 assert.equal(M.span('P2',5.42208).total,6);
 assert.throws(()=>M.resizeStudy(p,f,tools,{},2,'outsideX',.4));
});
test('One finger move precedes four continuous five-second bends at display refresh rate',()=>{
 get('crs').click();
 const {rows}=api.job;
 assert.equal(api.bendMs,5000);
 assert.deepEqual(rows.map(r=>r.bendStart),[1000,6000,11000,16000]);
 assert.equal(get('seek').attrs['aria-valuemax'],'21');
 assert.equal(get('time').textContent,'0:00 / 0:21');
 // The idle preview and replay start with the same grey fingers as the
 // end of the approach. Highlight both halves only on moving frames.
 for(const frame of [0,1,59,60]){
   const {index,phase,u}=api.frameAt(frame*1000/60,rows.length,rows);
   const pose=api.poseFor(rows[index],phase,u);
   const fingers=pose.tools.filter(t=>t.type==='finger');
   assert.equal(fingers.length,4);
   for(const finger of fingers)assert.equal(!!finger.moving,frame>0&&frame<60);
 }
 const phases=new Set();
 let last=-1;
 for(let frame=0;frame<=1200;frame++){
   const ms=frame*1000/60;
   const {index,phase,u}=api.frameAt(1000+ms,4,rows);
   assert.equal(index,Math.min(3,Math.floor(ms/5000)));
   assert.ok(u>=0&&u<=1);
   const position=index*6+phase+1+u;
   assert.ok(position>last);last=position;
   phases.add(index+':'+phase);
   const pose=api.poseFor(rows[index],phase,u);
   assert.equal(pose.active,rows[index].id);
   assert.ok(pose.baseCenter.every(Number.isFinite));
 }
 assert.equal(phases.size,24);
 assert.deepEqual(api.frameAt(20000,4),{index:3,phase:4,u:1});
 assert.deepEqual(api.frameAt(21000,4,rows),{index:3,phase:4,u:1});
 for(const [i,r] of rows.entries()){
   const start=api.poseFor(r,-1,0),end=api.poseFor(r,-1,1);
   near(start.tip,i?api.poseFor(rows[i-1],4,1).tip:r.ctx.maxGap);
   near(end.tip,api.poseFor(r,0,0).tip);
   near(start.rotation,0);near(end.rotation,r.move.clockwise);
 }
});

test('Playback follows elapsed time across dropped frames, pause, replay and closing',()=>{
 get('crs').click();
 get('play').click();tick(100);tick(350);
 assert.equal(get('moves').rows[0].attrs['aria-current'],'step');
 tick(6100);
 assert.equal(api.elapsed,6000);
 assert.equal(get('moves').rows[2].attrs['aria-current'],'step');
 get('play').click();assert.equal(pending.size,0);
 get('play').click();tick(9000);tick(9150);
 assert.equal(api.elapsed,6150);
 document.hidden=true;document.visibilitychange();
 assert.equal(pending.size,0);
 document.hidden=false;
 get('play').click();tick(12000);tick(26851);
 assert.equal(api.elapsed,21000);
 assert.equal(get('time').textContent,'0:21 / 0:21');
 assert.match(get('play').textContent,/Replay/);
 assert.equal(pending.size,0);
 get('play').click();assert.equal(api.elapsed,0);
 tick(30000);tick(30200);
 get('restart').click();assert.equal(api.elapsed,0);
 assert.equal(pending.size,1);
 get('closePart').click();assert.equal(pending.size,0);
});

test('Selecting a bend or scrubbing pauses playback and highlights only that row',()=>{
 get('crs').click();get('play').click();
 const moves=get('moves');
 moves.onclick({target:moves.rows[4]});
 assert.equal(pending.size,0);assert.equal(api.elapsed,11000);
 assert.equal(moves.rows[4].attrs['aria-current'],'step');
 assert.match(moves.content,/Widen base A between flanges B and C/);
 assert.doesNotMatch(moves.content,/Punch hits/);
 const seek=key=>get('seek').onkeydown({key,preventDefault(){}});
 seek('ArrowLeft');assert.equal(api.elapsed,10750);
 assert.deepEqual(moves.rows.map(r=>r.attrs['aria-current']),['false','false','false','step','false','false','false','false']);
 seek('End');seek('ArrowRight');assert.equal(api.elapsed,21000);
 assert.equal(moves.rows[7].attrs['aria-current'],'step');
 seek('Home');seek('ArrowLeft');assert.equal(api.elapsed,0);
 get('sample').click();
 assert.equal(get('time').textContent,'0:00 / 0:12');
 assert.equal(get('seek').attrs['aria-valuemax'],'12');
 assert.equal(moves.rows.length,4);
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
   compare(g.contactMargins,[0,1].map(()=>m.index<2?3.21104:2.21104));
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
 near(a[0].powered.r,.395);
 near(scene.tools.find(x=>x.name==='Left finger').z0,.0017);
 near(scene.tools.find(x=>x.name==='Left finger').z1,a[0].powered.r);
});
test('Shared setup, invalid gap and contact, X only and datum changes',()=>{
 assert.deepEqual(M.sharedSetup(p,f,1.5,3.4375,.03),{half:1.5,projection:3.4375});
 const fit=M.sharedSetup(p,f,6.21875,2.125,.03);
 near(fit.half,3.68104);near(fit.projection,2.68612);
 assert.equal(M.sharedSetup(p,{bends:[{engagedLength:4.1,d:1.2}]},1.5,3,.03).half,1.5);
 assert.throws(()=>M.sharedSetup(p,{bends:[{engagedLength:.49,d:1.2}]},1.5,3,.03));
 assert.throws(()=>M.sharedSetup(p,{bends:[{engagedLength:5,d:21}]},1.5,3,.03));
 const bad=M.analyze(p,f,tools,{fingers:{B3:{left:-4},B2:{left:-1,right:1}}},4).results.find(x=>x.key==='1234');
 assert.equal(bad.moves[2].fingers.status,'BLOCKED');assert.equal(bad.moves[1].fingers.status,'BLOCKED');
 assert.equal(bad.moves[3].fingers.manual.verifyAfterInvalid,true);
 assert.equal(bad.moves[2].fingers.manual.action,'HOLD');assert.equal(bad.moves[3].fingers.manual.action,'VERIFY BOTH');
 const ch=api.readPart(api.sampleText),cf=api.develop(ch,.41),set=ch.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 const second=M.analyze(ch,cf,set,{projection:4,dieHeight:2.65},4).results.find(r=>r.key==='12').moves[1];
 assert.equal(second.fingers.powered.action,'CHANGE X');
 assert.equal(second.fingers.manual.relocationRequired,false);
 const change=M.fingerPlan({...row.moves[1],setup:{...row.moves[1].setup,die:'D1C'}},row.moves[0]);
 assert.equal(change.powered.action,'RECHECK ZERO');
 const raised=M.fingerPlan({...row.moves[1],setup:{...row.moves[1].setup,seatHeight:row.moves[0].setup.seatHeight+.25}},row.moves[0]);
 assert.equal(raised.powered.action,'CHANGE R');
 near(raised.powered.deltaR,.25);
 assert.equal(raised.powered.zero,'Recheck die and X/R zero');
});
test('T1 lists the initial tooling, F1 sets the fingers and the first change is T2',()=>{
 get('crs').click();
 assert.equal(get('setupTitle').textContent,'Machine setup');
 assert.equal(get('title').textContent,'BOX-01_CRS120.step');
 assert.match(get('setup').content,/Reference edge stop.*Finger lower edge.*Bends.*>4<.*Estimated K-factor.*0\.430.*Est. peak load/);
 // A separate acute die has no measured opening for this installation.
 for(const {ctx} of api.job.rows)near(ctx.maxGap+ctx.H+ctx.D,7.480315);
 assert.doesNotMatch(get('setup').content,/punch|die|holder|tool/i);
 const pack=plainValues(api.bendRows(api.job,'pack'));
 const [first,...rest]=pack.split('<strong>B');
 assert.match(first,/<b>T1<.*88° standard gooseneck punch · 8\.00″.*25 mm acute die · 8\.00″.*F1.*finger carriers at \(-1\.50″, \+1\.50″\).*projection to 3\.44″/);
 assert.doesNotMatch(first,/gaugeSettings|Position the back-gauge|Jog speed|1\.385″|0\.395″/);
 assert.equal(rest.length,4);
 for(const bend of rest){
   assert.match(bend,/<div class="gaugeSettings"><span>X<b>1\.385″<\/b><\/span><span>R<b>0\.395″<\/b><\/span><span>Jog speed<b>50 IPM<\/b><\/span><\/div>/);
 }
 assert.doesNotMatch(rest.join(''),/KEEP BOTH|3\.44″|Left finger|Right finger/);
 const {rows}=api.job;
 assert.deepEqual(rows.map(r=>r.changes.length),[0,0,3,0]);
 assert.deepEqual(rows.map(r=>r.toolId),['T1',null,'T2',null]);
 assert.deepEqual(rows.map(r=>r.finger?.id),['F1',undefined,undefined,undefined]);
 assert.match(pack,/<strong>B2.*<b>T2<.*88° standard gooseneck punch · 4\.00″ \+ 2\.00″.*25 mm acute die · 4\.00″ \+ 2\.00″.*Recheck datum.*<strong>B3/);
 assert.doesNotMatch(pack,/\b(?:P2|D5)\b/);
 assert.doesNotMatch(pack,/Before B3|<b>T3</);
 assert.doesNotMatch(get('moves').content,/<b>[FT]\d/);
 const next=structuredClone(rows[1].move);
 next.fingers.powered.r=.42;
 assert.equal(api.fingerAdjustment(rows[0].move,next),null);
 next.fingers.powered.r=rows[1].move.fingers.powered.r;
 next.fingers.manual.left=-2;next.fingers.manual.delta.left=-.5;
 assert.deepEqual(api.setupChanges(rows[0].move,next),[]);
 const manual=api.fingerAdjustment(rows[0].move,next);
 assert.deepEqual(manual.from,{left:-1.5,right:1.5,projection:3.4375});
 assert.deepEqual(manual.to,{...manual.from,left:-2});
 next.travel.contactX=1.388;
 Object.assign(next.fingers.powered,{deltaX:.01,deltaR:-.01,x:1.388,r:-.013});
 assert.deepEqual(api.setupChanges(rows[0].move,next),[]);
 const adjustment=api.fingerAdjustment(rows[0].move,next);
 assert.deepEqual(adjustment,manual);
 const program={...rows[1].program,backgauge:{x:1.388,r:-.013,jogSpeed:50}};
 const html=plainValues(api.bendRows({...api.job,rows:[{...rows[1],move:next,program,finger:{id:'F2',...adjustment}}]},'pack'));
 assert.match(html,/Position the finger carriers at \(-2\.00″, \+1\.50″\)\./);
 assert.match(html,/<strong>B2<\/strong>.*<span>X<b>1\.390″<\/b><\/span><span>R<b>-0\.015″<\/b><\/span>/);
 assert.doesNotMatch(html,/Adjust the finger projection|Position the back-gauge/);
});
test('Tooling IDs follow installation order, including returning to an earlier span',t=>{
 // Exercise a valid alternate sequence that switches section lengths at every bend.
 const alternating=original.results.find(r=>r.key==='1324');
 t.mock.method(M,'analyze',()=>({...original,results:[alternating]}));
 const plan=api.planPart(p,api.loadStock(api.crsText),.41);
 assert.deepEqual(plan.rows.map(r=>[r.id,r.toolId]),[['B1','T1'],['B3','T2'],['B2','T3'],['B4','T4']]);
 const html=api.bendRows(plan,'pack');
 assert.deepEqual(Array.from(html.matchAll(/<b>(T\d+)<\/b>/g),m=>m[1]),['T1','T2','T3','T4']);
 assert.match(html,/<b>T1<.*<b>F1<.*<strong>B1.*<b>T2<.*<strong>B3.*<b>T3<.*<strong>B2.*<b>T4<.*<strong>B4/);
 assert.doesNotMatch(api.bendRows(plan,'sheet'),/Change tooling|<b>T\d/);
 assert.doesNotMatch(api.bendRows(plan,'analysis'),/Change tooling|<b>T\d/);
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
 assert.deepEqual(api.setupChanges(a,b),[]);
 const finger={...api.fingerAdjustment(a,b),id:'F2'};
 const program={angle:cf.bends[1].angle,compensation:0,start:rep.params.start,extra:b.tipOpen-b.tipStart,
   thickness:ch.t,width:ch.width,backgauge:{x:b.travel.contactX,r:b.fingers.powered.r,jogSpeed:50}};
 const html=plainValues(api.bendRows({rows:[{id:b.id,b:cf.bends[1],move:b,finger,program}],part:ch},'pack'));
 const [manual,bend]=html.split('<strong>B2</strong>');
 assert.match(manual,/F2.*Adjust the finger projection to /);
 assert.doesNotMatch(manual,/Recheck|Position the finger carriers|gaugeSettings|Jog speed/);
 assert.match(bend,/gaugeSettings.*Jog speed.*Recheck X zero/);
 assert.doesNotMatch(html,/Position the back-gauge/);
 assert.doesNotMatch(html,/Change tooling|<b>T\d/);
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
 const bad=M.analyze(p,f,tools,{half:6,fingers:{B3:{right:4}}},4);
 assert.throws(()=>M.optimizeFingers(p,f,tools,bad,'1234'),/B3.*Fixed right/);
 const ok=M.optimizeFingers(p,f,tools,bad,'1234',{allowEdits:true});
 assert.equal(ok.summary.before,null);assert.equal(ok.summary.relocations,0);
 near(ok.report.params.half,3.68104);
 assert.equal(ok.chosen.blocked,row.blocked);
 for(const m of ok.chosen.moves)assert.ok(m.travel.fingerEdgeMargin>=.03-1e-7);
 const narrow={...api.readPart(api.sampleText),width:1};
 const flat=api.develop(narrow,.41),pair=narrow.bends.map(()=>({punch:'P2',die:'D1A',position:'center'}));
 const small=M.analyze(narrow,flat,pair,{buffer:.6},4);
 assert.throws(()=>M.optimizeFingers(narrow,flat,pair,small,'12'),/Edge too short/);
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
test('Top views and fit actions stay in the chosen order, with a removal after each bend',()=>{
 get('crs').click();
 const html=get('moves').content;
 const {rows}=api.job;
 assert.deepEqual(rows.map(r=>r.id),['B1','B2','B3','B4']);
 assert.deepEqual(rows.map(r=>r.why),['','','Punch hits B1 and B2.','Punch hits B1 and B2.']);
 assert.equal(html.match(/✓ PASS/g).length,6);assert.equal(html.match(/✕ FAIL/g).length,2);
 assert.doesNotMatch(html,/undefined|NaN|Infinity/);
 const entries=html.split('data-move="').slice(1).map(s=>s.split('</button>')[0]);
 assert.doesNotMatch(html,/fingerSketch|<b>[FT]\d/);
 assert.equal(entries.length,8);
 for(const [i,row] of rows.entries()){
   const entry=entries[2*i],removal=entries[2*i+1];
   assert.ok(removal.includes('<strong>R'+row.id.slice(1)+'</strong>'));
   assert.match(removal,/✓ PASS/);
   assert.doesNotMatch(removal,/<svg|tons|Flange touches stops/);
   const side='Side '+(row.move.materialFace==='A'?1:2)+' up';
   if(i===0){
     assert.ok(entry.includes('<b>'+side+'</b>'));
     assert.doesNotMatch(entry,/° CW|Straight ·|Flip ·|<path /);
   }else assert.ok(entry.includes(row.move.clockwise+'° CW · '+side));
   for(const when of ['before','after'])assert.ok(entry.includes(row.id+' '+when+' bending'));
   assert.equal(entry.match(/<svg/g).length,3);
 }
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
