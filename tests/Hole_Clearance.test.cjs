const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {api,get,src,plainValues}=require('./bend-sheet.cjs');
const {withRadius}=require('./bracket-radius.cjs');

function review(holes,{web=4,t=.1,openings=[1,1]}={}){
  const results=openings.map((effectiveV,i)=>({bendId:'B'+(i+1),effectiveV}));
  return api.reviewHoles({web,t,holes},{results});
}

test('Plasma advice checks each base or flange hole and excludes the 1.5× boundary',()=>{
  assert.deepEqual(review([]),[]);
  const features=review([
    {y:2,r:.1},{y:2,r:.1875},{y:2,r:.125,bendId:'B1'},{y:2,r:.1,bendId:'B2'}
  ],{t:.25});
  assert.deepEqual(features.map(f=>[f.id,f.panel,f.status]),[
    ['H1','Base A','WARNING'],['H2','Base A','PASS'],
    ['H3','Flange B','WARNING'],['H4','Flange C','WARNING']
  ]);
  const html=api.featureRows(features);
  assert.equal(html.match(/WARNING/g).length,3);
  assert.equal(html.match(/Test the plasma cut on scrap/g).length,3);
  assert.equal(html.match(/class="calcValue">Ø0\.200″/g).length,2);
  assert.match(html,/class="calcValue">Ø0\.375″.*✓ PASS/);
});

test('One Features row per drawing ID combines both warnings, separate from the action list',()=>{
  const name='enclosure_bracket_5.step';
  const raw=fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8');
  const section=get('features'),list=get('featureRows');
  assert.match(src,/id="sheetHeader"[^]*id="features"[^]*>Features<[^]*id="sequence"/);
  function analyze(text){
    api.showSheet('upload');
    api.loadPart(text,name);
    assert.ok(api.prepareAnalysis());
    api.showSheet('analysis');
  }
  analyze(raw);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(section.hidden,false);
  const initial=list.content;
  const rows=initial.split('</div>').filter(Boolean);
  assert.equal(rows.length,8);
  rows.forEach((row,i)=>{
    const id='H'+(i+1);
    assert.ok(row.includes('data-hole="'+id+'"'));
    assert.ok(row.includes('>'+id+'<'));
    assert.equal(row.match(/<b>[^<]*<\/b>/g).length,1);
    assert.equal(row.includes('✓ WARNING'),![6,8].includes(i+1));
    assert.equal(row.includes('✓ PASS'),[6,8].includes(i+1));
    assert.equal(row.includes('Test the plasma cut on scrap'),i<4);
    assert.equal(row.includes('Move at least'),i%2===0);
    assert.ok(row.includes('class="calcValue">Ø'+(i<4?'0.331':'0.500')+'″'));
  });
  assert.doesNotMatch(list.content,/data-move|<button/);
  assert.doesNotMatch(get('moves').content,/plasma|Hole distortion|Move H/);
  analyze(withRadius(raw,.328));
  assert.equal(list.content,initial);
  assert.equal(api.hasPassingPart(),true);
  assert.equal(get('mNext').disabled,false);
  api.showSheet('pack');
  assert.equal(section.hidden,true);
  assert.equal(list.content,'');
  api.showSheet('analysis');
  assert.equal(section.hidden,false);
  analyze(api.sampleText);
  assert.equal(section.hidden,false);
  assert.equal(list.content.match(/✓ PASS/g).length,2);
  assert.doesNotMatch(list.content,/WARNING|FAIL|H3|Flange/);
  analyze(fs.readFileSync(path.join(__dirname,'fixtures','enclosure_bracket_r2.step'),'utf8'));
  assert.equal(section.hidden,true);
  assert.equal(list.content,'');
});

