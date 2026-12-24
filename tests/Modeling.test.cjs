const {test} = require('node:test');
const assert = require('node:assert/strict');
const {src,api,window:sheetWindow} = require('./bend-sheet.cjs');
const {withRadius}=require('./bracket-radius.cjs');
const bracket=withRadius(require('node:fs').readFileSync(require('node:path').join(__dirname,'fixtures','enclosure_bracket_5.step'),'utf8'),.328);
const plan=api.planPart(api.readPart(bracket),api.loadStock(bracket));

const key = 'titan25t.modeling.v14';
const legacyKey = 'titan25t.modeling.v1';
const modeling = src.split('<main id="modeling"')[1].split('</main>')[0];
const legacyStore = data => new Map([[legacyKey, JSON.stringify(data)]]);

function worksheet(storage = new Map(), confirm = () => true, hash = '') {
  const nodes = {};
  function element() {
    const children = [], fields = {};
    return {
      children, append: child => children.push(child),
      querySelector: s => fields[s] ??= {},
      classList: {toggle(name,on) { this[name]=!!on; }}, setAttribute() {}, removeAttribute() {},
      focus() {}, scrollIntoView() {}
    };
  }
  const get = id => nodes[id] ??= element();
  get('modeling').hidden=/<main id="modeling"[^>]*\bhidden\b/.test(src);
  const location = {hash};
  const events = {};
  const window = {scrollTo() {}, addEventListener(name, listener) {events[name]=listener}};
  get.navigate=hash=>{location.hash=hash;events.hashchange?.()};
  const localStorage = {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem:k=>storage.delete(k)};
  window.localStorage=sheetWindow.localStorage=localStorage;
  const script = src.split('<script>')[2].split('</script>')[0];
  // File validation and the real button states are exercised in Modeling_Live.
  // Here a successful import lets us test the guide's own routing and progress.
  let accepted=false,analyzed=false,passing=false;
  get.analysisCalls=0;
  get.partKey=1;
  get.holes=[];
  get.stock={family:'mild',grade:'Steel, AISI 1018, Cold Drawn',t:.25};
  get.program=api.titanProgram(plan,'enclosure_bracket_5.STEP');
  const hasAcceptedPart=requireAnalysis=>accepted&&(!requireAnalysis||analyzed);
  const hasPassingPart=()=>hasAcceptedPart(true)&&passing;
  const prepareAnalysis=()=>{get.analysisCalls++;analyzed=accepted;return analyzed};
  const showSheet=mode=>{
    assert.ok(['hidden','upload','analysis','pack'].includes(mode),'Unexpected planner view '+mode);
    get('sheetView').mode=mode;
    if(mode==='upload'){
      get('mNext').disabled=!accepted;
      events.partchange();
    }
    if(mode==='analysis'||mode==='pack'){
      get('mNext').hidden=!analyzed;
      get('mNext').disabled=!hasPassingPart();
    }
  };
  get.setAcceptedPart=(value,passes=true)=>{
    accepted=value;passing=passes;
    analyzed=false;
    showSheet(get('sheetView').mode);
  };
  new Function('$','document','window','location','localStorage','confirm','showSheet','hasAcceptedPart','prepareAnalysis','hasPassingPart','cuttingRadiusNotice','recommendRadius','radiusNumber','measuredK','invalidateK','cuttingStock','cuttingPartKey','plasmaPlan','plasmaTools','plasmaName','currentTitanProgram','flatSheet',script)(
    get, {createElement: element}, window, location, localStorage, confirm, showSheet, hasAcceptedPart, prepareAnalysis, hasPassingPart,()=>get.radiusNotice??'',api.recommendRadius,api.radiusNumber,api.measuredK,api.invalidateK,()=>get.stock,()=>get.partKey,(stock,tool)=>api.plasmaPlan(stock,tool,get.holes),api.plasmaTools,api.plasmaName,()=>hasPassingPart()?get.program:null,()=>null);
  assert.equal(get('modeling').hidden,false);
  return get;
}

function check(get, id, checked = true) {
  get('mSteps').onchange({target:{checked,dataset:{id}}});
}
const steps = get => get('mSteps').innerHTML;
const text = html => html.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&');
const ids = get => Array.from(steps(get).matchAll(/data-id="([^"]+)"/g), m=>m[1]);
const checkedIds = get => Array.from(steps(get).matchAll(/data-id="([^"]+)" checked/g), m=>m[1]);
const stageNames = ['Create the model','Analyze the bends',
  'Generate bending instructions','Generate cutting instructions','Programming the Titan25T'];
const stageLabel=index=>'STAGE 0'+(index+1);
function openStage(get,index) {
  get('mNav').children[index].onclick();
  return steps(get).split('<h2>').slice(1).map(section=>({
    title:text(section.split('</small>')[1].split('</h2>')[0]),
    actions:Array.from(section.matchAll(/<label class="mCheck">(.*?)<\/label>/gs),m=>text(m[1])),
    html:section
  }));
}

function passAnalysis(get){
  openStage(get,1);
  get.setAcceptedPart(true);
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'analysis');
}

// Each successive match must be a separate checklist action.
function inOrder(actions,patterns) {
  let i=0;
  for(const pattern of patterns){
    while(i<actions.length && !pattern.test(actions[i]))i++;
    assert.ok(i<actions.length,'Missing or out-of-order action '+pattern);
    i++;
  }
}

const physicalIds=['physical-open','physical-library','physical-find','physical-assign','physical-close'];

test('The planner has one header and opens the same workflow at the root and old bookmarks',()=>{
  const header=src.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
  assert.match(src,/<title>Titan 25T · Sheet Metal Bend Planner<\/title>/);
  assert.match(text(header),/Sheet Metal Bend Planner/);
  assert.doesNotMatch(header,/<nav\b|href="#(?:modeling|bend-sheet)"|id="(?:sheetLink|modelLink)"/);
  for(const hash of ['','#bend-sheet','#modeling','#other']){
    const get=worksheet(undefined,undefined,hash);
    assert.equal(get('mHeading').textContent,stageNames[0]);
    assert.equal(get('sheetView').mode,'hidden');
    openStage(get,1);
    assert.equal(get('sheetView').mode,'upload');
    assert.equal(get('mNext').disabled,true);
  }
});

test('Create the model starts with design setup and physical material before the sheet metal rule',()=>{
  assert.doesNotMatch(modeling,/<input(?![^>]*type="file")|<textarea|<select|id="m(?:Material|Nominal|Fields|Summary)"|mCalc|mPrior|New job/i);
  assert.match(modeling,/Reset checklist/i);
  assert.doesNotMatch(src,/Fusion_Sheet_Metal\.pdf/i);
  const get=worksheet();
  assert.equal(get('mStatus').textContent ?? '','');
  assert.equal(get('mHeading').textContent,'Create the model');
  assert.equal(get('mStage').textContent,'STAGE 01');
  assert.equal(get('mPrev').hidden,true);
  const [physical,rule]=openStage(get,0);
  assert.equal(physical.title,'Physical material');
  assert.deepEqual(ids(get).slice(0,physical.actions.length),[
    'design-new','design-part','design-type','design-create','design-units','design-save',...physicalIds
  ]);
  inOrder(physical.actions,[
    /File > New/i,/select.*part/i,/type.*sheet metal/i,/create new/i,/document settings.*units/i,/save.*revision/i,
    /modify.*physical material/i,/library.*Titan25T.*Favorites/i,/grade.*condition.*1018/i,
    /drag.*part name.*browser/i,/close/i
  ]);
  assert.doesNotMatch(physical.actions.join(' '),/\bbody\b|thickness/i);
  assert.equal(rule.title,'Create a sheet metal rule');
  assert.match(rule.actions[0],/sheet metal rules library/i);
  const ruleIds=ids(get).slice(physical.actions.length);
  const material=ruleIds.indexOf('rule-material');
  const thickness=ruleIds.indexOf('rule-thickness');
  assert.ok(material>=0 && material<thickness);
  assert.doesNotMatch(rule.actions.slice(0,material).join(' '),/thickness|enter.*material/i);
  assert.match(rule.actions[material],/Info.*Material.*exact name.*physical material/i);
  assert.match(rule.actions[thickness],/Info.*measured.*Thickness/i);
});

