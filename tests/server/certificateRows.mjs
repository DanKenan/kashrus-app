import assert from 'node:assert/strict';
import { certificateRows } from '../../src/server/sources/certificateRows.ts';
import { createAirtableConnector } from '../../src/server/sources/airtable.ts';

const mapping = {companies:{table:'Businesses'}, products:{table:'Catalog'}, ingredients:{table:'Ingredients'}};
const tables = [
  {id:'tblCompany',name:'Businesses',fields:[
    {id:'fldLink',type:'multipleRecordLinks',name:'Other products',options:{linkedTableId:'tblOther'}},
  ]},
  {id:'tblProducts',name:'Catalog',fields:[
    {id:'fldUKD',name:'UKD ID',type:'formula'}, {id:'fldSize',name:'Size',type:'singleSelect'},
    {id:'fldDoc',name:'Document',type:'multipleAttachments'},
  ]},
  {id:'tblOther',name:'Other products',fields:[{id:'fldTitle',type:'singleLineText',name:'Title'}]},
  {id:'tblUnlinked',name:'Unlinked',fields:[{id:'fldPrivate',name:'Private',type:'singleLineText'}]},
];
const products = [{id:'recA',name:'Pie',statusRaw:'Pareve',code:'009',symbolRequired:true,extra:{Private:'private'}},
  {id:'recB',name:'Cake',dpm:'dairy_equipment',symbolRequired:false,extra:{}}];
const adapter = createAirtableConnector({mapping,baseId:'test',apiKey:'test',fetchImpl:async url=>{
  const u = new URL(url);
  if (u.pathname.includes('/meta/')) return Response.json({tables});
  if (u.pathname.endsWith('/tblCompany/recCompany')) return Response.json({id:'recCompany',fields:{fldLink:['recC']}});
  assert.equal(u.searchParams.get('returnFieldsByFieldId'),'true');
  if (u.pathname.endsWith('/tblOther')) {
    assert.equal(u.searchParams.get('filterByFormula'),"OR(RECORD_ID()='recC')");
    return Response.json({records:[{id:'recC',fields:{fldTitle:'Special'}}]});
  }
  assert.ok(u.pathname.endsWith('/tblProducts'));
  assert.deepEqual(u.searchParams.getAll('fields[]'),['fldUKD']);
  return Response.json({records:[{id:'recB',fields:{}},{id:'recA',fields:{fldUKD:'K-1'}}]});
}});
const read = selection=>certificateRows(mapping,adapter,'recCompany',products,selection);
const result = await read();
assert.deepEqual(result.rows,[['Pie','Pareve','K-1'],['Cake','DE','']]);
assert.doesNotMatch(JSON.stringify(result),/recA|recB|private|fldDoc|Unlinked/i);
assert.deepEqual((await read({table:'fldLink',fields:['fldTitle']})).rows,[['Special']]);
for (const selection of [{table:'tblUnlinked',fields:['fldPrivate']},{fields:['fldDoc']},{fields:['__proto__']},{fields:['name','name']}])
  await assert.rejects(read(selection));
const mapped = {...mapping,products:{...mapping.products,Identifier:'UKD-ID'}};
const local = await certificateRows(mapped,undefined,'recCompany',
  [{...products[0],extra:{Identifier:'A-42'}},products[1]],{fields:['name','code','ukd','mark']});
assert.deepEqual(local.rows,[['Pie','009','A-42','Symbol required'],['Cake','','','No symbol required']]);
const invalid = createAirtableConnector({mapping,baseId:'test',apiKey:'test',fetchImpl:async ()=>
  Response.json({records:[{id:'recOutside',fields:{fldTitle:'wrong'}}]})});
await assert.rejects(invalid.certificateRecords('tblOther',['fldTitle'],{ids:['recA']}));
console.log('Certificate table scoping, projections and UKD-ID mapping passed');

const {certificateSignature} = await import('../../src/server/sources/certificateRows.ts');
const image=Buffer.from('ffd8ff00','hex');
const file={type:'image/jpeg',size:image.length,url:'https://v5.airtableusercontent.com/example'};
const source={
  readSchema:async()=>[{id:'tblCompany',name:'Businesses',fields:[{id:'fldSignature',name:'Signature',type:'multipleAttachments'}]}],
  readRecord:async(table,id)=>{
    assert.equal(table,'tblCompany');
    assert.equal(id,'recCompany');
    return {id,fields:{Signature:[file],fldSignature:[file]}};
  }
};
const download=async (url,init)=>{
  assert.equal(init.redirect,'error');
  assert.equal(init.headers,undefined);
  return new Response(image);
};
for (const version of [1,2]) assert.equal(await certificateSignature({...mapping,version},source,'recCompany',download),
  'data:image/jpeg;base64,'+image.toString('base64'));
file.url='https://untrusted.example/image';
await assert.rejects(certificateSignature(mapping,source,'recCompany',download));
await assert.rejects(certificateSignature(mapping,{...source,readRecord:async()=>({fields:{}})},'recCompany',download));
console.log('Signature image origin and field selection passed');
