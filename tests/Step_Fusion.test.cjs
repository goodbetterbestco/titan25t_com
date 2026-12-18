const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {api, get, window} = require('./bend-sheet.cjs');

const filename = 'enclosure_bracket_r2.step';
const bracket = fs.readFileSync(path.join(__dirname, 'fixtures', filename), 'utf8');
const drilledName = 'enclosure_bracket_5.step';
const drilled = fs.readFileSync(path.join(__dirname, 'fixtures', drilledName), 'utf8');
const steel='Steel, AISI 1018, Cold Drawn';
// Preserve the supplied file. Only this in-memory variant has steel metadata.
const steelBracket=bracket.replaceAll('Plastic, Opaque White',steel)
  .replace('POSITIVE_RATIO_MEASURE(952.)','POSITIVE_RATIO_MEASURE(7870.)');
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

test('Fusion preserves both four-hole flange patterns and unfolds each from its own tangent',()=>{
  const part=api.readPart(drilled);
  close(part.t,.25);close(part.width,5);close(part.web,3.5);
  assert.equal(part.holes.length,8);
  const expected=[
    ['B1',[.75,4.25],[.3313899464,1.9061930960063],8.4/25.4],
    ['B2',[1,4],[.5,3.5],.5]
  ];
  for(const [id,xs,ys,diameter] of expected){
    const holes=part.holes.filter(h=>h.bendId===id);
    assert.equal(holes.length,4);
    for(const x of xs)for(const y of ys){
      const hole=holes.find(h=>Math.abs(h.x-x)<1e-8&&Math.abs(h.y-y)<1e-8);
      assert.ok(hole,id+' hole at '+x+', '+y);
      close(hole.r*2,diameter);
    }
  }
  for(const k of [.35,.41]){
    const flat=api.develop(part,k);
    for(const [i,h] of flat.holes.entries()){
      const folded=part.holes[i];
      close(h.x,folded.x);
      close(h.y,h.bendId==='B1'?2.64-folded.y:flat.depth-4+folded.y);
    }
  }
  const reversed=drilled.replace(/CLOSED_SHELL\('',\(([^)]+)\)/,
    (_,faces)=>"CLOSED_SHELL('',("+faces.split(',').reverse().join(',')+")");
  assert.notEqual(reversed,drilled);
  const flipped=api.readPart(reversed);
  assert.equal(flipped.holes.length,part.holes.length);
  for(const [i,h] of flipped.holes.entries()){
    assert.equal(h.bendId,part.holes[i].bendId);
    close(h.x,part.holes[i].x);close(h.y,part.holes[i].y);
  }
});

