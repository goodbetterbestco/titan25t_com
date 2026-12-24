// Minimal analytic STEP shell, with each EDGE_CURVE shared by its two faces.
// Dimensions are in inches before rotation, translation and unit conversion.
function flatStep({t=.25,grade='Steel, AISI 1018, Cold Drawn',mm=false,rotate=false,
  outline=[[0,0],[6,0],[6,4],[0,4]],hole=true,slot=false,blind=false}={}){
  const records=[],faces=[],top=[],bottom=[];
  const add=s=>'#'+records.push(s);
  const scale=mm?25.4:1;
  const transform=([x,y,z])=>rotate?[.8*x+.6*z,y,-.6*x+.8*z]:[x,y,z];
  const point=v=>add(`CARTESIAN_POINT('',(${transform(v).map((x,i)=>(x+[4,-2,1][i])*scale)}))`);
  const direction=v=>add(`DIRECTION('',(${transform(v)}))`);
  const up=[0,0,1];
  const placement=(p,n=up,ref=[1,0,0])=>add(`AXIS2_PLACEMENT_3D('',${point(p)},${direction(n)},${direction(ref)})`);
  const plane=(...args)=>add(`PLANE('',${placement(...args)})`);
  const vertex=v=>add(`VERTEX_POINT('',${point(v)})`);
  const line=(a,d)=>add(`LINE('',${point(a)},${add(`VECTOR('',${direction(d)},1.)`)})`);
  const edge=(a,b,curve)=>add(`EDGE_CURVE('',${a},${b},${curve},.T.)`);
  const sense=b=>b?'.T.':'.F.';
  const oriented=(id,forward=true)=>add(`ORIENTED_EDGE('',*,*,${id},${sense(forward)})`);
  function bound(edges,outer=true,forward=true){
    const loop=add(`EDGE_LOOP('',(${edges}))`);
    return add(`FACE_${outer?'OUTER_':''}BOUND('',${loop},${sense(forward)})`);
  }
  function face(bounds,surface,out=true){
    faces.push(add(`ADVANCED_FACE('',(${bounds}),${surface},${sense(out)})`));
  }
  // Each (x,y) starts a line, or a counterclockwise arc if followed by its center.
  function extrude(points,outer,z=0){
    const low=[],high=[];
    const vertices=points.map(([x,y])=>{
      const a=vertex([x,y,z]),b=vertex([x,y,t]);
      return {a,b,riser:edge(a,b,line([x,y,z],up))};
    });
    points.forEach(([x,y,cx,cy],i)=>{
      const j=(i+1)%points.length,p=vertices[i],q=vertices[j];
      const dx=points[j][0]-x,dy=points[j][1]-y;
      const arc=cx!==undefined,r=arc?Math.hypot(x-cx,y-cy)*scale:0;
      const curve=h=>arc?add(`CIRCLE('',${placement([cx,cy,h])},${r})`):line([x,y,h],[dx,dy,0]);
      const lo=edge(p.a,q.a,curve(z)),hi=edge(p.b,q.b,curve(t));
      low.push(oriented(lo));
      high.push(oriented(hi));
      const surface=arc?add(`CYLINDRICAL_SURFACE('',${placement([cx,cy,z])},${r})`):
        plane([x,y,z],[dy,-dx,0],up);
      const wall=bound([oriented(lo),oriented(q.riser),oriented(hi,false),oriented(p.riser,false)],true,outer);
      face([wall],surface,outer);
    });
    top.push(bound(high,outer,outer));
    if(z===0)bottom.push(bound(low,outer,!outer));
    else face([bound(low)],plane([0,0,z]));
  }
  extrude(outline,true);
  if(hole)extrude([[2.25,2,2,2]],false,blind?t/2:0);
  if(slot)extrude([[3,1.75],[4,1.75,4,2],[4,2.25],[3,2.25,3,2]],false);
  face(top,plane([0,0,t]));
  face(bottom,plane([0,0,0]),false);
  const shell=add(`CLOSED_SHELL('',(${faces}))`);
  add(`MANIFOLD_SOLID_BREP('',${shell})`);
  const metric=add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
  let unit=metric;
  if(!mm){
    const inch=add(`LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(25.4),${metric})`);
    unit=add(`(CONVERSION_BASED_UNIT('inch',${inch}) LENGTH_UNIT() NAMED_UNIT(*))`);
  }
  add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNIT_ASSIGNED_CONTEXT((${unit})) REPRESENTATION_CONTEXT('',''))`);
  if(grade)add(`DESCRIPTIVE_REPRESENTATION_ITEM('material name','${grade.replaceAll("'","''")}')`);
  return ['ISO-10303-21;','HEADER;','ENDSEC;','DATA;',
    ...records.map((s,i)=>`#${i+1}=${s};`),'ENDSEC;','END-ISO-10303-21;'].join('\n');
}
module.exports={flatStep};