test('Each bend checks the base from its own tangent and only its attached flange',()=>{
  const features=review([
    {y:.8,r:.1}, {y:3.2,r:.2}, {y:2,r:.1},
    {y:.4,r:.15,bendId:'B1'}, {y:.5,r:.125,bendId:'B2'}
  ]);
  assert.deepEqual(features.map(f=>f.moves.map(m=>[m.bendId,m.by])),[
    [['B1',.05]],[['B2',.15]],[],[['B1',.50]],[['B2',.38]]
  ]);
  // One base hole near both bends needs both shortfalls on the same row.
  const narrow=review([{y:.75,r:.1}],{web:1.5});
  const html=plainValues(api.featureRows(narrow));
  assert.match(html,/B1 clearance is short by 0\.10″.*B2 clearance is short by 0\.10″/);
  assert.equal(html.match(/WARNING/g).length,1);
  assert.doesNotMatch(html,/Move at least/);
});

test('A missing opening fails only affected clearance checks and preserves plasma advice',()=>{
  const features=review([{y:2,r:.05},{y:2,r:.2,bendId:'B1'},{y:2,r:.2,bendId:'B2'}],
    {openings:[1,null]});
  assert.deepEqual(features.map(f=>f.status),['FAIL','PASS','FAIL']);
  const html=api.featureRows(features);
  assert.match(html,/result failed.*✕ FAIL.*Cannot check clearance at B2.*Test the plasma cut/);
  assert.doesNotMatch(html,/Cannot check clearance at B1/);
  assert.equal(html.match(/✕ FAIL/g).length,2);
});

test('A hole on the shop boundary clears it, even when both sides display the same rounded gap',()=>{
  const hole={y:1.6025,r:.125,bendId:'B1'};
  const check=opening=>review([hole],{openings:[opening]})[0];
  assert.equal(check(1.970).status,'PASS');
  hole.y-=.0001;
  const risk=check(1.970);
  assert.equal(api.dim(hole.y-.125),api.dim(risk.moves[0].target));
  assert.equal(risk.moves[0].by,.01);
  assert.equal(check(1.378).status,'PASS');
});

test('A spacing advisory preserves an existing fit failure and is independent of K-factor',()=>{
  // This edge is narrower than the minimum 7/16″ gap between tips.
  const part={...api.readPart(api.sampleText),width:.4,holes:[]};
  const stock=api.loadStock(api.sampleText);
  const original=api.planPart(part,stock,.41);
  const drilled={...part,holes:[{x:.2,y:.25,r:.125,bendId:'B1'}]};
  const plan=api.planPart(drilled,stock,.41);
  assert.ok(original.rows.some(r=>r.why));
  assert.deepEqual(plan.rows.map(r=>r.why),original.rows.map(r=>r.why));
  assert.equal(plan.features[0].moves[0].opening,plan.loads.results[0].effectiveV);
  assert.deepEqual(api.planPart(drilled,stock,.3).features,plan.features);
  const rows=api.bendRows(plan,'analysis').split('</button>');
  const b1=rows.find(r=>r.includes('<strong>B1<'));
  assert.match(b1,/FAIL/);
  assert.doesNotMatch(b1,/Move at least|Hole distortion/);
  assert.match(api.featureRows(plan.features),/✓ WARNING.*Move at least <strong class="calcValue">[0-9.]+″<\/strong> farther from <strong class="calcValue">B1<\/strong>\./);
  assert.equal(rows.filter(r=>r.includes('radiusWarning')).length,2);
});

test('Round every move up to a usable hundredth even when two holes need the same move',()=>{
  const part={...api.readPart(api.sampleText),holes:[
    {x:1,y:.25,r:.125,bendId:'B1'}, {x:2,y:.451,r:.125,bendId:'B1'},
    {x:3,y:.25,r:.125,bendId:'B1'}
  ]};
  const {features}=api.planPart(part,api.loadStock(api.sampleText),.41);
  for(const [i,{moves}] of features.entries()){
    const h=part.holes[i],gap=h.y-h.r;
    const [{target,by}]=moves;
    assert.ok(gap+by>=target-1e-9);
    assert.ok(gap+by-.01<target-1e-9);
  }
  assert.equal(api.featureRows(features).match(/Move at least/g).length,3);
});