test('A dropped Fusion channel with flange holes reaches analysis and keeps its holes in the shop pack',async()=>{
  api.showSheet('upload');
  await get('drop').ondrop({preventDefault(){},dataTransfer:{files:[
    {name:drilledName,size:drilled.length,text:async()=>drilled}
  ]}});
  assert.equal(get('errors').hidden,true,get('errors').textContent);
  assert.equal(get('mNext').disabled,false);
  assert.equal(api.job,null);
  assert.equal(api.prepareAnalysis(),true);
  api.showSheet('analysis');
  assert.equal(api.job.stock.grade,steel);
  assert.equal(get('info').textContent,'Steel, AISI 1018, Cold Drawn, 0.25″');
  assert.deepEqual(api.job.steps.map(s=>s.withdrawal||s.row.id),['B1','R1','B2','R2']);
  assert.deepEqual(get('moves').rows.map(r=>r.dataset.move),['0','1','2','3']);
  assert.doesNotMatch(get('moves').content,/fingerStep|fingerSketch|class="change"|<b>[FT]\d/);
  assert.equal(api.hasPassingPart(),true);
  const drawing=get('drawing').content;
  const bands=Array.from(drawing.matchAll(/<rect [^>]*y="([^"]+)" height="([^"]+)" fill="#f9d7b3"/g),
    ([,y,h])=>[+y,+y + +h]);
  const labels=Array.from(drawing.matchAll(/<text [^>]*y="([^"]+)" [^>]*>H(\d)<\/text>/g));
  assert.equal(labels.length,8);
  const [,top,height]=drawing.match(/<rect [^>]*y="([^"]+)" [^>]*height="([^"]+)" fill="#e2edf2"/);
  for(const [,baseline,id] of labels){
    const [lo,hi]=+id<=4?[bands[0][1],+top + +height]:[+top,bands[1][0]];
    assert.ok(+baseline-10>lo&&+baseline+2<hi,'H'+id+' fits on the straight flange');
  }
  api.showSheet('pack');
  assert.equal(get('drawing').content,drawing);
  assert.equal(get('info').textContent,'Steel, AISI 1018, Cold Drawn, 0.25″');
  assert.deepEqual(Array.from(get('setup').content.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g),m=>m.slice(1)),[
    ['Fingers L / R','-1.50″ / +1.50″'],['Projection E','3.44″'],
    ['Gauge X / R','3.115″ / 0.000″'],['Est. peak load','8.08 tons'],
    ['Bends','2'],['K-factor','0.410']
  ]);
  const pack=get('moves').content;
  assert.match(pack,/fill="#ffffff" stroke="#254e64"/);
  assert.deepEqual(Array.from(pack.matchAll(/<(?:b|strong)>([TFBR]\d)/g),m=>m[1]),['T1','F1','B1','F2','B2']);
  const [first,second]=pack.split('<b>F2</b>');
  assert.match(first,/Position the fingers at \(-1\.50″, \+1\.50″\)\..*Adjust the finger projection to 3\.44″\..*Position the back-gauge to \(X 3\.115″, R 0\.000″\)\..*<svg class="fingerSketch"/);
  assert.match(second,/Position the back-gauge to \(X 4\.475″, R 0\.000″\)\..*<svg class="fingerSketch"/);
  assert.match(second,/1\.360″ rearward/);
  assert.doesNotMatch(second,/Position the fingers|Adjust the finger projection|R 1\.360″/);
});

test('Hole distortion warnings identify only the affected bends and leave the shop pack available',t=>{
  api.showSheet('upload');
  api.loadPart(drilled,drilledName);
  assert.equal(api.prepareAnalysis(),true);
  for(const mode of ['sheet','analysis']){
    api.showSheet(mode);
    const rows=get('moves').content.split('</button>').filter(Boolean).map(s=>s.replace(/<[^>]*>/g,' '));
    assert.equal(rows.length,4);
    const [b1,r1,b2,r2]=rows;
    for(const row of [b1,r1,b2,r2])assert.match(row,/✓ PASS/);
    assert.match(b1,/B1.*✓ WARNING.*Move H1 and H3 at least 1\.32″ farther from B1\./);
    assert.match(b2,/B2.*✓ WARNING.*Move H5 and H7 at least 1\.23″ farther from B2\./);
    assert.doesNotMatch(get('moves').content,/fingerStep|fingerSketch|class="change"|<b>[FT]\d/);
    assert.doesNotMatch(r1+r2,/WARNING|Hole distortion risk/);
    const highlights=get('drawing').content.match(/<circle [^>]*class="atRisk"[^>]*>/g)||[];
    assert.deepEqual(highlights.map(tag=>tag.match(/data-hole="(H\d+)"/)[1]),['H1','H3','H5','H7']);
  }
  assert.equal(api.hasPassingPart(),true);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,false);
  api.showSheet('pack');
  assert.doesNotMatch(get('moves').content,/WARNING|Hole distortion risk/);
  assert.equal(get('print').hidden,false);
  const print=t.mock.method(window,'print');
  get('print').click();
  assert.equal(print.mock.callCount(),1);
});

