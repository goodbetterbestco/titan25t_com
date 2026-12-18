const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api}=require('./bend-sheet.cjs');

test('Each bend checks the base from its own tangent and only its attached flange',()=>{
  const part={web:4,holes:[
    {y:.8,r:.1}, {y:3.2,r:.2}, {y:2,r:.1},
    {y:.4,r:.15,bendId:'B1'}, {y:.5,r:.125,bendId:'B2'}
  ]};
  assert.deepEqual(api.holeRisk(part,'B1',1).moves,new Map([[.05,['H1']],[.50,['H4']]]));
  assert.deepEqual(api.holeRisk(part,'B2',1).moves,new Map([[.15,['H2']],[.38,['H5']]]));
  // A base hole can be close to both bends.
  const narrow={web:1.5,holes:[{y:.75,r:.1}]};
  for(const id of ['B1','B2'])assert.deepEqual(api.holeRisk(narrow,id,1).moves.get(.1),['H1']);
});

test('A hole on the shop boundary clears it, even when both sides display the same rounded gap',()=>{
  const part={web:4,holes:[{y:1.6025,r:.125,bendId:'B1'}]};
  assert.equal(api.holeRisk(part,'B1',1.970),null);
  part.holes[0].y-=.0001;
  const risk=api.holeRisk(part,'B1',1.970);
  assert.equal(api.dim(part.holes[0].y-.125),api.dim(risk.target));
  assert.deepEqual(risk.moves,new Map([[.01,['H1']]]));
  assert.equal(api.holeRisk(part,'B1',1.378),null);
  assert.equal(api.holeRisk(part,'B1',null),null);
  assert.equal(api.holeRisk({holes:[]},'B1',1.97),null);
});

test('A spacing advisory preserves an existing fit failure and is independent of K-factor',()=>{
  // A four-inch bend is too short for both backgauge fingers.
  const part={...api.readPart(api.sampleText),width:4};
  const stock=api.loadStock(api.sampleText);
  const original=api.planPart(part,stock,.41);
  const drilled={...part,holes:[{x:1,y:.25,r:.125,bendId:'B1'}]};
  const plan=api.planPart(drilled,stock,.41);
  assert.ok(original.rows.some(r=>r.why));
  assert.deepEqual(plan.rows.map(r=>r.why),original.rows.map(r=>r.why));
  assert.equal(plan.risks.get('B1').opening,plan.loads.results[0].effectiveV);
  assert.equal(plan.risks.get('B2'),null);
  assert.deepEqual(api.planPart(drilled,stock,.3).risks,plan.risks);
  const rows=api.bendRows(plan,'analysis').split('</button>');
  const b1=rows.find(r=>r.includes('<strong>B1<'));
  assert.match(b1,/FAIL/);
  assert.match(b1,/✓ WARNING.*Move H1 at least [0-9.]+″ farther from B1\./);
  assert.equal(rows.filter(r=>r.includes('holeWarning')).length,1);
  assert.equal(rows.filter(r=>r.includes('radiusWarning')).length,2);
});

test('Group only holes that need the same minimum move and round up to a usable hundredth',()=>{
  const part={...api.readPart(api.sampleText),holes:[
    {x:1,y:.25,r:.125,bendId:'B1'}, {x:2,y:.451,r:.125,bendId:'B1'},
    {x:3,y:.25,r:.125,bendId:'B1'}
  ]};
  const plan=api.planPart(part,api.loadStock(api.sampleText),.41);
  const risk=plan.risks.get('B1');
  assert.equal(risk.moves.size,2);
  for(const [by,ids] of risk.moves)for(const id of ids){
    const h=part.holes[Number(id.slice(1))-1],gap=h.y-h.r;
    assert.ok(gap+by>=risk.target-1e-9);
    assert.ok(gap+by-.01<risk.target-1e-9);
  }
  const html=api.bendRows(plan,'analysis');
  assert.match(html,/Move H1 and H3 at least/);
  assert.match(html,/Move H2 at least/);
  assert.equal(html.match(/holeWarning[^>]*><b>✓ WARNING/g).length,2);
});