const grade1018='Steel, AISI 1018, Cold Drawn';
function calculate(get,grade=grade1018,t='0.250',length='5'){
  get('calcGrade').value=grade;
  get('calcGrade').onchange();
  get('calcThickness').value=t;
  get('calcThickness').oninput();
  get('calcLength').value=length;
  get('calcLength').oninput();
}

test('The rule calculator sits between steps 10 and 11 and fills steps 12 and 14 without checking an action',()=>{
  const get=worksheet(),[,rule,model]=openStage(get,0);
  assert.match(rule.html,/data-id="rule-thickness"[^>]*>.*?mNum">10<.*?id="radiusCalc".*?data-id="rule-gap"[^>]*>.*?mNum">11</s);
  assert.match(rule.actions[11],/^12In Fusion, set Info > Bend radius to the calculated inside radius above\./);
  assert.match(rule.html,/Sheet metal rule calculator/);
  assert.match(rule.actions[13],/^14In Fusion, set Unfold Method > K-factor to the K-factor shown above\./);
  assert.match(model.actions[24],/Bend radius from your sheet metal rule/);
  assert.equal(get('calcValues').hidden,true);
  calculate(get);
  assert.ok(get('ruleRadiusValue').classList.calcValue);
  assert.ok(get('ruleKValue').classList.calcValue);
  assert.equal(get('ruleRadiusValue').textContent,'0.328″');
  assert.equal(get('calcRadius').textContent,'0.328″');
  assert.equal(get('calcKLabel').textContent,'Estimated K-factor');
  assert.equal(get('calcK').textContent,'0.430');
  assert.equal(get('ruleKValue').textContent,'0.430');
  assert.equal(get('calcPunch').textContent,'88° standard gooseneck punch');
  assert.equal(get('calcDie').textContent,'Four-way die (1.970″ V up)');
  assert.equal(get('calcValues').hidden,false);
  assert.equal(get('calcError').hidden,true);
  assert.equal(get('mProgress').value,0);
});

test('Units convert both dimensions and retain the radius through navigation, reload and reset',()=>{
  const store=new Map(),get=worksheet(store);
  calculate(get);
  get('calcUnits').value='mm';
  get('calcUnits').onchange();
  assert.equal(get('calcThickness').value,'6.35');
  assert.equal(get('calcLength').value,'127');
  assert.equal(get('calcRadius').textContent,'8.3312 mm');
  assert.equal(get('ruleKValue').textContent,'0.430');
  openStage(get,1);
  openStage(get,0);
  assert.equal(get('ruleRadiusValue').textContent,'8.3312 mm');
  const again=worksheet(store);
  assert.equal(again('calcGrade').value,grade1018);
  assert.equal(again('calcUnits').value,'mm');
  assert.equal(again('ruleRadiusValue').textContent,'8.3312 mm');
  again('calcUnits').value='in';
  again('calcUnits').onchange();
  assert.equal(again('ruleRadiusValue').textContent,'0.328″');
  again('mNew').onclick();
  assert.equal(again('calcGrade').value,'');
  assert.equal(again('calcLength').value,'');
  assert.equal(worksheet(store)('calcValues').hidden,true);
});

test('Measured K-factors persist by setup through reload and checklist reset and can be removed',()=>{
  const store=new Map(),get=worksheet(store);
  calculate(get);
  const submit=()=>get('calcKForm').onsubmit({preventDefault(){}});
  get('calcKEdit').onclick();
  for(const value of ['0','.501','-0.4','0.4321','','4e-1']){
    get('calcKInput').value=value;
    submit();
    assert.equal(get('calcKError').hidden,false);
    assert.equal(get('calcKForm').hidden,false);
    assert.equal(get('ruleKValue').textContent,'0.430');
  }
  get('calcKInput').value='.418';
  submit();
  assert.equal(get('calcKLabel').textContent,'Measured K-factor');
  assert.equal(get('ruleKValue').textContent,'0.418');
  assert.equal(get('calcKForm').hidden,true);
  get('calcUnits').value='mm';
  get('calcUnits').onchange();
  const again=worksheet(store);
  assert.equal(again('calcK').textContent,'0.418');
  again('mNew').onclick();
  assert.equal(again('calcKEdit').hidden,true);
  calculate(again,'Cold-rolled steel (A1008)');
  assert.equal(again('ruleKValue').textContent,'0.430');
  calculate(again);
  assert.equal(again('ruleKValue').textContent,'0.418');
  again('calcKEdit').onclick();
  assert.equal(again('calcKInput').value,'0.418');
  again('calcKInput').value='0.399';
  again('calcKCancel').onclick();
  assert.equal(again('calcK').textContent,'0.418');
  again('calcKEdit').onclick();
  again('calcKClear').onclick();
  assert.equal(again('calcKLabel').textContent,'Estimated K-factor');
  assert.equal(worksheet(store)('ruleKValue').textContent,'0.430');
});

test('An in-progress K edit never transfers to a different setup or pretends to save without storage',()=>{
  const store=new Map(),get=worksheet(store);
  calculate(get);
  get('calcKEdit').onclick();
  get('calcKInput').value='.411';
  calculate(get,grade1018,'.125');
  assert.equal(get('calcKForm').hidden,true);
  assert.equal(get('calcKInput').value,'');
  get('calcKEdit').onclick();
  get('calcKInput').value='.421';
  store.set=()=>{throw new Error('Storage blocked')};
  get('calcKForm').onsubmit({preventDefault(){}});
  assert.match(get('calcKError').textContent,/could not save/);
  assert.equal(get('calcKLabel').textContent,'Estimated K-factor');
  assert.equal(get('calcK').textContent,'0.430');
});

test('Changing or clearing inputs removes both stale results and unsuitable tool recommendations',()=>{
  const get=worksheet();
  for(const [grade,t,length,issue] of [
    [grade1018,'.25','16',/estimated load/i],
    [grade1018,'.25','20',/machine limit/i],
    [grade1018,'.5','3',/no die/i],
    [grade1018,'.0359','5',/no compatible die/i],
    ['Aluminum 6061-T6','.125','5',/no radius estimate/i],
    [grade1018,'-1','5',/positive decimal/],
    [grade1018,'0','5',/positive decimal/],
    [grade1018,'.25','5 feet',/positive decimal/],
    [grade1018,'','5'],[grade1018,'.25',''],['','.25','5']
  ]){
    calculate(get);
    assert.equal(get('calcRadius').textContent,'0.328″');
    calculate(get,grade,t,length);
    assert.equal(get('calcValues').hidden,true);
    for(const field of ['calcRadius','calcPunch','calcDie','calcK'])assert.equal(get(field).textContent,'');
    assert.equal(get('calcKEdit').hidden,true);
    assert.equal(get('ruleRadiusValue').classList.calcValue,false);
    assert.equal(get('ruleKValue').classList.calcValue,false);
    assert.doesNotMatch(get('ruleKValue').textContent,/0\.430/);
    assert.doesNotMatch(get('ruleRadiusValue').textContent,/0\.328/);
    if(issue)assert.match(get('calcError').textContent,issue);
    else assert.equal(get('calcHelp').hidden,false);
  }
});

test('Calculator follows analysis for material, tool span, punch load and stainless precision',()=>{
  const get=worksheet();
  for(const [grade,t,width,punch,die,radius] of [
    ['Cold-rolled steel (A1008)',.125,15,'P2','D5','0.170″'],
    ['Cold-rolled steel (A1008)',.125,16,'P2','D1C','0.229″'],
    ['Cold-rolled steel (A1008)',.25,16,'P2','D1D','0.328″'],
    [grade1018,.3125,5,'P1','D1D','0.328″'],
    ['Stainless steel, 304 annealed',.125,5,'P2','D5','0.21504″']
  ]){
    calculate(get,grade,String(t),String(width));
    assert.ok(steps(get).includes('<option>'+grade+'</option>'));
    assert.equal(get('calcRadius').textContent,radius);
    assert.equal(get('ruleRadiusValue').textContent,radius);
    const stock=api.loadStock("#9=MATERIAL_DESIGNATION('"+grade+"',#4);");
    const part={...api.readPart(api.sampleText),t,width};
    for(const b of part.bends)b.r=parseFloat(radius);
    const [load]=api.planPart(part,stock,.41).loads.results;
    assert.equal(load.setup.punch,punch);
    assert.equal(load.setup.die,die);
    assert.equal(load.radius.status,'MATCH');
  }
});

