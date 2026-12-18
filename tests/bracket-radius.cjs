// Both Fusion bracket fixtures have 0.500″ bends about Y and 0.250″ stock.
// Keep bend centers fixed. Move the flanges (including holes) along X and
// the web along Z, preserving straight leg lengths and hole-to-tangent gaps.
function withRadius(raw,radius){
  const delta=radius-.5;
  return raw.replace(/((?:CIRCLE|CYLINDRICAL_SURFACE)\('',#\d+,)(0\.5|0\.75)\)/g,
    (_,prefix,r)=>prefix+(Number(r)+delta)+')')
    .replace(/(CARTESIAN_POINT\('[^']*',\()([^,]+),([^,]+),([^)]+)\)/g,
      (point,prefix,x,y,z)=>{
        if(x==='0.'&&y==='0.'&&z==='0.')return point;
        if(x<-.4)x=Number(x)-delta;
        if(x>3.9)x=Number(x)+delta;
        if(z==='0.'||z==='0.25')z=Number(z)+delta;
        return prefix+[x,y,z].join(',')+')';
      });
}

module.exports={withRadius};
