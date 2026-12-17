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
    }else{
      assert.equal(stock.grade,steel);
      assert.equal(stock.family,'mild');
      assert.match(get('moves').content,/8\.08 tons/);
      assert.doesNotMatch(get('mDirection').textContent,/Plastic/);
    }
    // Import success must not relax the planner's existing 8t tooling check.
    assert.ok(rows.every(row=>/1\.97″.*8 × thickness.*2\.00″/.test(row.why)));
    assert.equal(get('mNext').hidden,true);
  }
});