test('Version 12 drops stock fields and stock checks without changing the Fusion checks',()=>{
  const previous='titan25t.modeling.v12';
  const prior=JSON.stringify({version:12,stage:0,resume:0,material:'<b>Old stock</b>',nominal:'0.125',
    checked:{'part-revision':true,'stock-material':true,'stock-nominal':true,'sketch-radius':true,
      'rule-material':true,'inspect-close':true,'cam-export':true}});
  const store=new Map([[previous,prior]]);
  const get=worksheet(store);
  assert.equal(get('mHeading').textContent,'Create the model');
  assert.deepEqual(checkedIds(get),['rule-material','inspect-close']);
  assert.equal(get('mProgress').value,3);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),['cam-export']);
  assert.deepEqual(JSON.parse(store.get(key)),{
    version:14,stage:3,camPartKey:1,camKey:JSON.stringify(['428925',grade1018,'0.2500000',false]),checked:{'rule-material':true,'inspect-close':true,'cam-export':true}
  });
  assert.equal(store.get(previous),prior);
  const again=worksheet(store);
  assert.equal(again('sheetView').mode,'upload');
  passAnalysis(again);
  openStage(again,3);
  assert.deepEqual(checkedIds(again),['cam-export']);
  assert.equal(again('mProgress').value,3);
});

test('Reset can be cancelled and only clears progress after confirmation',()=>{
  const store=new Map();
  let get=worksheet(store,message=>{
    assert.match(message,/checkmarks/i);
    assert.doesNotMatch(message,/material|thickness|stock/i);
    return false;
  });
  check(get,'design-new');
  get('mNext').onclick();
  const before=store.get(key);
  get('mNew').onclick();
  assert.equal(store.get(key),before);
  get=worksheet(store);
  assert.equal(get('mProgress').value,1);
  get('mNew').onclick();
  get=worksheet(store);
  assert.equal(get('mHeading').textContent,'Create the model');
  assert.equal(get('mProgress').value,0);
  assert.deepEqual(checkedIds(get),[]);
});

test('Checkmarks still work in the current tab with storage blocked',()=>{
  const get=worksheet(null);
  const id=ids(get)[0];
  check(get,id);
  get('mNext').onclick();
  assert.equal(get('mProgress').value,1);
  assert.match(get('mStatus').textContent,/unavailable/i);
  get('mPrev').onclick();
  assert.deepEqual(checkedIds(get),[id]);
  check(get,id,false);
  assert.equal(get('mProgress').value,0);
});

test('Create the model includes all openings before inspection and defers the flat pattern',()=>{
  const get=worksheet();
  const sections=openStage(get,0);
  const rendered=steps(get);
  assert.doesNotMatch(rendered,/<dl\b|mNotice|create flat pattern/i);
  assert.deepEqual(sections.map(s=>s.title),[
    'Physical material','Create a sheet metal rule','Model the sheet metal part','Inspect the sheet metal model'
  ]);
  const [,labels,build,inspect]=sections.map(s=>s.actions);
  inOrder(labels,[
    /rules library/i,/default rules/i,/copy/i,/shared rules/i,/edit/i,
    /name/i,/description/i,/info.*units/i,/info.*material/i,
    /thickness/i,/minimum gap/i,/bend radius/i,/unfold method.*type.*linear/i,/k[- ]factor/i,
    /bend relief.*shape/i,/width/i,/depth/i,/bend relief.*remnant/i,
    /2[- ]bend corner relief.*shape.*trim to bend/i,/3[- ]bend corner relief/i,
    /continue/i,/save/i,/close/i,/switch rule/i,/select from library/i,/shared rules/i,/\bOK\b/i
  ]);
  assert.doesNotMatch(labels.join(' '),/K[- ]factor.*stage 3/i);
  const remnant=labels.findIndex(action=>/remnant/i.test(action));
  assert.doesNotMatch(labels.slice(remnant,remnant+3).join(' '),/\b(size|placement)\b/i);
  assert.doesNotMatch(labels[remnant],/corner relief/i);
  assert.doesNotMatch(labels[remnant+1],/remnant|3[- ]bend/i);
  assert.doesNotMatch(labels[remnant+2],/remnant|2[- ]bend/i);
  assert.match(labels[remnant+2],/leave|skip|unchanged|do not change/i);
  assert.match(build.slice(0,6).join(' '),/create sketch.*finish sketch/i);
  assert.match(build.slice(6,13).join(' '),/flange.*new body/i);
  const wall=[
    /flange/i, /first.*icon.*type|type.*first.*icon/i, /edge.*edge flange/i,
    /edge 1.*full edge/i, /edges\s*\/\s*profiles.*1 selected/i, /extent type.*distance/i,
    /height/i, /angle/i, /height datum.*outer faces/i, /bend position.*inside/i, /flip/i, /bend radius/i,
    /bend override.*relief shape.*default/i, /2[- ]bend corner override.*relief shape/i,
    /3[- ]bend corner override.*relief shape.*default/i, /preview/i, /\bOK\b/i,
    /complete the new wall.*missing features.*holes, slots, and other cutouts/i,
    /repeat.*14\s*[–-]\s*31.*remaining wall/i
  ];
  wall.forEach((pattern,i)=>assert.match(build[i+13],pattern,'Build step '+(i+14)));
  assert.doesNotMatch(build.join(' '),/override rules/i);
  assert.match(build[26],/default\s*\(round\).*(select|choose|change|set).*trim to bend/i);
  assert.equal(build.length,32);
  assert.doesNotMatch(sections[2].html,/<details|how to (?:cut|create) a hole or slot/i);
  const inspection=[/inspect.*measure/i,/thickness/i,/outside dimension/i,/radius/i,/angle/i,/opening/i,/close.*measure/i,/save/i];
  inspection.forEach((pattern,i)=>assert.match(inspect[i],pattern,'Inspection step '+(i+1)));
});

test('The STEP export covers flat and folded parts above the drop zone',()=>{
  const get=worksheet();
  const sections=openStage(get,1);
  assert.equal(sections.length,1);
  const [section]=sections;
  assert.equal(section.title,'Export the STEP file');
  assert.match(section.html,/^<small>Autodesk Fusion · Design<\/small>/);
  assert.equal(section.actions.length,6);
  inOrder(section.actions,[/flat sheet.*folded/i,/File > Export/i,/name.*revision/i,/type.*STEP/i,/folder/i,/Export/i]);
  assert.match(modeling,/id="mSteps".*id="mSheetSlot"/s);
  assert.doesNotMatch(modeling+section.html,/<details|<summary|mExport/i);
  assert.doesNotMatch(text(section.html),/Create Bend|Punch-to-Material Clearance|Save each bend|Build the bend program|Create Drawing|Enter the measured thickness/i);
  assert.equal(get('mLive').hidden,false);
  assert.equal(get('mSteps').hidden,false);
});

test('Analyze Bends needs an accepted part even when all export steps have been checked',()=>{
  const store=new Map();
  const get=worksheet(store);
  get('mNext').onclick();
  const exportIds=ids(get);
  for(const id of exportIds)check(get,id);
  assert.equal(get('sheetView').mode,'upload');
  assert.equal(get('mNext').textContent,'Analyze Bends');
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,true);
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'upload');
  get.setAcceptedPart(true);
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'analysis');
  const reloaded=worksheet(store);
  assert.equal(reloaded('sheetView').mode,'upload');
  assert.deepEqual(checkedIds(reloaded),exportIds);
  assert.equal(reloaded('mNext').disabled,true);
  reloaded('mPrev').onclick();
  assert.equal(reloaded('mNext').disabled,false);
});

