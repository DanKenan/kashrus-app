import type { Product, SourceMapping, AirtableTable } from './types.ts';
import type { createAirtableConnector } from './airtable.ts';
import { isMappedCustomField } from '../../lib/sourcePreview.ts';
import { fail, tableSchema } from './write.ts';

const printable = new Set(['singleLineText','multilineText','singleSelect','multipleSelects',
  'number','autoNumber','formula','barcode','date','checkbox','rollup','multipleLookupValues']);
const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g,'');
const text = (v: unknown): string => Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') :
  typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) :
  typeof v === 'boolean' ? (v ? 'Yes' : 'No') : '';
const standard = { name:'Product', status:'Status', ukd:'UKD-ID', code:'Item code', mark:'Marking requirement',
  brand:'Brand', plant:'Plant', certifyingAgency:'Certifying agency' };
const choices = Object.entries(standard).map(([id,label])=>({id,label}));
type Adapter = Pick<ReturnType<typeof createAirtableConnector>, 'readSchema'|'certificateRecords'>;

// Only the server resolves table names, record IDs and company links. The editor
// receives column labels and the requested values, never the underlying rows.
export async function certificateRows(mapping: SourceMapping, adapter: Adapter | undefined,
  companyId: string, items: Product[], selection: unknown) {
  const request = selection as {table?:string; fields?:string[]};
  const table = request?.table ?? 'products';
  const fields = request?.fields ?? ['name','status','ukd'];
  if (typeof table !== 'string' || !Array.isArray(fields) || !fields.length || fields.length > 14 ||
      fields.some(k=>typeof k !== 'string') || new Set(fields).size !== fields.length) fail(400,'Invalid columns.');
  const mapped = mapping.products;
  const custom = Object.entries(mapped).filter(([k,v])=>isMappedCustomField('products',k) && typeof v==='string' && v);
  const ukdKey = custom.find(([k,v])=>fold(k)==='ukdid' || fold(String(v))==='ukdid')?.[0];
  const defaults = [...choices,...custom.map(([key])=>({id:'custom:'+key,label:key}))];
  const tables = [{id:'products',label:mapped.table || 'Products',fields:defaults}];
  let schema: AirtableTable[] = [];
  if (adapter) {
    try { schema = await adapter.readSchema(); } catch { /* Preserve the mapped list during metadata outages. */ }
  }
  const source = schema.find(t=>t.id===mapped.table || t.name===mapped.table);
  const company = schema.length ? tableSchema(schema,mapping.companies.table) : undefined;
  const linked = new Map<string,AirtableTable>();
  const columns = (t:AirtableTable) => t.fields.filter(f=>printable.has(f.type)).map(f=>({id:f.id,label:f.name}));
  if (source) {
    tables[0].label = source.name;
    defaults.push(...columns(source));
  }
  for (const link of company?.fields ?? []) {
    if (link.type!=='multipleRecordLinks') continue;
    const target = schema.find(t=>t.id===link.options?.linkedTableId);
    if (!target || target===company || target===source) continue;
    const available = columns(target);
    if (!available.length) continue;
    linked.set(link.id,target);
    tables.push({id:link.id,label:target.name===link.name ? link.name : target.name+' · '+link.name,fields:available});
  }
  const selected = tables.find(t=>t.id===table);
  if (!selected || fields.some(id=>!selected.fields.some(f=>f.id===id)))
    fail(409,'The selected product table or column is unavailable. Choose another source.');
  const other = linked.get(table);
  const ukd = source && columns(source).find(f=>fold(f.label)==='ukdid')?.id;
  const remote = fields.filter(k=>k.startsWith('fld'));
  if (fields.includes('ukd') && ukd) remote.push(ukd);
  const records = adapter && (other || source) && remote.length ?
    await adapter.certificateRecords((other || source)!.id, [...new Set(remote)], other ?
      {company:company!.id, companyId, link:table} : {ids:items.map(p=>p.id)}) : new Map<string,Record<string,unknown>>();
  const rows = other ? [...records.values()].map(row=>fields.map(k=>text(row[k]))) : items.map(p=>{
    const raw=records.get(p.id);
    const values: Record<string,string> = {
      name:p.name, status:p.statusRaw?.trim() || (p.dpm==='dairy_equipment' ? 'DE' :
        p.dpm ? p.dpm[0].toUpperCase()+p.dpm.slice(1) : ''),
      ukd:ukd ? text(raw?.[ukd]) : ukdKey ? text(p.extra?.[ukdKey]) : '',
      code:p.code || '', brand:p.brand || '', plant:p.plant || '', certifyingAgency:p.certifyingAgency || '',
      mark:p.symbolRequired===true?'Symbol required':p.symbolRequired===false?'No symbol required':p.symbolRaw || '',
    };
    return fields.map(k=>k.startsWith('fld') ? text(raw?.[k]) :
      k.startsWith('custom:') ? text(p.extra?.[k.slice(7)]) : values[k]);
  });
  return {tables,rows,metadataUnavailable:!!adapter && !schema.length};
}

// Re-read the establishment when an administrator explicitly requests a preview.
// Do not place the attachment URL or bytes in the source cache or templates.
export async function certificateSignature(mapping:SourceMapping,
  adapter: Pick<ReturnType<typeof createAirtableConnector>,'readSchema'|'readRecord'>,
  companyId:string, download:typeof fetch=fetch) {
  const company = tableSchema(await adapter.readSchema(),mapping.companies.table);
  const signature = company.fields.find(f=>f.type==='multipleAttachments' && fold(f.name)==='signature');
  if (!signature) fail(409,'No Signature attachment field on the company table.');
  const row = await adapter.readRecord(company.id,companyId);
  const files = row.fields[mapping.version===2 ? signature.id : signature.name];
  if (!Array.isArray(files) || !files.length) fail(409,'No signature on this establishment.');
  if (files.length!==1) fail(409,'Multiple signatures found. Upload your own image instead.');
  const file=files[0], url=new URL(file?.url || 'about:blank');
  const limit=5*1024*1024;
  if (url.protocol!=='https:' || url.port || url.username || url.password ||
      !/(^|\.)airtableusercontent\.com$/i.test(url.hostname) ||
      !['image/png','image/jpeg'].includes(file.type) || !(file.size>0 && file.size<=limit))
    fail(409,'Use a PNG or JPEG signature up to 5 MB.');
  const response=await download(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
  if (!response.ok || !response.body) throw Error('Signature unavailable');
  const chunks:Buffer[]=[];
  let size=0;
  const reader=response.body.getReader();
  while (true) {
    const {done,value:chunk}=await reader.read();
    if (done) break;
    size+=chunk.length;
    if (size>limit) { await reader.cancel(); throw Error('Oversized signature'); }
    chunks.push(Buffer.from(chunk));
  }
  const bytes=Buffer.concat(chunks);
  if (size!==file.size || (file.type==='image/png' ? bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a' :
    bytes.subarray(0,3).toString('hex')!=='ffd8ff')) throw Error('Invalid signature');
  return 'data:'+file.type+';base64,'+bytes.toString('base64');
}
