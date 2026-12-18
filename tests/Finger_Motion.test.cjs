const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {api, plainValues} = require('./bend-sheet.cjs');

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

test('Only the shop pack includes setup actions and travel is separate from the X/R target',()=>{
  const sequence=api.job.steps.map(s=>s.withdrawal??s.row.id);
  assert.deepEqual(sequence,['B1','R1','B2','R2']);
  for(const mode of ['analysis','sheet']){
    const html=api.bendRows(api.job,mode);
    assert.doesNotMatch(html,/fingerSketch|<b>[FT]\d|Position the back-gauge/);
  }
  const html=api.bendRows(api.job,'pack');
  const settings=Array.from(html.matchAll(/<div class="(?:tool|finger)Settings">(.*?)<\/div>/g),m=>m[1]);
  assert.deepEqual(settings.map(s=>Array.from(s.matchAll(/<strong class="calcValue">([^<]+)<\/strong>/g),m=>m[1])),[
    ['4.00″','1.00″','1.970″','4.00″','1.00″','6.00″'],
    ['-1.50″','+1.50″','3.44″','3.115″','0.000″'],
    ['4.475″','0.000″','1.360″']
  ]);
  assert.match(html,/aria-label="Front elevations[^"<]+Four-way die \(1\.970″ V up\) · 4\.00″ \+ 1\.00″\."/);
  const pack=plainValues(html);
  assert.deepEqual(Array.from(pack.matchAll(/<(?:b|strong)>([FTBR]\d)/g),m=>m[1]),['T1','F1','B1','F2','B2']);
  assert.match(pack,/T1<.*?88° standard gooseneck punch.*?Four-way die \(1\.970″ V up\).*?Four-way die holder.*?F1<.*?X 3\.115″, R 0\.000″.*?B1<.*?F2<.*?X 4\.475″, R 0\.000″.*?1\.360″ rearward.*?B2</);
  assert.doesNotMatch(pack,/\b(?:P2|D1D|H1)\b/);
  assert.match(pack,/<strong>B1<\/strong><div class="bendSettings">/);
  assert.doesNotMatch(pack,/Side removal|90° up|<span>Side 1 up/);
  assert.doesNotMatch(pack,/Before B2|X →|PASS|FAIL|WARNING|R 1\.360″/);
  assert.doesNotMatch(pack.split('<b>F2</b>')[1],/Position the fingers|Adjust the finger projection/);
  const reversed={...rows[1].finger,from:rows[1].finger.to,to:rows[1].finger.from};
  const reverseHtml=api.bendRows({...api.job,rows:[{...rows[1],finger:reversed}]},'pack');
  assert.match(plainValues(reverseHtml),/Position the back-gauge to \(X 3\.115″, R 0\.000″\).*1\.360″ forward/);
});

function sketchesFor(rows){
  const pack=api.bendRows({...api.job,rows},'pack');
  return Array.from(pack.matchAll(/<svg class="fingerSketch".*?<\/svg>/g),m=>m[0]);
}
function tips(s,cls){
  return Array.from(s.matchAll(/<g class="(\w+)" transform="translate\(([^ ]+) ([^)]+)\) scale\(([^ ]+) ([^)]+)\)"/g))
    .filter(m=>m[1]===cls).map(m=>m.slice(2).map(Number));
}

function arrows(s){
  return Array.from(s.matchAll(/class="fingerArrow" transform="translate\(([^ ]+) ([^)]+)\) rotate\(([^)]+)\)"/g),
    m=>m.slice(1).map(Number));
}

