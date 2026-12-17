const {test, beforeEach} = require('node:test');
const assert = require('node:assert/strict');
const {api, get, pending, window, src} = require('./bend-sheet.cjs');

// Extend the short flange of the channel fixture by 1/8 in for a passing review.
const revised = api.sampleText.replaceAll('19.116309944563','22.291309944563');
const file = (name, text) => ({name, text: async () => text});

const drop = (...files) => get('drop').ondrop({preventDefault(){}, dataTransfer:{files}});
function review() {
  assert.equal(api.prepareAnalysis(),true);
  api.showSheet('analysis');
}

beforeEach(() => {
  get('closePart').click();
  api.showSheet('upload');
});

test('Only a supported file enables Analyze Bends and planning waits for the second page', async () => {
  assert.equal(get('sheetView').parentNode, get('mSheetSlot'));
  assert.equal(get('sheetActions').hidden, true);
  assert.equal(get('empty').hidden, false);
  assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
  assert.equal(get('examples').hidden, true);
  assert.equal(get('mNext').hidden, false);
  assert.equal(get('mNext').disabled, true);
  assert.equal(api.prepareAnalysis(),false);
  await drop(file('Folded.STP',revised));
  assert.equal(get('dropTitle').textContent,'Folded.STP');
  assert.equal(get('dropHint').textContent,'File accepted. Select Analyze Bends.');
  assert.equal(get('mNext').disabled,false);
  assert.equal(api.hasAcceptedPart(),true);
  assert.equal(api.hasAcceptedPart(true),false);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(api.job,null);
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('moves').content,'');
  assert.equal(get('drawing').content,'');
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('print').hidden,true);
  api.showSheet('upload');
  review();
  const plan=api.job;
  assert.ok(plan);
  assert.equal(get('empty').hidden,true);
  api.showSheet('upload');
  assert.equal(get('dropTitle').textContent,'Folded.STP');
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mNext').disabled,false);
  review();
  assert.equal(api.job,plan);
  api.showSheet('upload');
  get('removeFile').click();
  assert.equal(api.job,null);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
  assert.equal(get('mNext').disabled,true);
});

test('Examples stay on the dedicated bend sheet and cannot bypass the STEP requirement', () => {
  api.showSheet('sheet');
  assert.equal(get('dropTitle').textContent,'Open a STEP file');
  get('box').click();
  assert.equal(get('workspace').hidden,false);
  api.showSheet('upload');
  assert.equal(get('mNext').disabled,true);
  assert.equal(api.prepareAnalysis(),false);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
});

test('Failed analysis keeps results in the bend rows and blocks both generation and shop pack printing', async t => {
  await api.openFile(file('Box.step',api.crsText));
  assert.equal(get('mNext').disabled,false);
  review();
  assert.equal(get('workspace').hidden, false);
  assert.equal(get('movie').hidden, false);
  assert.equal(get('setupPanel').hidden, true);
  assert.equal(get('print').hidden, true);
  assert.equal(get('setup').content, '');
  const moves = get('moves');
  assert.equal(moves.rows.length, 9);
  const [finger,...checks]=moves.content.split('</button>');
  assert.match(finger,/<button class="bend fingerStep" data-move="0".*<b>F1<\/b>.*<svg class="fingerSketch"/);
  assert.doesNotMatch(finger,/PASS|FAIL|tons/);
  assert.doesNotMatch(checks.join(''), /<svg|fingerStep/);
  assert.doesNotMatch(moves.content, /class="change"|Gauge X|Side 1 up|Punch hits/);
  assert.match(moves.content, /FAIL.*Widen base A between flanges B and C by at least 0\.34″/);
  assert.match(moves.content, /<strong>R4<.*PASS/);
  assert.equal((moves.content.match(/class="estimate"/g)||[]).length,4);
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('mDecision').hidden,false);
  assert.match(src, /id="mDecision"[^>]*>Update bracket design and re-analyze\.<\/p>/);
  assert.doesNotMatch(src,/failed the modeled fit check|id="phase"|id="packAlert"/);
  assert.equal(get('mNext').hidden,false);
  assert.equal(get('mNext').disabled,true);
  moves.onclick({target:moves.rows[5]});
  assert.equal(moves.rows[5].attrs['aria-current'],'step');
  api.showSheet('upload');
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('mNext').disabled,false);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('print').hidden,true);
  const print=t.mock.method(window,'print');
  get('print').click();
  assert.equal(print.mock.callCount(),0);
  assert.equal(get('mNext').hidden, true);
});

