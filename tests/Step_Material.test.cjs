const {test} = require('node:test');
const assert = require('node:assert/strict');
const {api:{loadStock}} = require('./bend-sheet.cjs');

const steel = 'Steel, AISI 1018, Cold Drawn';
const item = (id, label) => `#${id}=DESCRIPTIVE_REPRESENTATION_ITEM('${label}',\n'${label}');`;
const fusion = label => `#347=REPRESENTATION('material name',(#349),#574);
  ${item(349,label)}
  #350=PROPERTY_DEFINITION('material property','material name',#587);
  #603=FILL_AREA_STYLE('Stainless Steel - Satin',(#605));`;

test('Fusion and direct material labels select the 440 MPa cold-drawn 1018 estimate',()=>{
  for(const raw of [
    fusion(steel),
    `#1=MATERIAL_DESIGNATION('${steel}',#7);`,
    `#2=DESCRIPTIVE_REPRESENTATION_ITEM('Material Name','${steel}');`,
    `${item(99,steel)}\n#7 = representation ( 'Material name', ( #99 ), #4 );`
  ]){
    const stock=loadStock(raw);
    assert.equal(stock.grade,steel);
    assert.equal(stock.family,'mild');
    assert.equal(stock.assumed,undefined);
    assert.ok(Math.abs(stock.tensileKsi*6.894757293168-440)<1e-6);
  }
});

test('Explicit unsupported grades and conflicting material labels have no load estimate',()=>{
  for(const grade of ['Plastic, Opaque White','Steel, AISI 1018, Hot Rolled','AISI 1018']){
    assert.deepEqual(loadStock(fusion(grade)),{family:'other',grade,tensileKsi:null});
  }
  const mixed=`${fusion(steel)}\n#8=MATERIAL_DESIGNATION('Aluminum 6061-T6',#7);`;
  assert.deepEqual(loadStock(mixed),{family:'other',grade:'Mixed materials',tensileKsi:null});
});

test('Product names, appearances and unrelated descriptions do not imply stock',()=>{
  const raw=`#2=PRODUCT('ID','${steel}',$,(#11));
    #3=REPRESENTATION('finish',(#11),#9);
    #4=FILL_AREA_STYLE('${steel}',(#5));
    ${item(11,steel)}
    /* #8=REPRESENTATION('material name',(#11),#9); */`;
  assert.deepEqual(loadStock(raw),loadStock(''));
  assert.equal(loadStock(raw+fusion('Plastic, Opaque White')).grade,'Plastic, Opaque White');
});
