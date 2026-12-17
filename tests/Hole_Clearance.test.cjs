const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api}=require('./bend-sheet.cjs');

test('Each bend checks the base from its own tangent and only its attached flange',()=>{
  const part={web:4,holes:[
    {y:.8,r:.1}, {y:3.2,r:.2}, {y:2,r:.1},
    {y:.4,r:.15,bendId:'B1'}, {y:.5,r:.125,bendId:'B2'}
  ]};
  assert.deepEqual(api.holeRisk(part,'B1',1),{ids:['H1','H4'],closest:.25,target:.75,opening:1});
  assert.deepEqual(api.holeRisk(part,'B2',1),{ids:['H2','H5'],closest:.375,target:.75,opening:1});
  // A base hole can be close to both bends.
  const narrow={web:1.5,holes:[{y:.75,r:.1}]};
  for(const id of ['B1','B2'])assert.deepEqual(api.holeRisk(narrow,id,1).ids,['H1']);
});

test('A hole on the shop boundary clears it, even when both sides display the same rounded gap',()=>{
  const part={web:4,holes:[{y:1.6025,r:.125,bendId:'B1'}]};
  assert.equal(api.holeRisk(part,'B1',1.970),null);
  part.holes[0].y-=.0001;
  const risk=api.holeRisk(part,'B1',1.970);
  assert.equal(api.dim(risk.closest),api.dim(risk.target));
  assert.deepEqual(risk.ids,['H1']);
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
  assert.match(b1,/Hole distortion risk · H1/);
  assert.equal(rows.filter(r=>r.includes('Hole distortion risk')).length,1);
});
