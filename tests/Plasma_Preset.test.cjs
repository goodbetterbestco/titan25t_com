const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {api, get} = require('./bend-sheet.cjs');
const {withRadius} = require('./bracket-radius.cjs');

const preset = (family,t,tool='428925') => api.plasmaPreset({family,grade:family,t},tool);

test('The analyzed 1018 bracket provides the actual grade and thickness for either tool',()=>{
  const name='enclosure_bracket_5.step';
  const raw=withRadius(fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8'),.328);
  api.showSheet('upload');
  api.loadPart(raw,name);
  assert.equal(api.cuttingStock(),null);
  assert.ok(api.prepareAnalysis());
  const stock=api.cuttingStock();
  assert.equal(stock.grade,'Steel, AISI 1018, Cold Drawn');
  const key=api.cuttingPartKey();
  assert.ok(Number.isInteger(key));
  for(const [tool,kerf,page] of [['428925','0.058 in',53],['220941','0.061 in',132]]){
    const p=api.plasmaPreset(stock,tool);
    assert.equal(p.name,stock.grade+' · 0.250″ · '+tool+' · 45 A');
    assert.equal(p.estimated,false);
    assert.equal(p.page,page);
    assert.equal(p.kerf,kerf);
    assert.equal(p.quality,'Machine uses feeds');
    assert.deepEqual([p.feed,p.leadIn,p.leadOut],Array(3).fill('48 in/min'));
    assert.deepEqual([p.cut,p.pierce,p.delay],['0.060 in','0.150 in','0.60 s']);
    assert.deepEqual([p.cutPower,p.piercePower,p.pressure,p.gas],['45','45','Automatic','Air']);
  }
  get('closePart').click();
  assert.equal(api.cuttingStock(),null);
  assert.equal(api.cuttingPartKey(),null);
  api.loadPart(raw,'renamed.step');
  assert.ok(api.prepareAnalysis());
  assert.equal(api.cuttingPartKey(),key);
});

test('Best Quality uses the proper gauge scale, kerf column and exceptional stainless pierce height',()=>{
  for(const [family,t,feed,delay,cartridge,standard,page] of [
    ['mild',.0598,249,.1,.048,.053,53],
    ['mild',.1345,129,.4,.056,.057,53],
    ['stainless',.0625,237,.1,.051,.017,54],
    ['stainless',.1406,90,.4,.057,.041,54],
    ['stainless',.5,12,1.2,.076,.075,54],
    ['al6061',.125,170,.4,.056,.060,55],
    ['al6061',.375,36,.7,.061,.073,55]
  ]){
    for(const [tool,kerf,offset] of [['428925',cartridge,0],['220941',standard,79]]){
      const p=preset(family,t,tool);
      assert.equal(p.estimated,false);
      assert.equal(p.feed,feed+' in/min');
      assert.equal(p.pierce,t===.5?'0.180 in':'0.150 in');
      assert.equal(p.delay,delay.toFixed(2)+' s');
      assert.equal(p.kerf,kerf.toFixed(3)+' in');
      assert.equal(p.page,page+offset);
    }
  }
});

test('Physical metric sizes use metric rows converted to Fusion inch units',()=>{
  const p=preset('mild',6/25.4);
  assert.equal(p.estimated,false);
  assert.equal(p.range,'6 mm');
  assert.deepEqual([p.feed,p.cut,p.pierce,p.delay,p.kerf],['56.3 in/min','0.0591 in','0.1496 in','0.60 s','0.0591 in']);
  assert.equal(preset('stainless',12/25.4).pierce,'0.1811 in');
  assert.equal(preset('al6061',10/25.4,'220941').kerf,'0.0748 in');
});

test('Off-chart stock uses the nearest physical rows and stays continuous at nominal sizes',()=>{
  const crs=preset('mild',.120);
  assert.equal(crs.estimated,true);
  assert.equal(crs.range,'3 mm and 0.1345″');
  assert.deepEqual([crs.feed,crs.delay,crs.kerf],['152.8 in/min','0.22 s','0.0552 in']);
  assert.equal(preset('al6061',.130).feed,'166.1 in/min');
  for(const [family,t,before,after] of [['mild',.25,'48.1','48'],['al6061',.125,'170.3','169.9']]){
    const exact=preset(family,t);
    for(const [dt,feed] of [[-.0001,before],[.0001,after]]){
      const near=preset(family,t+dt);
      assert.equal(near.estimated,true);
      assert.equal(near.feed,feed+' in/min');
      assert.equal(near.delay,exact.delay);
    }
  }
});

test('Unsupported inputs, edge starts, excessive speeds and assumed stock do not yield cutting settings',()=>{
  for(const p of [
    preset('other',.25),preset('toString',.25),preset('mild',NaN),preset('mild',0),preset('mild',.05),
    preset('mild',.625),preset('al6061',.5),preset('stainless',16/25.4),preset('al6061',2/25.4),
    preset('mild',.25,'428928'),preset('mild',.25,428925),preset('mild',.25,'__proto__'),
    api.plasmaPreset(null,'428925'),api.plasmaPreset({...api.loadStock(''),t:.25},'428925')
  ]){
    assert.ok(p.error);
    assert.equal(p.feed,undefined);
    assert.equal(p.delay,undefined);
  }
  assert.match(preset('al6061',2/25.4).error,/300 in\/min/);
  assert.match(preset('al6061',.5).error,/edge start/i);
});

test('FineCut uses the high-speed chart within table limits and keeps the two metals’ cut heights distinct',()=>{
  for(const [family,t,feed,amps,kerf,cut,pierce,delay,page] of [
    ['mild',.0598,'250',45,'0.022','0.140','0.140','0.20',57],
    ['mild',.1345,'100',45,'0.030','0.140','0.140','0.50',57],
    ['stainless',.0625,'240',45,'0.014','0.020','0.140','0.30',58],
    ['stainless',.1406,'75',45,'0.024','0.020','0.140','0.60',58],
    ['mild',3/25.4,'108.3',45,'0.0315','0.1378','0.1378','0.40',57],
    ['stainless',4/25.4,'41.3',45,'0.0276','0.0197','0.1378','0.70',58],
    ['mild',.0478,'150',35,'0.037','0.140','0.140','0.10',59],
    ['stainless',.05,'145',40,'0.023','0.020','0.140','0.20',60],
    ['mild',.0179,'150',30,'0.040','0.140','0.140','0.00',59],
    ['stainless',1/25.4,'148.4',40,'0.0236','0.0197','0.1378','0.10',60]
  ]){
    const p=preset(family,t,'428926');
    assert.equal(p.estimated,false);
    assert.equal(p.page,page);
    assert.equal(p.mode,page<59?'FineCut high speed':'FineCut low speed');
    assert.ok(p.url.endsWith('HYP254759#page='+page));
    assert.deepEqual([p.kerf,p.cut,p.pierce],[kerf,cut,pierce].map(v=>v+' in'));
    assert.deepEqual([p.feed,p.leadIn,p.leadOut],Array(3).fill(feed+' in/min'));
    assert.equal(p.delay,delay+' s');
    assert.deepEqual([p.amps,p.cutPower,p.piercePower],[amps+' A',String(amps),String(amps)]);
    assert.ok(p.name.includes('428926 '+p.mode+' · '+amps+' A'));
  }
});

test('FineCut estimates never blend amps or cross speed charts and never extrapolate',()=>{
  const crs=preset('mild',.12,'428926');
  assert.equal(crs.estimated,true);
  assert.equal(crs.nextSize,false);
  assert.deepEqual([crs.feed,crs.delay,crs.kerf],['107.3 in/min','0.41 s','0.0313 in']);
  const changed=preset('mild',.05,'428926');
  assert.ok(changed.nextSize&&changed.estimated);
  assert.equal(changed.range,'1.5 mm');
  assert.deepEqual([changed.page,changed.amps,changed.feed,changed.kerf,changed.delay],
    [59,'40 A','149.6 in/min','0.0354 in','0.20 s']);
  for(const [family,t] of [['mild',.017],['stainless',.25],['mild',.158],['al6061',.125]]){
    const p=preset(family,t,'428926');
    assert.ok(p.error);
    assert.equal(p.feed,undefined);
  }
});

test('Cartridge recommendation uses steel thickness and the smallest supported hole diameter',()=>{
  const plan=(family,t,diameters=[],override)=>api.plasmaPlan({family,t,grade:family},override,diameters.map(d=>({r:d/2})));
  assert.equal(plan('mild',.12).recommended,'428926');
  assert.equal(plan('mild',.125).recommended,'428925');
  assert.equal(plan('mild',.125,[1.0]).recommended,'428925');
  assert.equal(plan('mild',.125,[2,.33]).recommended,'428926');
  assert.equal(plan('mild',.1345,[.33]).recommended,'428926');
  assert.equal(plan('mild',.14,[.33]).recommended,'428925');
  assert.equal(plan('stainless',.1406,[.33]).recommended,'428926');
  assert.equal(plan('stainless',4/25.4,[.33]).recommended,'428925');
  assert.equal(plan('al6061',.125,[.2]).recommended,'428925');
  assert.equal(plan('mild',.25,[.375]).recommended,'428925');
  const override=plan('mild',.25,[.331],'428926');
  assert.ok(override.error);
  assert.equal(override.recommended,'428925');
  assert.equal(override.feed,undefined);
  for(const p of [plan('mild',.75),plan('al6061',2/25.4),plan('other',.12),plan('mild',.01)]){
    assert.equal(p.recommended,null);
    assert.ok(p.error);
  }
});

test('A passing STEP supplies actual bores and a rejected surface clears its cutting data',async()=>{
  const name='enclosure_bracket_5.step';
  const raw=withRadius(fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8'),.328);
  api.showSheet('upload');
  await api.openFile({name,text:async()=>raw});
  assert.ok(api.prepareAnalysis());
  const plan=api.plasmaPlan(api.cuttingStock());
  assert.equal(plan.toolId,'428925');
  assert.ok(!Object.hasOwn(plan,'holeNote'));
  await api.openFile({name,text:async()=>raw.replaceAll('CYLINDRICAL_SURFACE','CONICAL_SURFACE')});
  assert.match(get('errors').textContent,/flat and cylindrical/);
  assert.equal(get('mNext').disabled,true);
  assert.equal(api.cuttingStock(),null);
  assert.equal(api.plasmaPlan(api.cuttingStock()).recommended,null);
});
