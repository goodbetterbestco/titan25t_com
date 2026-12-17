const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {api, get} = require('./bend-sheet.cjs');

const filename = 'enclosure_bracket_r2.step';
const bracket = fs.readFileSync(path.join(__dirname, 'fixtures', filename), 'utf8');
const close = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-8, actual+' != '+expected);

test('Fusion R2 joins five faces per end into a uniform channel with unequal flanges',()=>{
  const part=api.readPart(bracket);
  assert.equal(part.sourceUnit,'in');
  close(part.t,.25);
  close(part.width,5);
  close(part.web,3.5);
  assert.deepEqual(part.holes,[]);
  assert.equal(part.bends.length,2);
  for(const [i,b] of part.bends.entries()){
    close(b.angle,90);
    close(b.r,.5);
    close(b.leg,[3.5,4.25][i]);
    assert.equal(b.dir,'Up');
  }
  // The order of faces in CLOSED_SHELL has no geometric significance.
  const reversed=bracket.replace(/CLOSED_SHELL\('',\(([^)]+)\)/,
    (_,faces)=>"CLOSED_SHELL('',("+faces.split(',').reverse().join(',')+")");
  assert.notEqual(reversed,bracket);
  assert.deepEqual(api.readPart(reversed),part);
});

test('Split profiles require shared edges, coplanar faces and matching ends',()=>{
  const broken=[
    // A geometrically coincident duplicate edge does not connect the two faces.
    [bracket.replace("#229=ORIENTED_EDGE('',*,*,#185", "#900=EDGE_CURVE('',#158,#161,#87,.T.);\n#229=ORIENTED_EDGE('',*,*,#900"),/split end faces/i],
    // An unrelated seam of the right length would leave an open tile.
    [bracket.replace("#185=EDGE_CURVE('',#158,#161", "#185=EDGE_CURVE('',#167,#160"),/split end faces/i],
    [bracket.replace('#491,#393,#394','#491,#399,#394'),/split end faces/i],
    [bracket.replace('#318,',''),/split end faces/i],
    [bracket.replace(/(#(?:494|496)=CARTESIAN_POINT[^;]*),-4\./g,'$1,-4.25'),/constant sheet profile/i]
  ];
  for(const [raw,message] of broken){
    assert.notEqual(raw,bracket);
    assert.throws(()=>api.readPart(raw),message);
  }
});

test('R2 uploads without mistaking the steel finish for stock, and a 1018 export gets its own load',async()=>{
  const steel='Steel, AISI 1018, Cold Drawn';
  // Preserve the supplied file. Only this in-memory variant has steel metadata.
  const updated=bracket.replaceAll('Plastic, Opaque White',steel)
    .replace('POSITIVE_RATIO_MEASURE(952.)','POSITIVE_RATIO_MEASURE(7870.)');
  for(const raw of [bracket,updated]){
    api.showSheet('upload');
    await api.openFile({name:filename,size:raw.length,text:async()=>raw});
    assert.equal(get('errors').hidden,true,get('errors').textContent);
    assert.equal(get('mNext').disabled,false);
    assert.equal(api.job,null);
    assert.equal(api.prepareAnalysis(),true);
    api.showSheet('analysis');
    const {stock,rows,loads}=api.job;
    assert.equal(rows.length,2);
    assert.equal(stock.assumed,undefined);
    if(raw===bracket){
      assert.equal(stock.grade,'Plastic, Opaque White');
      assert.ok(loads.results.every(r=>r.setup.tons===null));
      assert.match(get('moves').content,/Unavailable/);
      assert.match(get('mDirection').textContent,/Plastic, Opaque White.*Physical Material.*top of the Browser.*body/);
      assert.ok(rows.every(row=>row.why==='No load estimate for this material.'));
    }else{
      assert.equal(stock.grade,steel);
      assert.equal(stock.family,'mild');
      assert.match(get('moves').content,/8\.08 tons/);
      assert.doesNotMatch(get('mDirection').textContent,/Plastic/);
      assert.ok(loads.results.every(r=>r.setup.die==='D1D'&&r.effectiveV===1.97&&!r.failures.length));
      assert.equal(loads.status,'HOLD');
      assert.deepEqual(rows.map(r=>r.id),['B1','B2']);
      assert.equal(rows[0].why,'');
      assert.match(rows[1].why,/B1 flange hits the ram during bending and the clamps during retraction/);
      assert.doesNotMatch(rows[1].why,/finger|Punch/);
      assert.match(get('moves').content,/Side removal · right/);
      assert.equal(get('mOutcome').textContent,'B2 failed the modeled fit check.');
      api.showFrame(4250);
      assert.equal(get('phase').textContent,'B1 · Remove · Right side');
    }
    assert.equal(get('mNext').hidden,true);
  }
});

test('Bracket slides clear of the punch before leveling, then recenters outside for the next bend',()=>{
  const stock=api.loadStock(bracket.replaceAll('Plastic, Opaque White','Steel, AISI 1018, Cold Drawn'));
  const part=api.readPart(bracket),{rows}=api.planPart(part,stock,.41),M=api.Motion;
  for(const [index,row] of rows.entries()){
    const {ctx,move}=row;
    assert.ok(move.slide>(part.width+ctx.punch.total)/2);
    assert.equal(move.slide,ctx.slide);
    assert.ok(!move.checks[4].events.some(e=>e.obstacle==='Punch'));
    const solid=g=>g.work.find(w=>w.name==='Web');
    const before=api.poseFor(row,4,.16),after=api.poseFor(row,4,.38);
    assert.deepEqual(solid(before).v,solid(after).v);
    close(solid(after).l-solid(before).l,move.slide);
    assert.ok(solid(after).l>ctx.punch.total/2);
    assert.equal(api.poseFor(row,4,.5).dy,0);
    const end=api.poseFor(row,4,1);
    close(end.dx,0);close(end.baseCenter[0],-ctx.park);
    // The discarded straight pull really would have hit the punch.
    assert.ok(M.collidingParts(M.pose({...ctx,slide:0},4,.5)).has(row.id));
    for(let n=0;n<=180;n++){
      const {phase,u}=api.frameAt(index*5000+3950+n*1049/180,2,rows);
      assert.equal(phase,4);
      const g=api.poseFor(row,phase,u),hits=M.collidingParts(g);
      assert.equal(hits.has(row.id),false);
      if(!index||u>=.1)assert.equal(hits.size,0);
    }
  }
  const second=rows[1];
  assert.ok(M.collidingParts(api.poseFor(second,2,1)).has('B1'));
  assert.ok(M.collidingParts(api.poseFor(second,3,1)).has('B1'));
  assert.equal(second.move.checks[2].state,'HIT');
  assert.equal(second.move.checks[3].state,'HIT');
  assert.equal(second.move.blocked,true);
  // A wide part cannot use the same exit between the frame uprights.
  const wide=api.planPart({...part,width:10,bends:part.bends.slice(0,1)},stock,.41).rows[0];
  assert.equal(wide.move.slide,0);
  assert.match(wide.why,/Punch hits B1 during removal/);
  assert.ok(M.collidingParts(api.poseFor(wide,4,.5)).has('B1'));
});
