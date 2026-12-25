const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {api,get,plainValues}=require('./bend-sheet.cjs');
const {withRadius}=require('./bracket-radius.cjs');
const filename='enclosure_bracket_5.step';
const source=fs.readFileSync(path.join(__dirname,'fixtures',filename),'utf8');
const steel=api.loadStock(source);
function radius(die,r,family='mild',referenceV){
  const stock={...steel,family,t:.25,nominal:.25,width:5};
  return api.evaluateBend(stock,{id:'B1',angle:90,r},{punch:'P2',die,referenceV}).radius;
}

test('Steel predictions use the selected die face and published radius, including the 50 mm V',()=>{
  for(const [die,r] of Object.entries({
    D1A:.105,D1B:.144,D1C:.229,D1D:.328,D2:.324,D3:.053,D4:.108,D5:.170
  })){
    assert.equal(radius(die,r).predicted,r);
    assert.equal(radius(die,r).status,'MATCH');
  }
  assert.equal(radius('D1D',.500).status,'FAIL');
  assert.equal(radius('D1D',.250).status,'FAIL');
  assert.equal(radius('D1D',.330).status,'WARNING');
});

test('Exactly 10% warns and larger differences fail in either direction with no absolute floor',()=>{
  for(const sign of [-1,1]){
    for(const [die,r,limit] of [['D1D',.328,.0328],['D3',.053,.0053]]){
      assert.equal(radius(die,r+sign*1e-14).status,'MATCH');
      for(const offset of [.00001,limit-.00001,limit]){
        assert.equal(radius(die,r+sign*offset).status,'WARNING');
      }
      assert.equal(radius(die,r+sign*(limit+.00001)).status,'FAIL');
    }
  }
});

test('Estimates respect the material and actual opening, with no steel estimate for uncalibrated stock',()=>{
  assert.equal(radius('D1C',.29,'stainless').predicted,1.378*.21);
  assert.equal(radius('D1C',.29,'stainless').status,'WARNING');
  for(const review of [radius('D1C',.29,'al6061'),radius('D5',.170,'mild',.984)]){
    assert.equal(review.predicted,null);
    assert.equal(review.status,'WARNING');
  }
  assert.equal(radius(null,.250),null);
  assert.equal(radius('D1D',.250,'other'),null);
  assert.equal(radius('D1D',NaN),null);
});

test('Radius failures follow the bend ID through resequencing and never replace fit failures',()=>{
  const part=api.readPart(source);
  part.bends[1].r=.328;
  part.width=.4; // Both contact points cannot fit, even with body overhang.
  part.holes=[];
  const plan=api.planPart(part,steel,.410);
  plan.rows.reverse();
  const rows=api.bendRows(plan,'analysis').split('</button>');
  assert.match(rows[0],/B2.*FAIL/);
  assert.doesNotMatch(rows[0]+rows[1]+rows[3],/inside radius|Predicted/);
  assert.match(rows[2],/B1.*FAIL.*Revise the inside radius in Fusion.*0\.500″.*0\.328″/);
  assert.equal(rows[2].match(/✕ FAIL/g).length,1);
});

function analyze(raw){
  api.showSheet('upload');
  api.loadPart(raw,filename);
  assert.equal(api.prepareAnalysis(),true);
  api.showSheet('analysis');
}

test('The original bracket fails both radii despite passing fit, retains hole warnings and locks generation',()=>{
  analyze(source);
  const plan=api.job;
  assert.deepEqual(plan.part,api.readPart(source));
  assert.deepEqual(plan.flat,api.develop(api.readPart(source),.430));
  assert.ok(plan.rows.every(row=>!row.why));
  assert.deepEqual(plan.steps.map(step=>step.failed),[true,false,true,false]);
  const [b1,r1,b2,r2]=get('moves').content.split('</button>');
  for(const row of [b1,b2]){
    assert.match(plainValues(row),/✕ FAIL.*Revise the inside radius in Fusion\..*Design 0\.500″ · Predicted 0\.328″/);
    assert.doesNotMatch(row,/PASS|radiusWarning|Shorten/);
    assert.doesNotMatch(row,/Hole distortion|Move at least|plasma cut/);
  }
  assert.match(get('featureRows').content,/H1.*✓ WARNING.*Move at least.*plasma cut/);
  for(const row of [r1,r2]){
    assert.match(row,/✓ PASS/);
    assert.doesNotMatch(row,/WARNING|FAIL|radius/);
  }
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('mNext').disabled,true);
  assert.equal(get('mDecision').hidden,false);
  assert.equal(api.cuttingRadiusNotice(),'');
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('print').hidden,true);
});

test('A replacement at 10% unlocks generation and groups the two warnings before cutting',()=>{
  analyze(withRadius(source,.36081));
  assert.equal(api.hasPassingPart(),false);
  analyze(withRadius(source,.3608));
  assert.ok(api.hasPassingPart());
  assert.equal(get('mNext').disabled,false);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('moves').content.match(/radiusWarning/g).length,2);
  assert.doesNotMatch(get('moves').content,/FAIL/);
  api.showSheet('pack');
  assert.equal(get('print').hidden,false);
  assert.doesNotMatch(get('moves').content,/radiusWarning|Predicted|WARNING/);
  const notice=api.cuttingRadiusNotice();
  assert.match(plainValues(notice),/B1 and B2.*Design 0\.3608″ · Predicted 0\.328″.*before creating the flat pattern/);
  assert.equal(notice.match(/Predicted/g).length,1);
  assert.deepEqual(Array.from(notice.matchAll(/<strong class="calcValue">([^<]+)<\/strong>/g),m=>m[1]),['0.3608″','0.328″']);
});

test('Small deviations remain visible and a matching STEP clears the warning and cutting reminder',()=>{
  analyze(withRadius(source,.3281));
  assert.match(plainValues(get('moves').content),/✓ WARNING.*Design 0\.3281″ · Predicted 0\.328″/);
  assert.ok(api.hasPassingPart());
  assert.match(api.cuttingRadiusNotice(),/0\.3281″/);
  analyze(withRadius(source,.328));
  assert.ok(api.hasPassingPart());
  assert.doesNotMatch(get('moves').content,/radiusWarning|inside radius|FAIL/);
  assert.equal(api.cuttingRadiusNotice(),'');
});
