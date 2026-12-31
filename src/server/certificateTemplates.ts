import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { Request, Response } from 'express';

type Admin = { agency: string; owner: string };
type Config = {
  database: () => Firestore | null;
  trusted: (req: Request) => boolean;
  limited: (req: Request, res: Response) => boolean;
  admin: (req: Request, res: Response) => Admin | null;
};
const chunkSize = 700000;
const maxSize = 6 * 1024 * 1024;
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
function reject(status: number, message: string): never {
  throw Object.assign(new Error(message), { templateStatus: status });
}
function snapshot(input: any) {
  if (
    !input ||
    !['Display', 'Product'].includes(input.mode) ||
    !input.profile ||
    !input.design ||
    typeof input.includeScope !== 'boolean'
  )
    return reject(400, 'Invalid template.');
  // No draft, establishment fields, product rows or signing requests in this payload.
  const profileKeys = [
    'theme',
    'logo',
    'title',
    'notice',
    'contact',
    'footerAddress',
    'footerEmail',
    'footerWebsite',
  ];
  const displayKeys = [
    'layout',
    'heading',
    'hebrew',
    'board',
    'sign1',
    'sign2',
    'hebDate',
  ];
  if (input.includeScope)
    displayKeys.push(
      'status',
      'standards',
      'coverage',
      'departments',
      'restriction',
    );
  const strings = (from: any, keys: string[]) =>
    Object.fromEntries(
      keys.map((key) => {
        if (typeof from?.[key] !== 'string')
          return reject(400, 'Invalid template text.');
        return [key, from[key]];
      }),
    );
  const { styles, hidden, marks, blocks, images, deptTitle } = input.design;
  if (
    !styles ||
    typeof styles !== 'object' ||
    ![hidden, marks, blocks, images].every(Array.isArray)
  )
    return reject(400, 'Invalid design.');
  const config = input.mode === 'Product' && input.design.productLayout;
  let productLayout;
  if (config) {
    const {table,columns} = config;
    if (typeof table !== 'string' || table.length>100 || !Array.isArray(columns) || columns.length>14 ||
        !columns.some(c=>c?.show===true) || columns.some(c=>!c ||
          ![c.key,c.field,c.label].every(v=>typeof v==='string' && v.length<=256) ||
          typeof c.show!=='boolean')) return reject(400,'Invalid product layout.');
    productLayout = {table,columns:columns.map(({key,field,label,show})=>({key,field,label,show}))};
  }
  const data = Buffer.from(
    JSON.stringify({
      mode: input.mode,
      includeScope: input.includeScope,
      profile: strings(input.profile, profileKeys),
      display:
        input.mode === 'Display'
          ? strings(input.display, displayKeys)
          : undefined,
      design: { styles, hidden, marks, blocks, images, deptTitle, productLayout },
    }),
  );
  if (data.length > maxSize)
    return reject(
      413,
      'Template exceeds 6 MB. Reduce the images and try again.',
    );
  return data;
}
export function templateHandler(cfg: Config) {
  return async (req: Request, res: Response) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      if (!req.is('application/json') || !cfg.trusted(req))
        return reject(403, 'Reopen the studio.');
      const user = cfg.admin(req, res);
      if (!user || cfg.limited(req, res)) return;
      const db = cfg.database();
      if (!db) return reject(503, 'Template storage unavailable.');
      const library = db
        .collection('certificateTemplates')
        .doc(hash(user.agency))
        .collection('formats');
      const { action, mode, name, version, format } = req.body;
      if (!['Display', 'Product'].includes(mode))
        return reject(400, 'Choose a certificate type.');
      if (action === 'list') {
        const list = await library
          .where('mode', '==', mode)
          .select('name', 'version', 'includeScope')
          .get();
        const items = list.docs
          .map((d) => d.data())
          .sort((a, b) => a.name.localeCompare(b.name));
        res.json({ items });
        return;
      }
      if (
        !['save', 'load', 'delete'].includes(action) ||
        typeof name !== 'string' ||
        !name.trim() ||
        name.length > 80
      )
        return reject(400, 'Choose a template name.');
      const ref = library.doc(
        hash(mode + '|' + name.trim().normalize('NFKC').toLowerCase()),
      );
      const bytes = action === 'save' ? snapshot(format) : null;
      if (bytes && format.mode !== mode)
        return reject(400, 'Choose the matching certificate type.');
      // Split artwork into bounded documents. Read, replace or remove the entire set atomically.
      const result = await db.runTransaction(async (tx) => {
        const old = (await tx.get(ref)).data();
        if ((old?.version ?? null) !== version || (!old && !bytes))
          return reject(
            409,
            'This template changed. Reopen Templates and try again.',
          );
        const count = old?.count ?? 0;
        const part = (i: number) => ref.collection('parts').doc(String(i));
        if (action === 'load') {
          const parts = await tx.getAll(
            ...Array.from({ length: count }, (_, i) => part(i)),
          );
          return {
            format: JSON.parse(
              Buffer.concat(parts.map((d) => d.get('data'))).toString('utf8'),
            ),
          };
        }
        let i = 0;
        if (bytes) {
          for (let pos = 0; pos < bytes.length; pos += chunkSize)
            tx.set(part(i++), { data: bytes.subarray(pos, pos + chunkSize) });
          tx.set(ref, {
            name: name.trim(),
            mode,
            version: randomUUID(),
            includeScope: format.includeScope,
            count: i,
          });
        } else tx.delete(ref);
        for (; i < count; i++) tx.delete(part(i));
        return { ok: true };
      });
      res.json(result);
    } catch (e: any) {
      if (e?.templateStatus)
        res.status(e.templateStatus).json({ error: e.message });
      else
        res
          .status(503)
          .json({ error: 'Could not access templates. Please try again.' });
    }
  };
}