test('Both Generate stages and programming require a passing analysis, even when handlers run directly',()=>{
  const get=worksheet();
  const stages=get('mNav').children.slice(2);
  function locked(){
    const before=get('mStage').textContent;
    for(const button of stages){
      assert.equal(button.disabled,true);
      button.onclick();
      assert.equal(get('mStage').textContent,before);
    }
  }
  locked();
  openStage(get,1);
  get.setAcceptedPart(true);
  locked();
  assert.equal(get.analysisCalls,0);
  get.setAcceptedPart(true,false);
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'analysis');
  assert.equal(get.analysisCalls,1);
  assert.equal(get('mNext').textContent,stageNames[2]);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,true);
  locked();
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'analysis');
  passAnalysis(get);
  for(const button of stages)assert.equal(button.disabled,false);
  get('mPrev').onclick();
  get.setAcceptedPart(false);
  locked();
  get.setAcceptedPart(true);
  locked();
});

test('Removing or replacing the STEP locks the instructions and Titan program',()=>{
  for(const stage of [2,3,4])for(const replacement of ['failed','removed']){
    const get=worksheet();
    passAnalysis(get);
    openStage(get,stage);
    assert.equal(get('mHeading').textContent,stageNames[stage]);
    openStage(get,1);
    assert.equal(get('sheetView').mode,'upload');
    get.setAcceptedPart(replacement==='failed',false);
    for(const b of get('mNav').children.slice(2))assert.equal(b.disabled,true);
    get('mNext').onclick();
    assert.equal(get('sheetView').mode,replacement==='failed'?'analysis':'upload');
    assert.equal(get('mStage').textContent,stageLabel(1));
    for(const b of get('mNav').children.slice(2))assert.equal(b.disabled,true);
    assert.doesNotMatch(steps(get),/cam-export/);
  }
});

test('Analyze Bends opens results and Back restores the upload button',()=>{
  const store=new Map();
  const get=worksheet(store);
  check(get,'design-new');
  get('mNext').onclick();
  assert.equal(get('sheetView').mode,'upload');
  assert.deepEqual(checkedIds(get),[]);
  get.setAcceptedPart(true);
  get('mNext').onclick();
  assert.equal(get('mHeading').textContent,stageNames[1]);
  assert.equal(get('mStage').textContent,stageLabel(1));
  assert.equal(get('sheetView').mode,'analysis');
  assert.equal(get('mSteps').hidden,true);
  assert.equal(get('mLive').hidden,false);
  assert.match(get('mPrev').textContent,/STEP file/i);
  assert.equal(get('mNext').disabled,false);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').textContent,stageNames[2]);
  assert.equal(get('mProgress').value,1);
  get('mNext').onclick();
  assert.equal(get('mHeading').textContent,stageNames[2]);
  assert.equal(get('sheetView').mode,'pack');
  assert.equal(get('mNext').textContent,stageNames[3]);
  assert.equal(get('mNext').hidden,false);
  assert.deepEqual(ids(get),[]);
  const reloaded=worksheet(store);
  assert.equal(reloaded('sheetView').mode,'upload');
  assert.equal(reloaded('mNext').disabled,true);
  get('mPrev').onclick();
  assert.equal(get('mHeading').textContent,stageNames[1]);
  assert.equal(get('sheetView').mode,'analysis');
  get('mPrev').onclick();
  assert.equal(get('sheetView').mode,'upload');
  assert.equal(get('mStage').textContent,stageLabel(1));
  assert.equal(get('mSteps').hidden,false);
  assert.equal(get('mNext').textContent,'Analyze Bends');
  assert.equal(get('mNext').disabled,false);
  get('mPrev').onclick();
  assert.equal(get('sheetView').mode,'hidden');
  assert.deepEqual(checkedIds(get),['design-new']);
});

test('Legacy bookmarks never interrupt an active stage or hide its progress',()=>{
  const get=worksheet();
  check(get,'inspect-close');
  passAnalysis(get);
  for(const [i,mode] of ['hidden','upload','pack','hidden','hidden'].entries()){
    openStage(get,i);
    for(const hash of ['#bend-sheet','','#other','#modeling']){
      get.navigate(hash);
      assert.equal(get('modeling').hidden,false);
      assert.equal(get('sheetView').mode,mode);
      assert.equal(get('mHeading').textContent,stageNames[i]);
      assert.equal(get('mProgress').value,1);
    }
  }
  openStage(get,1);
  get.setAcceptedPart(true);
  get('mNext').onclick();
  get.navigate('#bend-sheet');
  assert.equal(get('sheetView').mode,'analysis');
  get.navigate('#modeling');
  assert.equal(get('sheetView').mode,'analysis');
  openStage(get,1);
  assert.equal(get('sheetView').mode,'upload');
  assert.equal(get('mNext').disabled,false);
  get.navigate('#bend-sheet');
  get.setAcceptedPart(false);
  get.navigate('#modeling');
  assert.equal(get('sheetView').mode,'upload');
  assert.equal(get('mStage').textContent,stageLabel(1));
  assert.equal(get('mNext').disabled,true);
});

test('Cutting instructions group the flat pattern, setup, 2D Profile and G-code export in order',()=>{
  const get=worksheet();
  passAnalysis(get);
  const sections=openStage(get,3);
  assert.deepEqual(sections.map(s=>s.title),['Create the flat pattern','CAM Setup','Stock layout',
    'Speeds & feeds','CAM programming','Simulate operation','Post-process the G-code']);
  assert.deepEqual(sections.map(s=>s.actions.length),[5,13,13,21,21,12,11]);
  const [flat,setup,layout,preset,profile,simulate,post]=sections;
  assert.match(setup.actions.at(-1),/13Confirm that .Y/);
  assert.match(layout.actions[0],/01On the Stock tab/);
  assert.match(profile.actions[0],/^01Choose Fabrication > Cutting > 2D Profile/);
  assert.match(profile.actions.at(-1),/21Click OK/);
  assert.ok(!ids(get).includes('cam-current'));
  assert.match(simulate.actions[0],/01Select the cutting setup/);
  inOrder(preset.actions,[/manage.*tool library/i,/editable library/i,/428925.*Edit tool/i,/kerf width.*0.058/i,
    /Cutting data/,/Add preset/,/1018.*0.250.*428925.*45 A/,/Stock material association/i,/Machine uses feeds/i,
    /cutting feedrate.*48 in\/min/i,/lead-in feedrate.*48 in\/min/i,/lead-out feedrate.*48 in\/min/i,
    /Cut height.*0.060 in/,/Pierce height.*0.150 in/,/45 in Cut power/,/45 in Pierce power/,/Pierce time.*0.60 s/,
    /Pressure.*Automatic/,/Assist gas.*Air/,/Accept/,/Close/]);
  assert.match(layout.actions[4],/0.250 in/);
  assert.match(post.actions[5],/0.60 s/);
  assert.match(post.actions[6],/0.150 in/);
  assert.match(post.actions[7],/0.060 in/);
  assert.doesNotMatch(steps(get),/\{\w+\}|find the row|enter the cut chart/i);
  assert.deepEqual(ids(get).slice(0,flat.actions.length),['flat-start','flat-face','flat-ok','flat-exit','flat-save']);
  inOrder(flat.actions,[/create flat pattern/i,/stationary.*face|face.*stationary/i,/\bOK\b/i,/finish flat pattern/i,/save/i]);
  assert.doesNotMatch(steps(get),/<details|<summary|mNotice/i);
  assert.doesNotMatch(get('mCaption').textContent+' '+text(steps(get)),/finalize the model|finalized in stage 3|flat pattern.*in stage 3|BendControl|STEP files|downloads|post library|\.cps/i);
  inOrder([...setup.actions,...layout.actions],[/manufacture/i,/models/i,/flat pattern/i,/new setup/i,/crossfire pro/i,/cutting/i,
    /orientation/i,/z axis/i,/x axis/i,/fixed size box/i,/width/i,/depth/i,/thickness/i,/stock box point/i,/lower.left/i]);
  inOrder([...profile.actions,...simulate.actions],[/2D Profile/i,/kerf/i,/1018.*preset/i,/feedrate/i,/contour selections/i,/hole.*slot/i,/perimeter/i,
    /compensation/i,/keep nozzle down/i,/lead.out/i,/simulate/i,/exit simulation/i]);
  assert.deepEqual(ids(get).slice(-post.actions.length),['cam-post-setup','cam-process','cam-ihs','cam-thc',
    'cam-springback','cam-delay','cam-pierce','cam-cut','cam-retract','cam-operations','cam-export']);
  inOrder(post.actions,[/simulated setup/i,/post process/i,/IHS/i,/THC/i,/springback/i,/pierce delay/i,
    /pierce height/i,/cut height/i,/retract height/i,/operations/i,/click post.*g-code.*\.nc/i]);
});

