const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {api} = require('./bend-sheet.cjs');
const M = api.Motion;
const plate = api.readPart(fs.readFileSync(path.join(__dirname, 'fixtures', 'plate_100mm.step'), 'utf8'));
const tools = [{punch:'P1', die:'D2', position:'center'}];
const analyze = (part,extra='auto') => {
  const flat=api.develop(part,.43), params={start:.08, spring:3, extra};
  const move=M.analyze(part,flat,tools,params,2).results[0].moves[0];
  const ctx=M.context(part,flat,tools,{...params,extra:move.tipOpen-move.tipStart},0,0,move.slide);
  ctx.lowExit=move.lowExit;
  return {move,ctx};
};

test('The 100 mm plate slides upright past the tooling, lowers, and tips rear down before withdrawal',()=>{
  const {move,ctx}=analyze(plate);
  assert.equal(move.checks[4].blocked,false);
  assert.ok(move.lowExit.tilt>0);
  const frames=M.exitPath(ctx).map(([u])=>M.pose(ctx,4,u));
  const [start,lift,slide,lower,tilt,pull,end]=frames;
  const leg=g=>g.work.find(a=>a.name==='B1');
  const vertices=g=>g.work.flatMap(a=>[a.l,a.r,...a.v.flat()]).map(v=>v.toFixed(8));
  assert.deepEqual(vertices(start),vertices(M.pose(ctx,3,1)));
  assert.ok(leg(lift).z0>leg(start).z0);
  assert.deepEqual(leg(slide).v,leg(lift).v);
  assert.ok(leg(slide).l>Math.max(ctx.punch.total,ctx.die.total)/2);
  assert.ok(leg(slide).r<=14.5-M.machineClearance);
  assert.ok(leg(lower).z0<leg(slide).z0);
  assert.ok(leg(tilt).z1<leg(lower).z1);
  assert.equal(tilt.dx,slide.dx);
  assert.ok(pull.work.every(s=>s.y1<-ctx.front));
  assert.equal(end.dx,0);
  assert.ok(Math.abs(end.baseCenter[0]+ctx.park)<1e-7);
  for(let n=0;n<=200;n++){
    const g=M.pose(ctx,4,n/200),short=new Set();
    assert.equal(M.collidingParts(g,short).size,0);
    assert.equal(short.size,0);
  }
});

test('Low side removal still respects required retraction, table and ram clearance',()=>{
  const symmetric=leg=>({...plate,web:leg,bends:[{...plate.bends[0],leg}]});
  assert.equal(analyze(symmetric(7)).move.lowExit.tilt,0);
  const tight=symmetric(8.3),{move}=analyze(tight);
  assert.equal(move.checks[4].blocked,false);
  const extra=move.tipOpen-move.tipStart;
  assert.ok(extra>.001);
  assert.equal(analyze(tight,extra-.001).move.checks[4].blocked,true);
  const tall=analyze(symmetric(9)).move;
  assert.equal(tall.checks[4].blocked,true);
  assert.equal(tall.lowExit,undefined);
});