test('Analysis pairs each estimate and numbered removal with its original bend in the chosen order', () => {
  const part = api.boxGeometry({kind:'box', t:.1875, outsideX:8.24, outsideY:6.25,
    height:1.52, r:.1, sourceUnit:'mm', holes:[]});
  const plan = api.planPart(part,api.loadStock(''),.410);
  const html = api.bendRows(plan,'analysis');
  assert.deepEqual(Array.from(html.matchAll(/<strong>([BR]\d)/g), m=>m[1]),
    ['B3','R3','B4','R4','B1','R1','B2','R2']);
  assert.deepEqual(Array.from(html.matchAll(/<strong>(B\d).*?class="estimate">([\d.]+) tons/g),
    ([, id, tons]) => [id, tons]), [['B3','6.94'],['B4','6.94'],['B1','9.37'],['B2','9.37']]);
});

test('The reviewed revision follows the user into a static shop pack and back to the standalone sheet', async t => {
  await api.openFile(file('Revised.step', revised));
  review();
  const plan = api.job;
  assert.equal(api.hasPassingPart(),true);
  assert.equal(get('mNext').hidden, false);
  assert.equal(get('mNext').disabled,false);
  assert.equal(get('mDecision').hidden,true);
  assert.equal((get('moves').content.match(/✓ PASS/g)||[]).length, 4);
  assert.match(get('moves').content, /<strong>R1<.*PASS.*<strong>R2<.*PASS/);
  assert.equal(get('moves').content.match(/<span class="result"><b>✓ PASS<\/b><\/span>/g).length,4);
  assert.doesNotMatch(get('moves').content,/Flange touches stops/);
  get('play').click();
  api.showSheet('pack');
  assert.equal(pending.size, 0);
  assert.equal(get('movie').hidden, true);
  assert.equal(get('setupPanel').hidden, false);
  assert.equal(get('setupTitle').textContent,'T1 · Starting setup');
  assert.match(get('setup').content, /Punch.*Die.*H1 holders.*Est. peak load/i);
  assert.doesNotMatch(get('setup').content,/Fingers|Projection E|Gauge X/);
  assert.match(get('moves').content, /<div class="fingerStep">.*<b>F1<\/b>.*<svg class="fingerSketch".*Left -1\.50″.*Right \+1\.50″.*Projection E 3\.44″.*X 0\.875″.*R 0\.000″.*<strong>B1/);
  assert.match(get('drawing').content, /<svg/);
  assert.match(get('moves').content, /Top view.*Before.*After/);
  const orientations=Array.from(get('moves').content.matchAll(/aria-label="Top view, gauge at top\. ([^"]+)"/g),m=>m[1]);
  assert.deepEqual(orientations,['Side 1 up','180° CW · Side 1 up']);
  assert.doesNotMatch(get('moves').content,/class="result|PASS|Flange touches stops|<strong>R\d/);
  assert.equal(get('fitLabel').hidden,true);
  assert.doesNotMatch(get('moves').content, /<button|data-move=/);
  assert.equal(get('mDecision').hidden,true);
  assert.equal(get('print').hidden, false);
  assert.equal(get('print').attrs['aria-label'],'Print shop pack');
  assert.equal(get('title').textContent, 'Revised.step');
  assert.equal(get('mNext').hidden, false);
  const print = t.mock.method(window, 'print');
  get('print').click();
  assert.equal(print.mock.callCount(), 1);
  // A click on a static row should never seek the animation to an undefined index.
  const row = {dataset:{}, closest(selector) { return selector === '.bend' ? this : null; }};
  get('moves').onclick({target:row});
  assert.equal(api.elapsed, 0);
  api.showSheet('hidden');
  assert.equal(get('sheetView').hidden, true);
  api.showSheet('sheet');
  assert.equal(api.job, plan);
  assert.equal(get('sheetView').parentNode, get('sheetHome'));
  assert.equal(get('sheetActions').hidden,false);
  assert.equal(get('movie').hidden, false);
  assert.equal(get('print').attrs['aria-label'], 'Print sheet');
  assert.equal(get('fitLabel').hidden,false);
  assert.equal(get('moves').content.match(/<span class="result"><b>✓ PASS<\/b><\/span>/g).length,4);
  assert.doesNotMatch(get('moves').content,/Flange touches stops/);
  assert.match(get('moves').content, /data-move="0".*<svg class="fingerSketch".*data-move="1".*<strong>B1.*<svg/);
  get('closePart').click();
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden, true);
  assert.equal(get('mNext').hidden, true);
  assert.equal(api.hasPassingPart(),false);
});