test('Speeds & feeds presents just four selectors with the recommendation in the tool name',()=>{
  const get=worksheet();
  passAnalysis(get);
  const [,,,preset]=openStage(get,3);
  const panel=preset.html.split('<label class="mCheck">')[0];
  assert.deepEqual(Array.from(panel.matchAll(/<label for="(\w+)">([^<]+)<\/label><select id="\1"/g),
    ([,id,name])=>[id,name]),[
    ['camMachine','Machine'],['camMaterial','Material'],['camCutter','Plasma cutter'],['camTool','Tool']
  ]);
  assert.match(panel,/Langmuir CrossFire PRO.*Steel, AISI 1018, Cold Drawn.*Hypertherm Powermax45 XP/);
  assert.match(panel,/<option value="428925" selected>428925 · Mechanized \(Recommended\)<\/option>/);
  assert.equal(panel.match(/Recommended/g).length,1);
  assert.doesNotMatch(panel,/<(?:a|button|p|dl)\b|chart|scrap|adapter|assumed/i);
  assert.doesNotMatch(preset.html,/camNote|FireControl v1\.6/);
});

test('Cutting steps highlight each preset field, including tool and material, and leave commands unmarked',()=>{
  const get=worksheet();
  passAnalysis(get);
  const [,,layout,preset,profile,,post]=openStage(get,3);
  const values=section=>Array.from(section.html.matchAll(/<strong class="calcValue">([^<]+)<\/strong>/g),m=>m[1]);
  assert.deepEqual(values(layout),['0.250 in']);
  const toolAndPreset=['428925 cartridge','0.058 in',grade1018,'0.250″','428925','45 A'];
  assert.deepEqual(values(preset),[...toolAndPreset,'Low-Carbon Steel','Machine uses feeds','48 in/min','48 in/min','48 in/min',
    '0.060 in','0.150 in','45','45','0.60 s','Automatic','Air']);
  assert.deepEqual(values(profile),[...toolAndPreset,'Machine uses feeds','48 in/min']);
  assert.deepEqual(values(post),['0.60 s','0.150 in','0.060 in']);
});

test('The preset name keeps the physical grade while stock association follows the Fusion setup',()=>{
  const get=worksheet();
  passAnalysis(get);
  for(const [family,grade,example] of [
    ['mild',grade1018,'Low-Carbon Steel'],['stainless','304 annealed','Stainless Steel'],['al6061','6061-T6','Aluminum']
  ]){
    get.stock={family,grade,t:.25};
    const [,,,preset]=openStage(get,3);
    assert.ok(preset.actions[6].includes(grade));
    const association=preset.actions[7];
    assert.match(association,/08In Stock material association.*Setup > Stock > Stock Material.*Leave the association blank/);
    assert.ok(association.includes('for example, '+example));
    assert.ok(!association.includes(grade));
  }
});

test('The consumable switch refreshes every preset, programming and post value, preserving setup progress',()=>{
  const store=new Map(),get=worksheet(store);
  passAnalysis(get);openStage(get,3);
  assert.match(steps(get),/value="428925" selected/);
  assert.match(steps(get),/428925 · Mechanized \(Recommended\)/);
  for(const id of ['cam-flat','cam-origin','preset-kerf','cam-kerf','cam-select-preset','cam-play','cam-export'])check(get,id);
  get('camTool').onchange({target:{value:'220941'}});
  assert.deepEqual(checkedIds(get),['cam-flat','cam-origin']);
  assert.equal(steps(get).match(/<strong class="calcValue">220941 shielded nozzle<\/strong>/g).length,2);
  assert.equal(steps(get).match(/<strong class="calcValue">220941<\/strong>/g).length,2);
  assert.match(steps(get),/428925 · Mechanized \(Recommended\)/);
  assert.doesNotMatch(steps(get),/220817 shield|HYP172110/);
  assert.equal((steps(get).match(/0\.061 in/g)||[]).length,2);
  assert.doesNotMatch(steps(get),/0\.058 in|428928|220818/);
  check(get,'preset-edit');
  const again=worksheet(store);
  passAnalysis(again);openStage(again,3);
  assert.match(steps(again),/value="220941" selected/);
  assert.deepEqual(checkedIds(again),['cam-flat','cam-origin','preset-edit']);
  again.stock={family:'al6061',grade:'Aluminum 6061-T6',t:.125};
  openStage(again,3);
  assert.match(steps(again),/170 in\/min/);
  assert.doesNotMatch(steps(again),/48 in\/min|0\.061 in|1018/);
  assert.deepEqual(checkedIds(again),['cam-flat','cam-origin']);
  again('mNew').onclick();
  openStage(again,3);
  assert.match(steps(again),/value="428925" selected/);
});

test('A replacement part of the same stock requires a fresh program and simulation',()=>{
  const get=worksheet();
  passAnalysis(get);openStage(get,3);
  for(const id of ['flat-ok','cam-origin','preset-edit','cam-profile','cam-save','cam-export'])check(get,id);
  get.stock={...get.stock};
  get.partKey++;
  passAnalysis(get);openStage(get,3);
  assert.deepEqual(checkedIds(get),['preset-edit']);
});

test('Invalid stored tool identifiers cannot change the default cartridge kerf',()=>{
  for(const camTool of [428925, ['428925'], 'toString', '428928']){
    const get=worksheet(new Map([[key,JSON.stringify({version:14,stage:1,camTool})]]));
    passAnalysis(get);openStage(get,3);
    assert.match(steps(get),/value="428925" selected/);
    assert.match(steps(get),/0\.058 in/);
  }
});

test('A missing grade needs confirmation for this STEP and unsupported stock never shows a prior preset',()=>{
  const get=worksheet();
  passAnalysis(get);openStage(get,3);
  get.stock={...api.loadStock(''),t:.12};
  openStage(get,3);
  assert.match(steps(get),/Confirm material/);
  assert.match(steps(get),/<option value="stock">CRS · A1008/);
  assert.match(steps(get),/id="camTool" disabled/);
  assert.doesNotMatch(steps(get),/48 in\/min|cam-export|cam-delay/);
  get('camMaterial').onchange({target:{value:'stock'}});
  assert.match(steps(get),/107\.3 in\/min/);
  assert.doesNotMatch(steps(get),/Confirm material|Estimated between|camConfirm/);
  assert.match(steps(get),/cam-export/);
  assert.ok(get.stock.assumed,'Confirmation does not mutate the bend inputs');
  get.stock={...get.stock};
  openStage(get,3);
  assert.match(steps(get),/Confirm material/);
  assert.match(steps(get),/<option value="stock">CRS · A1008/);
  assert.match(steps(get),/id="camTool" disabled/);
  get.stock={t:.5,family:'al6061',grade:'<img src=x onerror=boom>'};
  openStage(get,3);
  assert.match(steps(get),/edge start/i);
  assert.doesNotMatch(steps(get),/<img|cam-export|in\/min/);
  get.stock={t:2/25.4,family:'al6061',grade:'6061-T6'};
  openStage(get,3);
  assert.match(steps(get),/calculated feed of <strong class="calcValue">310\.6 in\/min<\/strong>.*300 in\/min/);
  assert.doesNotMatch(steps(get),/cam-export|preset-feed/);
  get.stock={t:.25,family:'mild',grade:'CRS <b>stock</b> & *extra*'};
  openStage(get,3);
  assert.doesNotMatch(steps(get),/<b>stock/);
  assert.equal(steps(get).match(/<strong class="calcValue">CRS &lt;b&gt;stock&lt;\/b&gt; &amp; \*extra\*<\/strong>/g).length,2);
});

