const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {api,get,src,tick,pending}=require('./bend-sheet.cjs');
const {withRadius}=require('./bracket-radius.cjs');

const file='enclosure_bracket_5.step';
const bracket=withRadius(fs.readFileSync(path.join(__dirname,'fixtures',file),'utf8'),.328);
const viewer=get('viewer'),body=get('viewerContent'),movie=get('movie'),scene=get('scene'),drawing=get('drawing');
const machine=get('machineDrawing');

// Extend the sheet mock with the browser operations used by the native dialog.
for(const host of [body,movie,drawing,machine]){
  host.append=function(...nodes){
    for(const node of nodes){
      if(node.parentNode?.firstElementChild===node)node.parentNode.firstElementChild=null;
      this.firstElementChild??=node;
      node.parentNode=this;
    }
  };
}
viewer.open=false;
viewer.showModal=function(){assert.ok(!this.open);this.open=true};
// Native close events are queued. Dispatch onclose explicitly to exercise that delay.
viewer.close=function(){this.open=false};
scene.setPointerCapture=()=>{};
movie.clientHeight=300;

beforeEach(()=>{
  api.showSheet('upload');
  api.loadPart(bracket,file);
  assert.equal(api.prepareAnalysis(),true);
  api.showSheet('analysis');
  movie.append(get('monitor'),get('controls'));
});

test('The machine sketch leads the shop pack and returns to its own panel after enlargement',()=>{
  const panel=get('machinePanel');
  assert.equal(panel.hidden,true);
  api.showSheet('pack');
  assert.equal(panel.hidden,false);
  const overview=src.slice(src.indexOf('<div class="overview">'),src.indexOf('id="movie"'));
  assert.match(overview,/id="machinePanel".*id="drawing".*id="setupPanel"/s);
  const sketch=overview.match(/<svg class="machineSketch".*?<\/svg>/s)[0];
  assert.match(sketch,/role="img" aria-label="Titan 25T press brake/);
  // Continuation pages omit SVG defs and IDs. The drawing must stand alone.
  assert.doesNotMatch(sketch,/<image|<use|<defs|url\(|\bid=/);
  const original=sketch.match(/viewBox="([^"]+)"/)[1];
  const svg={
    viewBox:original,
    getAttribute(key){return this[key]},
    setAttribute(key,value){this[key]=value},
    getBBox(){return {x:240,y:100,width:595,height:800}},
  };
  get('machineLabel').textContent='Titan 25T';
  machine.append(svg);
  const flat=drawing.content;
  get('expandMachine').click();
  assert.equal(viewer.open,true);
  assert.equal(get('viewerTitle').textContent,'Titan 25T');
  assert.equal(svg.parentNode,body);
  assert.notEqual(svg.viewBox,original);
  get('viewerClose').click();
  assert.equal(svg.parentNode,machine);
  assert.equal(svg.viewBox,original);
  assert.equal(drawing.content,flat);
  machine.click();
  api.showSheet('analysis');
  assert.equal(viewer.open,false);
  assert.equal(svg.parentNode,machine);
  assert.equal(panel.hidden,true);
});

test('The enlarged bend diagram preserves hole highlights and dismisses by X or backdrop',()=>{
  assert.match(src,/<dialog\b[^>]*id="viewer"/);
  const original=drawing.content.match(/viewBox="([^"]+)"/)[1];
  const svg={
    viewBox:original,
    getAttribute(key){return this[key]},
    setAttribute(key,value){this[key]=value},
    getBBox(){return {x:120,y:30,width:250,height:390}},
  };
  assert.match(drawing.content,/class="atRisk"/);
  drawing.append(svg);
  assert.equal(get('expandDrawing').attrs['aria-label'],'Enlarge bend locations');
  drawing.click();
  assert.equal(viewer.open,true);
  assert.equal(get('viewerTitle').textContent,'Bend locations');
  assert.equal(svg.parentNode,body);
  assert.notEqual(svg.viewBox,original);
  viewer.onclick({target:body});
  assert.equal(viewer.open,true);
  get('viewerClose').click();
  assert.equal(viewer.open,false);
  assert.equal(svg.parentNode,drawing);
  assert.equal(svg.viewBox,original);
  get('expandDrawing').click();
  viewer.onclose(); // Delayed event from the first X press.
  assert.equal(viewer.open,true);
  assert.equal(svg.parentNode,body);
  viewer.onclick({target:viewer});
  assert.equal(viewer.open,false);
  assert.equal(svg.parentNode,drawing);
  assert.equal(svg.viewBox,original);
});

test('Animation playback keeps its position and controls across native dialog dismissal',()=>{
  api.showFrame(2000);
  get('expandMovie').click();
  assert.equal(viewer.open,true);
  assert.equal(get('viewerTitle').textContent,'Bend animation');
  for(const id of ['monitor','controls'])assert.equal(get(id).parentNode,body);
  get('play').click();
  tick(100);tick(600);
  assert.equal(api.elapsed,2500);
  get('play').click();
  // Escape closes a native dialog independently of the X and backdrop handlers.
  viewer.close();
  viewer.onclose();
  for(const id of ['monitor','controls'])assert.equal(get(id).parentNode,movie);
  assert.equal(api.elapsed,2500);
  get('seek').onkeydown({key:'ArrowRight',preventDefault(){}});
  assert.equal(api.elapsed,2750);
});

test('Dragging to orbit does not open the animation viewer, but a subsequent click does',()=>{
  const start={pointerId:1,clientX:45,clientY:80};
  function gesture(end){
    scene.onpointerdown(start);
    scene.onpointermove(end);
    scene.onlostpointercapture(end);
    scene.onclick(end);
  }
  gesture({...start,clientX:65});
  assert.equal(viewer.open,false);
  gesture(start);
  assert.equal(viewer.open,true);
  get('viewerClose').click();
  assert.equal(get('monitor').parentNode,movie);
  assert.equal(get('controls').parentNode,movie);
});

test('Switching to the shop pack returns the animation to its panel and stops playback',()=>{
  get('expandMovie').click();
  assert.equal(viewer.open,true);
  get('play').click();
  api.showSheet('pack');
  assert.equal(pending.size,0);
  assert.equal(viewer.open,false);
  assert.equal(get('monitor').parentNode,movie);
  assert.equal(get('controls').parentNode,movie);
  assert.equal(movie.style.height,'');
  assert.equal(movie.hidden,true);
  assert.equal(get('print').hidden,false);
  get('expandMovie').click();
  assert.equal(viewer.open,false);
});
