const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api}=require('./bend-sheet.cjs');

const plan=api.planPart(api.readPart(api.sampleText),api.loadStock(api.sampleText),.41);

function columns(html){
  return Array.from(html.matchAll(/<div class="bendSettings"><div>(.*?)<\/div><div>(.*?)<\/div><\/div>/g),
    ([,left,right])=>[left,right].map(column=>Array.from(column.matchAll(/<span>(.*?)<b>(.*?)<\/b><\/span>/g),
      ([,label,value])=>[label,value])));
}

test('Each printed B row mirrors BendControl and carries the sheet face with the part dimensions',()=>{
  const html=api.bendRows(plan,'pack');
  const fields=[
    [['Included angle','90.0°'],['Compensation','0.0°'],['Punch clearance','0.250″'],['Additional retract','0.000″']],
    [['Material thickness','0.060″'],['Bend width','8.000″'],['Top Side','1']]
  ];
  assert.deepEqual(columns(html),[fields,fields]);
  assert.match(html,/Verify the proposed punch clearance on the machine.*0\.0° means no added correction/);
  const visible=html.replace(/<[^>]*>/g,' ');
  assert.doesNotMatch(visible,/Side removal|Side [12] up|90° up|90° down|Slide out/);
  assert.equal(visible.match(/180° CW/g).length,1);
  assert.doesNotMatch(api.bendRows(plan,'analysis'),/programNote|Top Side|Compensation|Punch clearance|Additional retract/);
});

test('The shop pack separates compensation magnitude and direction, retract distances and a face change',()=>{
  const rows=plan.rows.map((row,i)=>({
    ...row,
    program:{...row.program,compensation:i?-.4:.8,extra:i?.456:0,thickness:.06249999999999},
    move:{...row.move,materialFace:i?'B':'A',flip:!!i}
  }));
  const html=api.bendRows({...plan,rows},'pack');
  const fields=columns(html).map(pair=>Object.fromEntries(pair.flat()));
  assert.deepEqual(fields.map(v=>[v.Compensation,v.Direction,v['Additional retract'],v['Material thickness'],v['Top Side']]),
    [['0.8°','UNDERBENT','0.000″','0.063″','1'],['0.4°','OVERBENT','0.456″','0.063″','2']]);
  assert.doesNotMatch(html,/\b(?:UB|OB)\b/);
  assert.match(html,/<span class="turnCue"><svg.*?<\/svg><span>Flip<br>180° CW<\/span>/);
});

test('Only labeled quarter-inch AISI 1018 cold-drawn steel gets the 3.0° underbend correction',()=>{
  const stock={grade:'Steel, AISI 1018, Cold Drawn',family:'mild',t:.250};
  assert.equal(api.angleCorrection(stock),3);
  assert.equal(api.angleCorrection({...stock,t:.25000000000000006}),3);
  for(const change of [{t:.2499},{t:.2501},{t:.120},{assumed:true},{grade:'CRS · A1008'},
    {grade:'Steel, AISI 1018, Hot Rolled'},{grade:'Steel, AISI 1020, Cold Drawn'}]){
    assert.equal(api.angleCorrection({...stock,...change}),0);
  }
});

test('Missing program data cannot appear as zero additional retract or zero compensation',()=>{
  const [a,b]=plan.rows;
  const html=api.bendRows({...plan,rows:[{...a,program:null},{...b,program:{...b.program,backgauge:null,extra:null,compensation:null}}]},'pack');
  assert.match(html,/Settings unavailable/);
  const [fields]=columns(html);
  assert.equal(fields[0][1][1],'—');
  assert.equal(fields[0][3][1],'—');
  assert.equal((html.match(/class="calcValue">—<\/strong>/g)||[]).length,3);
  assert.doesNotMatch(html,/NaN|undefined|Infinity/);
});