test('A missing rim, wrong wall, tilted bore or a hole crossing a flange boundary is rejected',()=>{
  for(const invalid of [
    drilled.replace('#59,#15,#16','#59,#16'),
    drilled.replace("#481=CYLINDRICAL_SURFACE('',#537,0.25)","#481=CYLINDRICAL_SURFACE('',#537,0.2)"),
    drilled.replace("#595=DIRECTION('center_axis',(-1.,0.,-6.12323399573677E-17))","#595=DIRECTION('center_axis',(-1.,0.,.2))"),
    drilled.replaceAll(',-0.8313899464)',',-0.6)'),
    drilled.replaceAll(',-4.)',',-4.4)')
  ]){
    assert.notEqual(invalid,drilled);
    assert.throws(()=>api.readPart(invalid),/through-holes|reaches a bend/);
  }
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
  for(const raw of [bracket,steelBracket]){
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
      assert.match(get('info').textContent,/Plastic, Opaque White/);
      assert.ok(rows.every(row=>row.why==='No load estimate for this material.'));
      assert.match(get('moves').content,/Assign a supported physical material in Fusion/);
      assert.doesNotMatch(get('moves').content,/No load estimate|<strong>R\d/);
    }else{
      assert.equal(stock.grade,steel);
      assert.equal(stock.family,'mild');
      assert.match(get('moves').content,/8\.08 tons/);
      assert.doesNotMatch(get('info').textContent,/Plastic/);
      assert.ok(loads.results.every(r=>r.setup.die==='D1D'&&r.effectiveV===1.97&&!r.failures.length));
      assert.equal(loads.status,'HOLD');
      assert.deepEqual(rows.map(r=>r.id),['B1','B2']);
      assert.equal(rows[0].why,'');
      assert.match(rows[1].why,/B1 flange hits the ram during bending and the clamps during retraction/);
      assert.match(rows[1].why,/B2.*clearance.*removal/);
      assert.doesNotMatch(rows[1].why,/B2 flange hits/);
      assert.doesNotMatch(rows[1].why,/finger|Punch/);
      const results=get('moves').content.split('</button>').filter(Boolean);
      assert.equal(results.length,4);
      const [b1,r1,b2,r2]=results;
      assert.doesNotMatch(get('moves').content,/fingerStep|fingerSketch|class="change"|<b>[FT]\d/);
      assert.match(b1,/<strong>B1<.*PASS/);
      assert.match(r1,/<strong>R1<.*Side removal · right.*PASS/);
      assert.match(b2,/<strong>B2<.*FAIL.*Shorten flange B by at least 0\.69″\./);
      assert.match(r2,/<strong>R2<.*Side removal · right.*FAIL.*Shorten flange C by at least 0\.19″\./);
      assert.doesNotMatch(b1+b2,/Side removal/);
      assert.doesNotMatch(r1+r2,/tons|Shorten flange B/);
      assert.doesNotMatch(get('moves').content,/hits|clearance|during removal/);
      // The recommendation must not modify the working part or award a pass.
      close(rows[0].b.leg,3.5);close(rows[1].b.leg,4.25);
      assert.equal(api.hasPassingPart(),false);
      const moves=get('moves');
      for(const [index,start] of [4950,10950].entries()){
        const removal=index*2+1;
        moves.onclick({target:moves.rows[removal-1]});
        assert.equal(api.elapsed,rows[index].bendStart);
        assert.equal(moves.rows[removal-1].attrs['aria-current'],'step');
        moves.onclick({target:moves.rows[removal]});
        assert.equal(api.elapsed,start);
        assert.deepEqual(api.frameAt(api.elapsed,2,rows),{index,phase:4,u:0});
        assert.equal(moves.rows[removal].attrs['aria-current'],'step');
        api.showFrame(start-1);
        assert.equal(moves.rows[removal-1].attrs['aria-current'],'step');
        assert.equal(moves.rows[removal].attrs['aria-current'],'false');
      }
      // Back-gauge movement leads into its bend without an extra result.
      for(const [ms,current] of [[0,0],[999,0],[1000,0],[5999,1],[6000,2],[6999,2],[7000,2]]){
        api.showFrame(ms);
        assert.deepEqual(moves.rows.map(r=>r.attrs['aria-current']),
          moves.rows.map((_,i)=>i===current?'step':'false'));
      }
    }
    assert.equal(get('mDecision').hidden,false);
    assert.equal(get('mNext').hidden,false);
    assert.equal(get('mNext').disabled,true);
  }
});

