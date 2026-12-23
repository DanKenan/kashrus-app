import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Express, Request, Response } from 'express';

type Slot = {
  name: string;
  x: number;
  y: number;
  width: number;
  proof?: string;
  expires?: number;
  failures?: number;
  // Firestore supports an array of maps, but not an array of arrays.
  ink?: {points: number[]}[];
  signedAt?: number;
  method?: string;
};
type Owner = { agency: string; owner: string };
type Packet = Owner & {
  host: string;
  created: number;
  until: number;
  title: string;
  landscape?: boolean;
  image: string;
  slots: Slot[];
};
const day = 86400000;
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
function fail(status = 400): never {
  throw Object.assign(new Error('Request unavailable'), { status });
}
function label(s: unknown) {
  if (typeof s !== 'string' || !s.trim() || s.length > 180) return fail();
  return s.trim();
}
function line(v: any, landscape: boolean): Slot {
  if (
    !v ||
    ![v.x, v.y, v.width].every(Number.isFinite) ||
    v.x < 0 ||
    v.width < 80 ||
    v.x + v.width > (landscape ? 1056 : 816) ||
    v.y < 48 ||
    v.y > (landscape ? 816 : 1056)
  )
    return fail();
  return { name: label(v.name), x: v.x, y: v.y, width: v.width };
}
export function signatureInk(v: any): number[][] {
  if (!Array.isArray(v) || !v.length || v.length > 80) return fail();
  let count = 0;
  for (const s of v) {
    if (
      !Array.isArray(s) ||
      s.length < 4 ||
      s.length % 2 ||
      (count += s.length) > 5000 ||
      !s.every(
        (n, i) => Number.isInteger(n) && n >= 0 && n <= (i % 2 ? 160 : 600),
      )
    )
      return fail();
  }
  if (!v.some((s: number[]) => s.some((n, i) => Math.abs(n - s[i % 2]) > 4)))
    return fail();
  return v;
}
function clear(s: Slot) {
  delete s.proof;
  delete s.expires;
  delete s.failures;
}
function summary(id: string, p: Packet) {
  return {
    id,
    title: p.title,
    created: p.created,
    until: p.until,
    slots: p.slots.map(({ name, signedAt, method, expires }) => ({
      name,
      signedAt,
      method,
      expires,
    })),
  };
}
// Only completed pages can be downloaded. No endpoint returns standalone ink.
function signedPage(p: Packet) {
  if (!p.slots.length || p.slots.some((s) => !s.ink)) return fail(409);
  const jpeg = Buffer.from(p.image, 'base64'),
    width = p.landscape ? 3168 : 2448,
    height = p.landscape ? 2448 : 3168;
  const [pw, ph] = [width / 4, height / 4];
  const lines = [
    'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Image Do Q',
    '0.05 0.16 0.31 RG 1 J 1 j 1.15 w',
  ];
  for (const s of p.slots) {
    const ink = s.ink!.flatMap(stroke => stroke.points);
    const xs = ink.filter((_, i) => i % 2 === 0),
      ys = ink.filter((_, i) => i % 2 === 1);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const bottom = Math.max(...ys);
    const scale = Math.min(
      0.65,
      (s.width - 8) / Math.max(1, Math.max(...xs) - Math.min(...xs)),
      42 / Math.max(1, bottom - Math.min(...ys)),
    );
    for (const {points: stroke} of s.ink!) {
      for (let i = 0; i < stroke.length; i += 2) {
        const x = s.x + s.width / 2 + (stroke[i] - mid) * scale;
        const y = s.y - 3 - (bottom - stroke[i + 1]) * scale;
        lines.push(
          (x * 0.75).toFixed(2) +
            ' ' +
            ((height / 3 - y) * 0.75).toFixed(2) +
            (i ? ' l' : ' m'),
        );
      }
      lines.push('S');
    }
  }
  const ops = lines.join('\n') + '\n';
  const chunks: (string | Buffer)[] = [],
    offsets: number[] = [];
  let size = 0;
  function add(bytes: string | Buffer) {
    chunks.push(bytes);
    size += typeof bytes === 'string' ? bytes.length : bytes.byteLength;
  }
  function object(body: string) {
    offsets.push(size);
    add(offsets.length + ' 0 obj\n' + body + '\nendobj\n');
  }
  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Image 5 0 R >> >> /Contents 4 0 R >>',
  );
  object('<< /Length ' + ops.length + ' >>\nstream\n' + ops + 'endstream');
  offsets.push(size);
  add(
    '5 0 obj\n<< /Type /XObject /Subtype /Image /Width ' +
      width +
      ' /Height ' +
      height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      jpeg.byteLength +
      ' >>\nstream\n',
  );
  add(jpeg);
  add('\nendstream\nendobj\n');
  const xref = size;
  add('xref\n0 6\n0000000000 65535 f \n');
  for (const offset of offsets)
    add(String(offset).padStart(10, '0') + ' 00000 n \n');
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return Buffer.concat(
    chunks.map((c) => (typeof c === 'string' ? Buffer.from(c, 'ascii') : c)),
  );
}
type Config = {
  admin: (req: Request, res: Response) => Owner | null;
  database: () => any;
  trusted: (req: Request) => boolean;
  limited: (req: Request, res: Response) => boolean;
};
export function installSigning(app: Express, cfg: Config) {
  function handler(guest: boolean) {
    return async (req: Request, res: Response) => {
      res.set('Cache-Control', 'private, no-store');
      try {
        if (!req.is('application/json') || !cfg.trusted(req)) return fail(403);
        const caller = guest ? null : cfg.admin(req, res);
        if (!guest && !caller) return;
        if (cfg.limited(req, res)) return;
        const db = cfg.database();
        if (!db) return fail(503);
        const collection = db.collection('certificateSigning'),
          host = req.headers.host?.toLowerCase();
        if (!host) return fail(403);
        const { action, id, slot, secret, code, ink } = req.body || {};
        if (caller && action === 'create') {
          const { image, slots, title } = req.body;
          const landscape = req.body.landscape === true;
          if (
            typeof image !== 'string' ||
            image.length > 850000 ||
            !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(image) ||
            !Array.isArray(slots) ||
            slots.length < 1 ||
            slots.length > 2
          )
            return fail();
          const jpeg = Buffer.from(image, 'base64');
          if (
            jpeg.length < 500 ||
            jpeg.readUInt16BE(jpeg.length - 2) !== 0xffd9 ||
            jpeg.includes(Buffer.from('endstream')) ||
            jpeg.includes(Buffer.from('endobj'))
          )
            return fail();
          const created = Date.now(),
            packet: Packet = {
              ...caller,
              host,
              title: label(title),
              image,
              landscape,
              slots: slots.map((s) => line(s, landscape)),
              created,
              until: created + 7 * day,
            };
          const ref = collection.doc(randomBytes(16).toString('hex'));
          await ref.create(packet);
          res.json(summary(ref.id, packet));
          return;
        }
        if (caller && action === 'list') {
          const result = await collection
            .where('owner', '==', caller.owner)
            .select('agency', 'host', 'slots', 'title', 'created', 'until')
            .get();
          const rows = [];
          for (const doc of result.docs) {
            const p = doc.data();
            if (p.host !== host || p.agency !== caller.agency) continue;
            if (p.until <= Date.now()) {
              await doc.ref.delete();
              continue;
            }
            rows.push(summary(doc.id, p));
          }
          res.json({ items: rows.sort((a, b) => b.created - a.created) });
          return;
        }
        if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) return fail();
        if (
          guest &&
          (!['preview', 'accept'].includes(action) ||
            typeof secret !== 'string' ||
            !/^[a-f0-9]{64}$/.test(secret) ||
            typeof code !== 'string' ||
            !/^\d{6}$/.test(code))
        )
          return fail(403);
        const ref = collection.doc(id);
        const out = await db.runTransaction(async (tx: any) => {
          const p: Packet = (await tx.get(ref)).data(),
            now = Date.now();
          if (
            !p ||
            p.host !== host ||
            p.until <= now ||
            (caller && (caller.owner !== p.owner || caller.agency !== p.agency))
          )
            return fail(403);
          if (caller && action === 'delete') {
            tx.delete(ref);
            return { removed: true };
          }
          if (caller && action === 'pdf') return signedPage(p);
          if (caller && action === 'view')
            return { ...summary(id, p), image: p.image };
          if (!Number.isInteger(slot) || !p.slots[slot]) return fail();
          const s = p.slots[slot];
          if (s.ink) return fail(409);
          if (guest) {
            if (
              !s.proof ||
              !s.expires ||
              s.expires <= now ||
              (s.failures || 0) >= 5
            )
              return fail(403);
            if (s.proof !== digest(secret + ':' + code)) {
              s.failures = (s.failures || 0) + 1;
              if (s.failures >= 5) clear(s);
              tx.update(ref, { slots: p.slots });
              return null;
            }
            if (action === 'preview')
              return {
                image: p.image,
                title: p.title,
                name: s.name,
                agency: p.agency,
                expires: s.expires,
              };
          }
          if (caller && action === 'invite') {
            const key = randomBytes(32).toString('hex'),
              pin = randomInt(100000, 1000000).toString();
            s.proof = digest(key + ':' + pin);
            s.expires = Math.min(now + 3 * day, p.until);
            s.failures = 0;
            tx.update(ref, { slots: p.slots });
            return { key, pin, expires: s.expires };
          }
          if (caller && action === 'revoke') clear(s);
          else if (action === 'accept' && req.body.consent === true) {
            if (caller && s.proof) return fail(409);
            s.ink = signatureInk(ink).map(points => ({points}));
            s.method = guest ? 'link' : 'admin';
            s.signedAt = now;
            clear(s);
          } else return fail();
          tx.update(ref, { slots: p.slots });
          return guest ? { signed: true } : summary(id, p);
        });
        if (!out) return fail(403);
        if (Buffer.isBuffer(out)) {
          res.set(
            'Content-Disposition',
            'attachment; filename="signed-certificate.pdf"',
          );
          res.type('application/pdf').send(out);
          return;
        }
        res.json(out);
      } catch (e: any) {
        const status = [400, 403, 409, 503].includes(e?.status)
          ? e.status
          : 503;
        res.status(status).json({
          error:
            status === 503
              ? 'Signing unavailable. Try again later.'
              : guest
                ? 'Invalid code, expired link or already signed.'
                : 'Check the request and refresh the signature list.',
        });
      }
    };
  }
  app.post('/api/certificates/signing', handler(false));
  app.post('/api/certificates/signing/guest', handler(true));
}