test('A radius discrepancy appears before the first flat pattern action without adding a checkbox',()=>{
  const get=worksheet();
  passAnalysis(get);
  const [flat]=openStage(get,3);
  get.radiusNotice='<p class="mNotice">Radius discrepancy</p>';
  const [flagged]=openStage(get,3);
  assert.match(flagged.html,/Radius discrepancy.*data-id="flat-start"/s);
  assert.deepEqual(flagged.actions,flat.actions);
  assert.equal(flagged.html.replace(get.radiusNotice,''),flat.html);
});

test('Five stages have independent progress and restart each checklist section at 01',()=>{
  const store=new Map();
  const get=worksheet(store);
  const nav=get('mNav').children;
  assert.deepEqual(nav.map(b=>text(b.innerHTML.split('</i>')[1])),stageNames);
  passAnalysis(get);
  const all=new Set();
  for(const [i,name] of stageNames.entries()){
    const sections=openStage(get,i);
    const rendered=steps(get);
    assert.equal(get('mHeading').textContent,name);
    assert.equal(get('mStage').textContent,stageLabel(i));
    assert.equal(get('mPrev').hidden,i===0);
    const live=i===1 || i===2;
    assert.equal(get('mLive').hidden,!live);
    assert.equal(get('mSteps').hidden,i===2);
    assert.doesNotMatch(get('mCaption').textContent+' '+text(rendered),/Part & stock|material ID|stage [56]|Identify the part and stock|finalize the model|view reference/i);
    assert.doesNotMatch(rendered,/data-id="(?:part|stock|sketch)-/i);
    assert.doesNotMatch(rendered,/undefined|\*|job record|stock record|At the bench|Notes for this stage|five fields|<textarea/i);
    if(i!==0)assert.doesNotMatch(rendered,/calculator|<input(?! type="checkbox")/i);
    if(i===3)assert.equal((rendered.match(/<select/g)||[]).length,4);
    else if(i!==0)assert.doesNotMatch(rendered,/<select/i);
    if(i===2){
      assert.deepEqual(ids(get),[]);
      assert.doesNotMatch(nav[i].innerHTML,/<small>/);
      assert.equal(get('mProgress').value,all.size);
      continue;
    }
    assert.equal(get('sheetView').mode,i===1?'upload':'hidden');
    assert.match(rendered,/^<h2><small>[^<]+<\/small>[^<]+<\/h2>/);
    let count=0;
    for(const {html,title,actions} of sections){
      const numbers=Array.from(html.matchAll(/class="mNum">(\d+)</g),m=>m[1]);
      assert.ok(numbers.length>0,name+' / '+title);
      assert.equal(actions.length,numbers.length,title);
      assert.deepEqual(numbers,numbers.map((_,j)=>String(j+1).padStart(2,'0')),title);
      count+=numbers.length;
    }
    assert.equal(ids(get).length,count);
    assert.equal((rendered.match(/<input type="checkbox"/g)||[]).length,count);
    for(const id of ids(get)){
      assert.match(id,/^[a-z][a-z0-9-]*$/);
      assert.ok(!all.has(id),'Duplicate action '+id);
      all.add(id);
      check(get,id);
    }
    assert.equal(nav[i].querySelector('small').textContent,count+'/'+count);
    assert.equal(get('mProgress').value,all.size);
  }
  assert.equal(get('mProgress').max,all.size);
  assert.equal(get('mCount').textContent,all.size+' of '+all.size+' steps');
  const again=worksheet(store);
  const persisted=new Set([...all].filter(id=>!id.startsWith('titan-')));
  assert.equal(again('mProgress').value,persisted.size);
  assert.deepEqual(new Set(Object.keys(JSON.parse(store.get(key)).checked)),persisted);
});

test('G-code export leads to Titan programming and Previous returns through cutting to the shop pack',()=>{
  const get=worksheet();
  passAnalysis(get);
  openStage(get,3);
  assert.equal(ids(get).at(-1),'cam-export');
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').textContent,stageNames[4]);
  get('mNext').onclick();
  assert.equal(get('mHeading').textContent,stageNames[4]);
  assert.equal(get('mNext').hidden,true);
  assert.equal(get('mNext').textContent,'');
  get('mPrev').onclick();
  assert.equal(get('mHeading').textContent,stageNames[3]);
  get('mPrev').onclick();
  assert.equal(get('mHeading').textContent,stageNames[2]);
  openStage(get,0);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').textContent,stageNames[1]);
});

test('Titan programming uses distinct records, one datum check and the actual bracket moves',()=>{
  const get=worksheet();
  passAnalysis(get);
  const [start,first,second,build,review]=openStage(get,4);
  inOrder(start.actions,[/RUN.*NEW/,/pencil.*enclosure_bracket_5/,/homed.*X zero.*die centerline.*R zero.*top of that finger.*top face of the installed die/]);
  assert.equal(start.actions.length,3);
  assert.equal(steps(get).match(/homed/g).length,1);
  for(const [section,id,x,extra] of [[first,'B1','2.980″','0.000″'],[second,'B2','4.340″','0.634″']]){
    assert.equal(section.title,'Program '+id);
    for(const value of ['enclosure_bracket_5 '+id,'88° standard gooseneck punch','Four-way die (1.970″ V up)',
        'Four-way die holder','Steel, AISI 1018, Cold Drawn','90.0°','3.0°','UNDERBENT',
        '0.250″',extra,'5.000″','BACKGAUGE FINGER LOWER EDGE',x,'0.500″','50 IPM']){
      assert.ok(section.html.includes('<strong class="calcValue">'+value+'</strong>'),value);
    }
    inOrder(section.actions,[/NEW BEND MOVE/,/pencil/,/Punch/,/Die/,/Material Type/,/Desired Bend Angle/,
      /3\.0°.*Angle Compensation/,/direction.*UNDERBENT/,/Clearance/,/Retract/,/Thickness/,/Width/,
      /Override.*off/,/Add Backgauge Move.*on/,/Reference Edge Stop/,/X Position/,/R Position/,
      /Jog Speed.*50 IPM/,/Tonnage/,/travel.*warnings/,/SAVE/]);
  }
  inOrder(build.actions,[/RUN.*enclosure_bracket_5/,/ADD BEND/,/enclosure_bracket_5 B1/,/ADD BEND/,/ADD BEND/,/enclosure_bracket_5 B2/,/ADD BEND/]);
  assert.match(text(review.html),/B190\.0°2\.980″0\.500″50 IPMB290\.0°4\.340″0\.500″50 IPM/);
  inOrder(review.actions,[/Compare/,/SAVE/,/first bend.*B1/,/PROGRAM BEND.*without starting motion/]);
  assert.doesNotMatch(steps(get),/\b(?:UB|OB)\b|3%|LOOP|REPEAT|undefined/);
});

test('Controller order follows the plan, including repeated gauge positions and escaped job names',()=>{
  const get=worksheet();
  const [one,two]=plan.rows;
  get.program=api.titanProgram({...plan,rows:[two,{...one,program:two.program,move:two.move,finger:null}]},'A <tag> & *B* {x}.StP');
  passAnalysis(get);
  const [start,a,b,build,review]=openStage(get,4);
  assert.match(start.html,/A &lt;tag&gt; &amp; \*B\* \{x\}/);
  assert.doesNotMatch(steps(get),/<tag>|\.StP/);
  assert.deepEqual([a.title,b.title],['Program B2','Program B1']);
  assert.match(text(b.html),/X Position to 4\.340″/);
  inOrder(build.actions,[/Select .* B2/,/Select .* B1/]);
  assert.match(text(review.html),/first bend.* B2/);
});

test('Titan checks persist within one plan only and a single bend uses SINGLE BEND',()=>{
  const store=new Map(),get=worksheet(store);
  passAnalysis(get);
  openStage(get,4);
  check(get,'titan-datum');
  check(get,'titan-b2-save');
  openStage(get,3);
  openStage(get,4);
  assert.deepEqual(checkedIds(get),['titan-datum','titan-b2-save']);
  assert.doesNotMatch(store.get(key),/titan-datum|titan-b2-save|enclosure_bracket_5/);
  const again=worksheet(store);
  assert.equal(again('mStage').textContent,stageLabel(1));
  assert.equal(again('mNav').children[4].disabled,true);
  openStage(get,1);
  get.setAcceptedPart(false);
  assert.equal(get('mProgress').value,0);
  assert.equal(get('mNav').children[4].querySelector('small').textContent,'');
  const bend={...get.program.bends[0],compensation:'0.0°',direction:'',grade:'CRS · A1008'};
  get.program={...get.program,assumed:true,bends:[bend]};
  passAnalysis(get);
  openStage(get,4);
  assert.deepEqual(checkedIds(get),[]);
  assert.match(text(steps(get)),/omitted the grade.*CRS · A1008.*0\.0°.*SINGLE BEND/);
  assert.doesNotMatch(steps(get),/B2|UNDERBENT|PROGRAM BEND/);
  check(get,'titan-datum');
  get('mNew').onclick();
  openStage(get,4);
  assert.deepEqual(checkedIds(get),[]);
});

// Migration uses one-based positions across the whole stage, independent of displayed numbers.
const range=(start,end)=>Array.from({length:end-start+1},(_,i)=>start+i);
// No old check confirms the new cutouts step (53) or flat pattern steps (61–67).
const inspections=range(54,60);
const buildGroups=[range(22,27),range(28,34),[...range(35,38),...range(40,46),50,51,52],inspections];
// Discard the three former Physical Material checks while retaining all seven inspections.
const inspectionSteps=[[],[],[],...inspections.map(n=>[n])];
const priorBuild=[...range(1,16),19,22,20,21,17,23,24,null,null,25,...range(29,31)]
  .map(n=>n===null?[]:[21+n]).concat(inspectionSteps);
// Old Shape and Size checks cannot confirm Trim to Bend. Old step 19 covered two settings.
const priorRules=[...range(1,16).map(n=>[n]),[],[],[17,19],[20],[21]];
const oldFusion={
  4:[[1],[2],[3,4],[5],[21],...buildGroups],
  5:[[1],[2],[3],[4,5,7,8],[9],[10],[11],[13],[14,15,16],[],[20],[21],...buildGroups],
  6:[...priorRules,...buildGroups],
  7:[...priorRules,...priorBuild],
  8:[...range(1,21).map(n=>[n]),...priorBuild],
  9:[...range(1,52).map(n=>[n]),...inspectionSteps],
  10:[...range(1,52),...inspections].map(n=>[n]),
  11:range(1,60).map(n=>[n])
};
// One old check may cover several actions, e.g. creating a design and setting its units.
const fusionGroups=[
  'design-new design-part design-type design-create design-units design-save',
  'rule-library','rule-defaults rule-copy','rule-shared rule-edit',
  'rule-name','rule-description','rule-units','rule-material','rule-thickness','rule-gap',
  'rule-radius','rule-linear','rule-k','rule-relief','rule-width','rule-depth',
  'rule-remnant','rule-trim','rule-three','rule-continue rule-save rule-close',
  'rule-component rule-switch rule-source rule-reopen rule-select rule-apply',
  'base-component','base-sketch','base-plane','base-outline','base-size','base-finish',
  'base-flange','base-type','base-profile','base-orientation','base-operation','base-ok','base-body',
  'wall-flange','wall-type','wall-edge','wall-width','wall-count','wall-extent','wall-height',
  'wall-angle','wall-datum','wall-position','wall-flip','wall-radius','wall-relief','wall-corner',
  'wall-three','wall-preview','wall-ok','wall-repeat','model-openings',
  'inspect-open','inspect-thickness','inspect-size','inspect-radius','inspect-angle',
  'inspect-close','inspect-save'
].map(group=>group.split(' '));
for(const [version,mapping] of Object.entries(oldFusion)){
  test('Version '+version+' migrates each Fusion check to the corresponding retained steps',()=>{
    const oldKey='titan25t.modeling.v'+version;
    for(const [j,expected] of mapping.entries()){
      const prior=JSON.stringify({version:Number(version),stage:1,material:'A1008',nominal:'0.125',
        checked:{['1-'+j]:true,'0-4':true}});
      const store=legacyStore({version:3,stage:0,material:'Other',checked:{}});
      store.set(oldKey,prior);
      const get=worksheet(store);
      const expectedIds=expected.flatMap(n=>fusionGroups[n-1]);
      assert.deepEqual(checkedIds(get),expectedIds,'Old Fusion position '+(j+1));
      assert.equal(get('mProgress').value,expectedIds.length);
      get('mNext').onclick();
      const saved=JSON.parse(store.get(key));
      assert.equal(saved.version,14);
      assert.deepEqual(Object.keys(saved.checked).sort(),expectedIds.sort());
      assert.equal(worksheet(store)('mProgress').value,expectedIds.length);
      assert.equal(store.get(oldKey),prior);
    }
  });
}

test('A completed version 10 Fusion stage leaves the new material and openings actions unchecked',()=>{
  const checked=Object.fromEntries(range(0,58).map(i=>['1-'+i,true]));
  const store=new Map([['titan25t.modeling.v10',JSON.stringify({version:10,stage:1,checked})]]);
  const get=worksheet(store);
  const done=new Set(checkedIds(get));
  const remaining=ids(get).filter(id=>!done.has(id));
  assert.deepEqual(remaining,[...physicalIds,'model-openings','inspect-openings']);
  for(const id of remaining)check(get,id);
  assert.equal(worksheet(store)('mProgress').value,ids(get).length);
});

for(const [version,mapping] of [[11,[0,0,1,1,2,3]],[12,[0,0,1,1,2,3]],[13,[0,1,1,2,3]]]){
  test('Version '+version+' restores the active stage or the stage that opened Reference',()=>{
    const previous='titan25t.modeling.v'+version;
    const restore=state=>worksheet(new Map([[previous,JSON.stringify({version,...state})]]));
    const reference=mapping.length;
    for(const [oldStage,newStage] of mapping.entries()){
      for(const state of [{stage:oldStage},{stage:reference,resume:oldStage}]){
        const get=restore(state);
        const accessibleStage=Math.min(newStage,1);
        assert.equal(get('mHeading').textContent,stageNames[accessibleStage]);
        assert.equal(get('mStage').textContent,stageLabel(accessibleStage));
      }
    }
    assert.equal(restore({stage:reference})('mHeading').textContent,stageNames[0]);
  });
}

test('Version 13 keeps model, flat pattern and CAM progress while retiring manual analysis and pack checks',()=>{
  const previous='titan25t.modeling.v13';
  const prior=JSON.stringify({version:13,stage:2,resume:2,
    checked:{'inspect-close':true,'load-material':true,'trial-load':true,'final-k':true,'flat-ok':true,
      'drawing-start':true,'print-copy':true,'program-save':true,'cam-profile':true,'cam-export':false}});
  const store=new Map([[previous,prior]]);
  const get=worksheet(store);
  assert.equal(get('mHeading').textContent,stageNames[1]);
  assert.deepEqual(checkedIds(get),[]);
  openStage(get,0);
  assert.deepEqual(checkedIds(get),['inspect-close']);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),['flat-ok','cam-profile']);
  assert.equal(get('mProgress').value,3);
  assert.deepEqual(JSON.parse(store.get(key)),{
    version:14,stage:3,camPartKey:1,camKey:JSON.stringify(['428925',grade1018,'0.2500000',false]),checked:{'inspect-close':true,'flat-ok':true,'cam-profile':true}
  });
  assert.equal(store.get(previous),prior);
});