test('Bracket slides clear of the punch before leveling, then recenters outside for the next bend',()=>{
  const stock=api.loadStock(steelBracket);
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
      const {phase,u}=api.frameAt(row.bendStart+3950+n*1049/180,2,rows);
      assert.equal(phase,4);
      const g=api.poseFor(row,phase,u),hits=M.collidingParts(g);
      assert.equal(hits.has(row.id),false);
      if(!index||u>=.1)assert.equal(hits.size,0);
    }
  }
  const second=rows[1];
  assert.ok(M.collidingParts(api.poseFor(second,2,1)).has('B1'));
  assert.ok(M.collidingParts(api.poseFor(second,3,1)).has('B1'));
  assert.match(second.why,/B2 has 0\.07″ clearance to the ram and clamps during removal/);
  const faces=(phase,u)=>api.facesFor(second.ctx,api.poseFor(second,phase,u),api.projectAt(.55,.47),true);
  // Red takes priority while B1 overlaps the ram but is also close to the clamp.
  assert.ok(faces(2,1).some(a=>a.fill==='#f23439'));
  assert.ok(!faces(2,1).some(a=>a.fill==='#ffda35'));
  assert.ok(faces(4,.5).some(a=>a.fill==='#ffda35'));
  assert.ok(!faces(4,1).some(a=>a.fill==='#ffda35'));
  assert.equal(second.move.checks[2].state,'HIT');
  assert.equal(second.move.checks[3].state,'HIT');
  assert.equal(second.move.blocked,true);
  // A wide part cannot use the same exit between the frame uprights.
  const wide=api.planPart({...part,width:10,bends:part.bends.slice(0,1)},stock,.41).rows[0];
  assert.equal(wide.move.slide,0);
  assert.match(wide.why,/Punch hits B1 during removal/);
  assert.ok(M.collidingParts(api.poseFor(wide,4,.5)).has('B1'));
});

test('At full bend the punch hides the far flange but the nearer return hides the punch',()=>{
  const {rows}=api.planPart(api.readPart(steelBracket),api.loadStock(steelBracket),.41);
  const project=api.projectAt(.55,.47);
  const image={width:101,height:101,data:new Uint8ClampedArray(101*101*4)};
  const depth=new Float64Array(image.width*image.height);
  // Both samples are covered by the punch and the part in both views.
  // The return passes in front of only the first sample on B2.
  const sample=faces=>{
    api.rasterize(faces,{x:0,y:0},16,image,depth);
    return [[0,-2.5],[1.5,-1.5]].map(([x,y])=>{
      const pixel=(50+y*16)*image.width+50+x*16;
      return {z:depth[pixel],color:image.data.slice(pixel*4,pixel*4+4)};
    });
  };
  for(const row of rows){
    const g=api.poseFor(row,2,1);
    const faces=api.facesFor(row.ctx,g,project,true);
    const punch=sample(api.facesFor(row.ctx,{...g,work:[],tools:g.tools.filter(t=>t.type==='punch')},project,true));
    const part=sample(api.facesFor(row.ctx,{...g,tools:[]},project,true));
    const actual=sample(faces);
    assert.deepEqual(sample(faces.reverse()),actual,'visibility must not depend on drawing order');
    for(const i of [0,1]){
      assert.ok(Number.isFinite(punch[i].z)&&Number.isFinite(part[i].z));
      if(row.id==='B2'&&i===0){
        assert.ok(part[i].z>punch[i].z);
        close(actual[i].z,part[i].z);
        assert.ok(actual[i].color[0]>2*actual[i].color[1],'visible collision remains red');
      }else{
        assert.ok(punch[i].z>part[i].z);
        assert.deepEqual(actual[i],punch[i]);
      }
    }
  }
});

// Move the free edges on the steel variant of R2.
// The straight legs start at Z = −0.5″, where the bends end.
function analyzeBracket(shortLeg,longLeg){
  const raw=steelBracket
    .replaceAll(',-4.));',','+(-.5-shortLeg)+'));')
    .replaceAll(',-4.75));',','+(-.5-longLeg)+'));');
  api.showSheet('upload');
  api.loadPart(raw,filename);
  assert.ok(api.prepareAnalysis(),get('errors').textContent);
  api.showSheet('analysis');
  const [first,second]=api.job.rows;
  assert.equal(first.why,'');
  assert.equal(second.id,'B2');
  close(first.b.leg,shortLeg);
  close(second.b.leg,longLeg);
  assert.ok(second.move.slide);
  return second;
}