test('Arrows run from the gray fingers with upper stops toward the dashed targets',()=>{
  const [first,second]=sketchesFor(rows);
  for(const s of [first,second]){
    assert.equal((s.match(/class="previousTip"[^>]*fill="#b5aea4" stroke="#655f58">.*?ZM-1 -1H1"/g)||[]).length,2);
    assert.equal((s.match(/class="fingerTip"[^>]*fill="none"[^>]*stroke-dasharray/g)||[]).length,2);
    const start=tips(s,'previousTip'),end=tips(s,'fingerTip');
    const moves=arrows(s);
    assert.equal(moves.length,2);
    for(const [i,[x,y,angle]] of moves.entries()){
      assert.equal(x,start[i][0]);
      assert.equal(y,start[i][1]-18.5);
      near(angle,Math.atan2(end[i][1]-start[i][1],end[i][0]-start[i][0])*180/Math.PI);
    }
  }
});

test('With no later adjustment F1 shows both fingers moving from the far sides to the near center',()=>{
  const [start]=sketchesFor([rows[0]]);
  const [left,right]=tips(start,'fingerTip'),[oldLeft,oldRight]=tips(start,'previousTip');
  assert.ok(oldLeft[0]<left[0]&&left[0]<90&&90<right[0]&&right[0]<oldRight[0]);
  assert.ok(oldLeft[1]<left[1]&&left[1]<96);
  assert.equal(oldLeft[1],oldRight[1]);
  assert.equal(left[1],right[1]);
  assert.equal(oldLeft[0]+oldRight[0],180);
  assert.equal(left[0]+right[0],180);
});

test('F1 ends close for rearward travel and far for forward travel, keeping both fingers centered for X-only moves',()=>{
  const [first,second]=sketchesFor(rows);
  for(const s of [first,second]){
    assert.doesNotMatch(s,/<rect|<text|marker/);
    assert.match(s,/<path d="M4 96H176" stroke="[^"]+"\/>/);
    assert.match(s,/L-1 -0\.635Z/);
  }
  const close=tips(first,'fingerTip'),far=tips(second,'fingerTip');
  assert.ok(close[0][2]>0&&close[1][2]<0);
  assert.ok(close[0][1]>far[0][1]);
  assert.deepEqual(tips(second,'previousTip'),close);
  assert.deepEqual(far.map(p=>p[0]),close.map(p=>p[0]));
  assert.deepEqual(far.map(p=>p[1]),tips(first,'previousTip').map(p=>p[1]));
  const from=rows[0].finger.to;
  const next={...rows[1],finger:{id:'F2',from,to:{...from,x:from.x-.5}}};
  const [start,finish]=sketchesFor([rows[0],next]);
  assert.deepEqual(tips(start,'previousTip').map(p=>p[1]),close.map(p=>p[1]));
  assert.deepEqual(tips(start,'fingerTip'),far);
  assert.deepEqual(tips(finish,'previousTip'),far);
  assert.deepEqual(tips(finish,'fingerTip'),close);
  assert.equal(sketchesFor([rows[0]])[0],first);
});

test('Each finger looks ahead to its own first horizontal move and holds that position through other adjustments',()=>{
  const p=rows[0].finger.to;
  const positions=[p,{...p,x:p.x+.8},{...p,x:p.x+.8,left:p.left+.2},
    {...p,x:p.x+.8,left:p.left+.2,right:p.right+.5},{...p,x:p.x+.8,left:p.left+.2,right:p.right+.5,r:p.r+.1},
    {...p,x:p.x+.4}];
  const moves=positions.map((to,i)=>i?{...rows[1],finger:{id:'F'+(i+1),from:positions[i-1],to}}:rows[0]);
  const [initial,back,inward,outward,raise,reverse]=sketchesFor(moves);
  const before=s=>tips(s,'previousTip'),after=s=>tips(s,'fingerTip');
  // F1 must end with the left finger wide and the right finger centered.
  assert.ok(after(initial)[0][0]<before(initial)[0][0]);
  assert.ok(after(initial)[1][0]<before(initial)[1][0]);
  assert.deepEqual(before(back),after(initial));
  assert.deepEqual(after(back).map(p=>p[0]),after(initial).map(p=>p[0]));
  assert.deepEqual(before(inward),[after(back)[0]]);
  assert.ok(after(inward)[0][0]>after(back)[0][0]);
  assert.deepEqual(after(inward)[1],after(back)[1]);
  assert.deepEqual(before(outward),[after(inward)[1]]);
  assert.ok(after(outward)[1][0]>after(inward)[1][0]);
  assert.deepEqual(after(outward)[0],after(inward)[0]);
  assert.deepEqual(before(raise),[]);
  assert.deepEqual(after(raise),after(outward));
  assert.doesNotMatch(raise,/stroke-dasharray|fingerArrow/);
  for(const s of [inward,outward]){
    assert.equal(arrows(s).length,1);
    assert.equal((s.match(/stroke-dasharray/g)||[]).length,1);
    assert.equal((s.match(/fill="#b5aea4"/g)||[]).length,2);
  }
  assert.deepEqual(before(reverse),after(raise));
  assert.deepEqual(after(reverse),after(initial));
});

test('F1 looks past bends and lateral-only adjustments without inventing X motion',()=>{
  const from=rows[0].finger.to,to={...from,left:from.left-.5};
  const manual={...rows[1],finger:{id:'F2',from,to}};
  const next={...rows[1],finger:{id:'F3',from:to,to:{...to,x:to.x-.8}}};
  const [start,adjust,finish]=sketchesFor([rows[0],{...rows[1],finger:null},manual,next]);
  const rear=tips(start,'fingerTip')[0][1];
  assert.equal(tips(adjust,'previousTip').length,1);
  assert.equal(tips(adjust,'previousTip')[0][1],rear);
  assert.equal(tips(adjust,'fingerTip')[0][1],rear);
  assert.ok(tips(adjust,'fingerTip')[0][0]<tips(adjust,'previousTip')[0][0]);
  assert.equal(tips(finish,'previousTip')[0][1],rear);
  assert.ok(tips(finish,'fingerTip')[0][1]>rear);
});

test('The lower fingers show pointed inner corners while keeping the conservative collision envelopes',()=>{
  const g=api.poseFor(rows[0],0,1);
  for(const side of ['Left','Right']){
    const finger=tool(g,side+' finger');
    const faces=api.facesFor(rows[0].ctx,{...g,tools:[finger],work:[]},api.projectAt(0,Math.PI/2),true);
    const front=x=>Math.min(...faces.flatMap(face=>face.points).filter(p=>p[0]===x).map(p=>-p[1]));
    near(front(side==='Left'?finger.r:finger.l),finger.y0);
    near(front(side==='Left'?finger.l:finger.r),finger.y0+.635);
    assert.equal(finger.v.filter(([y])=>y===finger.y0).length,2);
  }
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
        assert.deepEqual(palette(row,g,name),[offset>0&&offset<1000?'#0ab6a5':'#b5aea4']);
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