test('Version 14 independently saves model, flat pattern and CAM checkboxes across the analysis and pack views',()=>{
  const store=new Map();
  let get=worksheet(store);
  check(get,'wall-repeat');
  passAnalysis(get);
  openStage(get,3);
  check(get,'flat-start');
  check(get,'cam-export');
  openStage(get,2);
  get=worksheet(store);
  assert.equal(get('sheetView').mode,'upload');
  assert.equal(get('mProgress').value,3);
  openStage(get,0);
  assert.deepEqual(checkedIds(get),['wall-repeat']);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),['flat-start','cam-export']);
  check(get,'flat-start',false);
  get=worksheet(store);
  assert.equal(get('sheetView').mode,'upload');
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),['cam-export']);
  assert.equal(get('mProgress').value,2);
});

test('Version 14 drops retired cutting checks while keeping progress in the merged sections',()=>{
  const kept=['flat-save','cam-orientation','cam-origin','cam-selection','cam-simulate','cam-process','cam-ihs'];
  const retired=['cam-design','cut-radius','cut-k','flat-overlap','flat-compare','flat-features','flat-relief',
    'cam-post-download','cam-post-library','cam-post-local','cam-post-import','cam-post-open',
    'cam-current','cam-post','cam-name','cam-folder','cam-local','cam-extension','cam-units'];
  const checked=Object.fromEntries([...kept,...retired].map(id=>[id,true]));
  const store=new Map([[key,JSON.stringify({version:14,stage:3,checked})]]);
  const get=worksheet(store);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),kept);
  assert.equal(get('mProgress').value,kept.length);
  assert.deepEqual(new Set(Object.keys(JSON.parse(store.get(key)).checked)),new Set(kept));
});

