const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {api,get,plainValues}=require('./bend-sheet.cjs');
const M=api.Motion, file='plate_100mm.step';
const raw=fs.readFileSync(path.join(__dirname,'fixtures',file),'utf8');
const plate=api.readPart(raw),stock=api.loadStock(raw);
const tools=[{punch:'P1',die:'D2',position:'center'}];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('100 mm STEP uses the available full length acute tools, calibrated upper stop and side exit',()=>{
  api.showSheet('upload');
  api.loadPart(raw,file);
  assert.ok(api.prepareAnalysis());
  api.showSheet('analysis');
  const p=api.job,[row]=p.rows,{move,ctx}=row,t=move.travel;
  near(p.flat.width*25.4,100);
  near(p.flat.depth*25.4,420);
  near(p.flat.bends[0].d*25.4,210);
  near(p.k,.43);
  assert.deepEqual(p.steps.map(s=>s.failed),[false,false]);
  assert.equal(api.hasPassingPart(),true);
  assert.equal(p.loads.status,'HOLD'); // No invented BendControl tonnage or certified ratings.
  assert.equal(p.loads.results[0].radius.status,'MATCH');
  assert.deepEqual([move.setup.punch,move.setup.die],['P1','D2']);
  assert.deepEqual([move.setup.punchSections,move.setup.dieSections],[[4],[4]]);
  assert.equal(t.edge,'upper');
  near(t.lowerR[1],.246);
  near(t.contactR,0);
  near(t.contactX*25.4,210);
  near(t.xRange[0]-t.lowerX[0],1);
  near(t.xRange[1]-t.lowerX[1],1);
  near(t.fingerEdgeMargin*25.4,37.3);
  assert.deepEqual(t.fingers.issues,[]);
  const pose=M.pose(ctx,0,1);
  for(const name of ['Left finger','Right finger']){
    const [shelf,wall]=pose.tools.filter(o=>o.name===name);
    near(shelf.y0,t.contactX-1);
    near(shelf.z1,0);
    near(wall.y0,t.contactX);
    near(wall.z0,0);
    assert.ok(wall.l < -plate.width/2 || wall.r > plate.width/2);
    near(Math.min(wall.r,plate.width/2)-Math.max(wall.l,-plate.width/2),t.fingerEdgeMargin);
  }
  const block=pose.tools.find(o=>o.name==='Gauge block');
  near(block.y0,t.contactX-1+t.fingers.projection);
  assert.ok(move.lowExit&&ctx.lowExit===move.lowExit);
  assert.ok(move.checks.every(check=>!check.blocked));
  assert.equal(move.fingers.status,'REVIEW');
  const [program]=api.titanProgram(p,file).bends;
  assert.deepEqual([program.stop,program.angle,program.x,program.r,program.speed],
    ['BACKGAUGE FINGER UPPER EDGE','60.0°','8.270″','0.000″','50 IPM']);
  assert.equal(program.start,'0.080″');
  assert.equal(program.compensation,'3.0°');
  assert.match(get('moves').content,/B1.*PASS.*R1.*Slide right.*PASS/);
  api.showSheet('pack');
  assert.match(get('setup').content,/Finger upper edge/);
  assert.match(plainValues(get('moves').content),/Slide right 5.00″.*Tilt rear down 8°/);
});

test('Lower tips can contact a narrow sheet with both bodies overhanging, but never miss the edge',()=>{
  const part={...plate,width:100/25.4,bends:[{...plate.bends[0],angle:90,r:.328}]};
  const flat=api.develop(part,.43),set=[{punch:'P2',die:'D1D',position:'center'}];
  const fit=half=>M.context(part,flat,set,{half,dieHeight:2.612},0,0);
  const c=fit(2.5);
  assert.equal(c.travel.edge,'lower');
  near(c.travel.contactR,.500);
  near(c.travel.fingerEdgeMargin,part.width/2-1.5);
  assert.deepEqual(c.travel.fingers.issues,[]);
  assert.match(fit(part.width/2+1).constraints.join(),/contact points/);
  assert.match(fit(3).constraints.join(),/contact points/);
  assert.match(fit(1.2).constraints.join(),/spacing/);
  assert.match(fit(14).constraints.join(),/frame/);
});

test('Upper reference is bounded by actual shelf clearance, positive face overlap and stop travel',()=>{
  const flat=api.develop(plate,.43);
  const fit=(x,half=1.5)=>M.context(plate,{...flat,bends:[{...flat.bends[0],d:x}]},tools,{half},0,0);
  assert.equal(fit(2.49).travel.edge,'lower');
  assert.match(fit(2.49).constraints.join(),/travel/);
  assert.equal(fit(2.51).travel.edge,'upper');
  assert.match(fit(8,1+plate.width/2).constraints.join(),/contact points/);
  assert.match(fit(8,1.2).constraints.join(),/spacing/);
  const far=fit(17);
  assert.ok(17>far.travel.lowerX[1]&&17<far.travel.xRange[1]);
  assert.deepEqual(far.travel.fingers.issues,[]);
  assert.match(fit(19).constraints.join(),/travel/);
  const explicit=M.context(plate,flat,tools,{start:.25},0,0);
  assert.match(explicit.constraints.join(),/opening/);
  const wide=api.planPart({...plate,width:125/25.4},stock);
  assert.match(api.bendRows(wide,'analysis'),/FAIL.*No compatible acute die/);
  assert.equal(wide.rows[0].move,undefined);
});

test('Switching calibrated stops keeps the physical tips continuous and calls out the reference change',()=>{
  const part={...plate,web:8,bends:[
    {...plate.bends[0],leg:3,angle:90,r:.328},
    {...plate.bends[0],id:'B2',dir:'Down',leg:3}
  ]};
  const p=api.planPart(part,stock),[a,b]=p.rows;
  assert.deepEqual(p.rows.map(r=>r.move.travel.edge),['lower','upper']);
  assert.equal(b.finger,null);
  assert.match(b.move.fingers.powered.zero,/reference edge/);
  const finger=g=>g.tools.find(t=>t.name==='Left finger');
  const before=finger(api.poseFor(a,4,1)),after=finger(api.poseFor(b,-2,0));
  near(before.y0,after.y0);
  near(before.z1+a.ctx.D,after.z1+b.ctx.D);
  near(b.move.fingers.powered.deltaX,b.b.d-1-a.b.d);
  assert.match(api.bendRows(p,'pack'),/Finger lower edge.*Finger upper edge.*Recheck X\/R zero/);
});