test('The combined bracket edits pass on reimport and neither smaller edit is sufficient',()=>{
  const revised=analyzeBracket(3.5-.69,4.25-.19);
  assert.equal(revised.why,'');
  assert.equal(api.hasPassingPart(),true);
  assert.equal(get('mNext').disabled,false);
  assert.equal(get('moves').content.match(/✓ PASS/g).length,4);
  assert.doesNotMatch(get('moves').content,/Shorten|FAIL/);
  api.showSheet('pack');
  assert.equal(get('moves').content.match(/Side removal · right/g).length,2);
  assert.doesNotMatch(get('moves').content,/<strong>R\d|class="result/);
  for(const [b,c] of [[3.5-.68,4.25-.19],[3.5-.69,4.25-.18]]){
    analyzeBracket(b,c);
    assert.equal(api.hasPassingPart(),false);
    assert.match(get('moves').content,/Shorten flange [BC] by at least 0\.01″/);
  }
});

test('R2 accepts 0.250″ and 0.251″ but blocks 0.249″ independently of B2',()=>{
  // Fully open ram above D1D, less the lift and the outside bend radius.
  const available=7.480315-60/25.4-.05-.75;
  for(const gap of [.249,.250,.251]){
    const row=analyzeBracket(2.65,available-gap),failed=gap<.25;
    const g=api.poseFor(row,4,.5),ram=g.tools.find(t=>t.name==='Ram');
    close(ram.z0-g.work.find(a=>a.name==='B2').z1,gap);
    const shortfalls=new Set();
    assert.equal(api.Motion.collidingParts(g,shortfalls).size,0);
    assert.equal(shortfalls.has('B2'),failed);
    const removal=row.move.checks[4];
    assert.equal(row.move.blocked,failed);
    assert.equal(get('mNext').hidden,false);
    assert.equal(get('mNext').disabled,failed);
    assert.equal(get('mDecision').hidden,!failed);
    if(failed){
      assert.equal(removal.state,'CLEARANCE');
      close(removal.events.find(e=>e.part==='B2'&&e.obstacle==='Ram').clearance,gap);
      assert.match(row.why,/0\.25″/);
      assert.match(row.why,/ram/i);
      assert.doesNotMatch(row.why,/\bhits?\b|collision/i);
      const [,r1,b2,r2]=get('moves').content.split('</button>');
      assert.match(r1,/<strong>R1<.*PASS/);
      assert.match(b2,/<strong>B2<.*PASS/);
      assert.match(r2,/<strong>R2<.*FAIL.*Shorten flange C by at least 0\.01″/);
      assert.doesNotMatch(get('moves').content,/0\.25″|clearance|ram and clamps/);
      assert.equal(api.hasPassingPart(),false);
    }else{
      assert.equal(row.why,'');
      assert.doesNotMatch(get('moves').content,/FAIL/);
    }
    api.showSheet('pack');
    assert.equal(get('sheetView').hidden,failed);
    assert.equal(get('print').hidden,failed);
  }
});

test('B1 can fail clearance to the ram and clamps during B2 without touching either',()=>{
  const row=analyzeBracket(3.2,3.95);
  assert.equal(row.move.blocked,true);
  assert.match(row.why,/0\.25″/);
  assert.match(row.why,/ram/i);
  assert.match(row.why,/clamp/i);
  assert.doesNotMatch(row.why,/\bhits?\b|collision/i);
  for(const [phase,obstacle] of [[2,'Ram'],[3,'Clamps']]){
    const check=row.move.checks[phase];
    assert.equal(check.state,'CLEARANCE');
    const event=check.events.find(e=>e.part==='B1'&&e.obstacle===obstacle);
    assert.ok(event.clearance>0&&event.clearance<.25);
    const pose=api.poseFor(row,phase,event.at),shortfalls=new Set();
    assert.equal(api.Motion.collidingParts(pose,shortfalls).size,0);
    assert.ok(shortfalls.has('B1'));
  }
});