test('Earlier flat pattern checks move to the start of cutting instructions',()=>{
  const checked=Object.fromEntries(range(60,66).map(i=>['1-'+i,true]));
  const store=new Map([['titan25t.modeling.v11',JSON.stringify({version:11,stage:1,checked})]]);
  const get=worksheet(store);
  assert.deepEqual(checkedIds(get),[]);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(checkedIds(get),['flat-start','flat-face','flat-ok','flat-exit']);
  assert.equal(get('mProgress').value,4);
});

test('Old review, controller and drawing checks do not complete model or cutting steps',()=>{
  const prior={version:11,stage:3,checked:{'3-2':true,'4-4':true,'4-9':true,'5-0':true,'5-4':true}};
  const store=new Map([['titan25t.modeling.v11',JSON.stringify(prior)]]);
  const get=worksheet(store);
  assert.equal(get('mHeading').textContent,stageNames[1]);
  assert.equal(get('mProgress').value,0);
  passAnalysis(get);
  openStage(get,3);
  assert.deepEqual(JSON.parse(store.get(key)).checked,{});
});

test('Version 3 migration retains workflow progress without copying retired fields',()=>{
  const store=legacyStore({version:3,stage:6,resume:4,checked:{'1-0':true,'3-2':true,'6-0':true},
    material:'A1008',nominal:'0.125',name:'Old job',range:'0.119–0.121',thickness:'0.120',die:'1.378',notes:{1:'Old notes'}});
  const backup=store.get(legacyKey);
  const get=worksheet(store);
  const expected=fusionGroups[0];
  assert.equal(get('mProgress').value,expected.length);
  assert.equal(get('sheetView').mode,'upload');
  openStage(get,0);
  assert.deepEqual(JSON.parse(store.get(key)),{
    version:14,stage:0,checked:Object.fromEntries(expected.map(id=>[id,true]))
  });
  assert.equal(store.get(legacyKey),backup);
  assert.equal(worksheet(store)('mProgress').value,expected.length);
  get('mNew').onclick();
  const reset=worksheet(store);
  assert.equal(reset('mProgress').value,0);
  assert.equal(reset('mHeading').textContent,'Create the model');
  assert.equal(store.get(legacyKey),backup);
});

test('Original worksheets drop obsolete stock and STEP import progress',()=>{
  const store=legacyStore({stage:0,checked:{'0-0':true,'0-4':true,'0-8':true,'2-1':true},
    notes:{0:'Bracket'},name:'A',thickness:'0.120',die:'1.378'});
  const get=worksheet(store);
  assert.equal(get('mHeading').textContent,'Create the model');
  assert.equal(get('mProgress').value,0);
  check(get,'rule-material');
  assert.equal(worksheet(store)('mProgress').value,1);
});

test('Version 2 retains the original model setup without the retired import checks',()=>{
  const store=legacyStore({version:2,stage:2,checked:{'0-0':true,'0-1':true,'0-2':true,'0-4':true,'1-0':true,'2-4':true,'2-6':true},
    notes:{0:'Drawing'},name:'Tray',material:'CRS',nominal:'0.125',range:'0.119–0.121',thickness:'0.120'});
  const get=worksheet(store);
  assert.equal(get('mHeading').textContent,stageNames[1]);
  assert.deepEqual(checkedIds(get),[]);
  assert.equal(get('mProgress').value,fusionGroups[0].length);
  openStage(get,0);
  assert.deepEqual(checkedIds(get),fusionGroups[0]);
  assert.equal(worksheet(store)('mProgress').value,get('mProgress').value);
});

test('Automatic FineCut selection follows the STEP and allows a reversible manual override',()=>{
  const store=new Map(),get=worksheet(store);
  get.stock={family:'mild',grade:'A1008',t:.125};
  get.holes=[{r:.15}];
  passAnalysis(get);openStage(get,3);
  assert.match(steps(get),/value="428926" selected/);
  assert.match(steps(get),/428926 · FineCut \(Recommended\)/);
  assert.doesNotMatch(steps(get),/smallest hole|1\.5 times|hole on scrap/);
  assert.equal(steps(get).match(/<strong class="calcValue">428926 FineCut cartridge<\/strong>/g).length,2);
  assert.equal(steps(get).match(/<strong class="calcValue">428926 FineCut high speed<\/strong>/g).length,2);
  assert.doesNotMatch(steps(get),/id="camUse"/);
  for(const id of ['cam-flat','preset-time','cam-kerf','cam-play','cam-export'])check(get,id);
  get('camTool').onchange({target:{value:'428925'}});
  assert.match(steps(get),/value="428925" selected/);
  assert.match(steps(get),/428926 · FineCut \(Recommended\)/);
  assert.equal(steps(get).match(/Recommended/g).length,1);
  assert.deepEqual(checkedIds(get),['cam-flat']);
  get('camTool').onchange({target:{value:'428926'}});
  assert.match(steps(get),/value="428926" selected/);
  assert.equal(JSON.parse(store.get(key)).camTool,undefined);
  get('camTool').onchange({target:{value:'220941'}});
  get.partKey++;
  get.holes=[];
  passAnalysis(get);openStage(get,3);
  assert.match(steps(get),/value="428925" selected/);
  assert.doesNotMatch(steps(get),/smallest hole|id="camUse"/);
  get('camTool').onchange({target:{value:'428926'}});
  get.stock={family:'al6061',grade:'6061-T6',t:.125};
  openStage(get,3);
  assert.match(steps(get),/value="428925" selected/);
  get('camTool').onchange({target:{value:'428926'}});
  assert.match(steps(get),/only for mild steel and stainless/);
  assert.doesNotMatch(steps(get),/cam-export|preset-time|in\/min/);
  get('camTool').onchange({target:{value:'428925'}});
  assert.match(steps(get),/170 in\/min/);
});

test('Thin steel gets the low-speed FineCut amperage and a separate FireControl delay check',()=>{
  const get=worksheet();
  get.stock={family:'mild',grade:'A1008',t:.0179};
  passAnalysis(get);
  const [,,,preset,profile,,post]=openStage(get,3);
  assert.doesNotMatch(steps(get),/HYP254759|Best quality|chart row/);
  assert.match(preset.actions[6],/428926 FineCut low speed.*30 A/);
  assert.match(preset.actions[9],/150 in\/min/);
  assert.match(preset.actions[14],/30 in Cut power/);
  assert.match(preset.actions[15],/30 in Pierce power/);
  assert.match(preset.actions[16],/0.00 s/);
  assert.match(profile.actions[0],/2D Profile/);
  assert.match(profile.actions[6],/428926.*30 A/);
  assert.match(post.actions[5],/verified table delay.*0.00 s after arc transfer/);
  assert.match(post.actions[6],/0.140 in/);
  assert.match(post.actions[7],/0.140 in/);
  assert.doesNotMatch(steps(get),/350 in\/min|45 A|Baker|on order|\{\w+\}/i);
});
