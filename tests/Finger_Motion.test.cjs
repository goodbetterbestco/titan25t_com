const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {api} = require('./bend-sheet.cjs');

const file = 'enclosure_bracket_5.step';
api.loadPart(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'), file);
const {rows} = api.job;
const project = api.projectAt(.55,.47);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const tool = (g,name) => g.tools.find(t=>t.name===name);
function palette(row,g,name){
  const own={...g,work:[],tools:g.tools.filter(t=>t.name===name)};
  return [...new Set(api.facesFor(row.ctx,own,project,true).map(f=>f.fill))];
}

test('The bracket has selectable F1 and F2 with the same settings on the printed sequence',()=>{
  const sequence=api.job.steps.map(s=>s.finger?.id??s.withdrawal??s.row.id);
  assert.deepEqual(sequence,['F1','B1','R1','F2','B2','R2']);
  for(const mode of ['analysis','sheet','pack']){
    const html=api.bendRows(api.job,mode);
    assert.equal(html.match(/class="fingerSketch"/g).length,2);
    assert.match(html,/F1<.*?X 3\.115″.*?R 0\.000″.*?B1<.*?F2<.*?X 3\.115″ → 4\.475″.*?1\.360″ rearward.*?B2</);
    assert.doesNotMatch(html,/Before B2|X →/);
    for(const row of html.split(/<button |<div class="fingerStep">/).filter(s=>s.includes('fingerSketch'))){
      assert.doesNotMatch(row,/PASS|FAIL|WARNING/);
    }
  }
  const reversed={...rows[1].finger,from:rows[1].finger.to,to:rows[1].finger.from};
  const reverseHtml=api.bendRows({...api.job,steps:[{row:rows[1],finger:reversed}]},'analysis');
  assert.match(reverseHtml,/X 4\.475″ → 3\.115″.*1\.360″ forward/);
});

test('F1 and F2 ease between positions with a stationary blank, raised punch and moving supports',()=>{
  for(const row of rows){
    const parked=api.poseFor(row,-1,0);
    const x=row.move.travel.contactX;
    const start=api.poseFor(row,-2,0);
    const x0=tool(start,'Left finger').y0;
    if(row.previous)near(x0,tool(api.poseFor(rows[0],4,1),'Left finger').y0);
    else assert.ok(x0>x&&x0<=row.move.travel.lowerX[1]);
    for(const [offset,fraction] of [[0,0],[250,.15625],[500,.5],[750,.84375],[1000,1]]){
      const {index,phase,u}=api.frameAt(row.start+offset,rows.length,rows);
      assert.equal(rows[index],row);
      const g=api.poseFor(row,phase,u),expected=x0+(x-x0)*fraction;
      assert.deepEqual(g.work,parked.work);
      near(g.tip,parked.tip);
      for(const name of ['Left finger','Right finger']){
        near(tool(g,name).y0,expected);
        assert.deepEqual(palette(row,g,name),[offset<1000?'#0ab6a5':'#b5aea4']);
      }
      for(const name of ['Gauge beam','Gauge block','Gauge riser']){
        near(tool(g,name).y0,expected+row.finger.to.projection);
      }
      assert.deepEqual(tool(g,'Rail'),tool(parked,'Rail'));
      for(const name of ['Punch','Die'])assert.deepEqual(palette(row,g,name),['#b5aea4']);
    }
  }
});

test('A manual shift highlights only the finger that changes position',()=>{
  const from=rows[1].finger.to,to={...from,left:from.left-.5};
  const row={...rows[1],finger:{from,to}};
  const g=api.poseFor(row,-2,.5);
  near(tool(g,'Left finger').l,from.left-1.25);
  near(tool(g,'Right finger').l,from.right-1);
  assert.deepEqual(palette(row,g,'Left finger'),['#0ab6a5']);
  assert.deepEqual(palette(row,g,'Right finger'),['#b5aea4']);
});

test('The apricot bend stays distinct from the flange and yields to real interference colors',()=>{
  for(const row of rows){
    const g=api.poseFor(row,2,.8);
    const fills=g=>new Set(api.facesFor(row.ctx,g,project,true).map(face=>face.fill));
    const normal=fills(g);
    for(const color of ['#ffbc69','#e39b43','#f4922d'])assert.ok(normal.has(color));
    assert.ok(!normal.has('#f23439'));
    const curve=g.work.find(s=>s.name==='Bend zone');
    const obstacle={...curve,type:'ram',name:'Clamps'};
    const collision=fills({...g,work:[curve],tools:[obstacle]});
    assert.ok(collision.has('#f23439'));
    assert.ok(!collision.has('#ffbc69'));
  }
});