test('Every failed upload clears the picker, the accepted file and any prior analysis', async () => {
  const badFiles=[
    [file('Part.dxf',revised),/\.step or \.stp/i],
    [{name:'Big.step',size:12e6},/12 MB/],
    [{name:'Unreadable.step',text:async()=>{throw Error()}},/could not read/i],
    [file('Empty.step',''),/text STEP/i],
    [file('Broken.step',revised.split('END-ISO')[0]),/incomplete/i],
    [file('NoHeader.step',revised.slice(revised.indexOf('DATA;'))),/incomplete/i],
    [file('Duplicate.step',revised.replace('DATA;', 'DATA;#1=PRODUCT();')),/duplicate/i],
    [file('Bodies.step',revised.replace('DATA;', 'DATA;#9999=MANIFOLD_SOLID_BREP();')),/single formed solid/i],
  ];
  for (const [bad,message] of badFiles){
    await api.openFile(file('Part.step',revised));
    review();
    api.showSheet('upload');
    await api.openFile(bad);
    assert.equal(get('errors').hidden,false,bad.name);
    assert.match(get('errors').textContent,message);
    assert.equal(get('pick').value,'');
    assert.equal(get('dropTitle').textContent,'Analyze a STEP file');
    assert.equal(get('removeFile').hidden,true);
    assert.equal(get('empty').hidden,false);
    assert.equal(get('mNext').hidden,false);
    assert.equal(get('mNext').disabled,true);
    assert.equal(api.job,null);
    assert.equal(api.hasAcceptedPart(),false);
    api.showSheet('pack');
    assert.equal(get('sheetView').hidden,true);
    api.showSheet('upload');
  }
  const valid=file('Revised.step',revised);
  await drop(valid,valid);
  assert.match(get('errors').textContent,/one .* at a time/i);
  assert.equal(get('mNext').disabled,true);
  await drop(valid);
  assert.equal(get('errors').hidden,true);
  assert.equal(get('mNext').disabled,false);
});

test('A failed standalone replacement cannot expose the prior revision in Modeling', async () => {
  api.showSheet('sheet');
  await api.openFile(file('Original.step',revised));
  assert.equal(api.hasPassingPart(),true);
  await api.openFile(file('New.step', 'bad data'));
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('errors').hidden, false);
  assert.match(get('errors').textContent, /New.step/);
  assert.equal(get('workspace').hidden,false);
  assert.equal(get('title').textContent,'Original.step');
  api.showSheet('upload');
  assert.equal(get('workspace').hidden,true);
  assert.equal(get('mNext').disabled,true);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden,true);
  assert.equal(get('mNext').hidden,true);
});

test('Pending or superseded reads cannot print stale data or reopen a closed part', async () => {
  await api.openFile(file('A.step',api.sampleText));
  review();
  api.showSheet('upload');
  const read = Promise.withResolvers();
  const pendingFile = api.openFile({name:'Late.step', text:() => read.promise});
  assert.equal(api.hasPassingPart(),false);
  assert.equal(get('workspace').hidden, true);
  assert.equal(get('mNext').disabled,true);
  api.showSheet('pack');
  assert.equal(get('sheetView').hidden, true);
  assert.equal(get('mNext').hidden, true);
  api.showSheet('upload');
  await api.openFile(file('Current.step',revised));
  review();
  api.showSheet('pack');
  read.resolve(api.sampleText);
  await pendingFile;
  assert.equal(get('title').textContent,'Current.step');
  assert.equal(get('mNext').hidden,false);
  api.showSheet('upload');
  const closing = api.openFile(file('Cancelled.step',api.sampleText));
  get('closePart').click();
  await closing;
  assert.equal(api.job, null);
  assert.equal(get('mNext').disabled,true);
  assert.equal(get('empty').hidden,false);
});
