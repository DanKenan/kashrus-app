import React, { useEffect, useRef, useState } from 'react';
import { apiFetch, sessionCredentialKey } from '../lib/api';

type Slot = {
  name: string;
  signedAt?: number;
  method?: string;
  expires?: number;
};
type Copy = { landscape?: boolean; title: string; image: string; slots: Slot[] };
type Packet = Copy & { id: string; created: number; until: number };
type Ink = number[][];
const button =
  'pressable min-h-11 rounded-lg border border-line-control bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-sunken disabled:opacity-50';
const primary =
  'pressable min-h-11 rounded-lg bg-ink px-4 py-2 font-semibold text-paper disabled:opacity-50';
const field =
  'min-h-11 w-full rounded-lg border border-line-control bg-surface px-3 text-base text-ink';
const card = 'space-y-3 rounded-xl border border-line bg-surface p-4';
const row = 'flex flex-wrap items-center gap-2';
const when = (time: number) => new Date(time).toLocaleString();
const err = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.';
async function request(body: Record<string, unknown>, guest = false) {
  const init: RequestInit = {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  const path = '/api/certificates/signing';
  const response = await (guest
    ? fetch(path + '/guest', { ...init, credentials: 'omit' })
    : apiFetch(path, init));
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => null))?.error ||
        'Signing unavailable. Refresh and try again.',
    );
  if (body.action === 'pdf') return response.blob();
  return response.json();
}

// Reuse is opt-in on this browser. Never save the password or export a reusable signature to a draft.
async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
async function save(key: string, password: string, ink: Ink) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await keyFor(password, salt),
    new TextEncoder().encode(JSON.stringify(ink)),
  );
  localStorage.setItem(
    key,
    JSON.stringify({
      salt: [...salt],
      iv: [...iv],
      data: [...new Uint8Array(cipher)],
    }),
  );
}
async function recall(key: string, password: string) {
  const stored = JSON.parse(localStorage.getItem(key) || 'null');
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(stored.iv) },
    await keyFor(password, new Uint8Array(stored.salt)),
    new Uint8Array(stored.data),
  );
  return JSON.parse(new TextDecoder().decode(data)) as Ink;
}
function Pad({
  agency,
  name,
  image,
  title,
  submit,
}: {
  agency: string;
  name: string;
  image: string;
  title: string;
  submit: (ink: Ink) => Promise<void>;
}) {
  const key =
    'shutfey:ink:' + JSON.stringify([agency, name.toLowerCase().trim()]);
  const [stored, setStored] = useState(() => {
    try {
      return !!localStorage.getItem(key);
    } catch {
      return false;
    }
  });
  const [remember, setRemember] = useState(false),
    [password, setPassword] = useState(''),
    [consent, setConsent] = useState(false);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [zoom, setZoom] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    ink = useRef<Ink>([]),
    pointer = useRef<number | null>(null);
  function paint() {
    const c = canvas.current!.getContext('2d')!;
    c.clearRect(0, 0, 600, 160);
    c.strokeStyle = getComputedStyle(canvas.current!).color;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const stroke of ink.current) {
      c.beginPath();
      for (let i = 0; i < stroke.length; i += 2)
        c.lineTo(stroke[i], stroke[i + 1]);
      c.stroke();
    }
  }
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current || busy) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(
      Math.max(0, Math.min(600, ((e.clientX - r.left) * 600) / r.width)),
    );
    const y = Math.round(
      Math.max(0, Math.min(160, ((e.clientY - r.top) * 160) / r.height)),
    );
    const s = ink.current[ink.current.length - 1];
    if (s[s.length - 2] === x && s[s.length - 1] === y) return;
    s.push(x, y);
    paint();
  }
  function end(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    ink.current = ink.current.filter((s) => s.length >= 4);
  }
  async function sign() {
    const data = ink.current.filter((s) => s.length >= 4);
    if (
      pointer.current !== null ||
      !data.some((s) => s.some((n, i) => Math.abs(n - s[i % 2]) > 4))
    )
      return setError('Draw your signature first.');
    if (data.length > 80 || data.flat().length > 5000)
      return setError('Too many strokes. Clear and try again.');
    if (remember && password.length < 10)
      return setError(
        'Choose at least 10 characters to protect your saved signature.',
      );
    setBusy(true);
    setError('');
    try {
      if (remember) {
        try {
          await save(key, password, data);
          setStored(true);
          setRemember(false);
        } catch {
          throw Error(
            'Could not save on this device. Uncheck Save to sign once.',
          );
        }
      }
      await submit(data);
    } catch (e) {
      setError(err(e));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{title}</h2>
      <p>
        Review this exact copy before signing as <b>{name}</b>. Changes require
        a new request.
      </p>
      <div className="overflow-auto rounded-lg border border-line">
        <img
          alt="Certificate to review"
          className={zoom ? 'max-w-none' : 'w-full'}
          width={zoom ? 900 : undefined}
          onLoad={() => setReady(true)}
          onError={() => setError('Cannot load certificate.')}
          src={'data:image/jpeg;base64,' + image}
        />
      </div>
      <button className={button} onClick={() => setZoom(!zoom)}>
        {zoom ? 'Fit to screen' : 'Enlarge certificate'}
      </button>
      <fieldset disabled={busy} className={card}>
        <legend className="font-semibold">Your signature · {name}</legend>
        <canvas
          aria-label="Draw your signature"
          className="w-full touch-none rounded-lg border border-line-control bg-surface"
          width={600}
          height={160}
          ref={canvas}
          onPointerDown={(e) => {
            if (busy || pointer.current !== null) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = e.pointerId;
            ink.current.push([]);
            setConsent(false);
            point(e);
          }}
          onPointerMove={point}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        />
        <div className={row}>
          <button
            className={button}
            onClick={() => {
              ink.current = [];
              pointer.current = null;
              setConsent(false);
              paint();
            }}
          >
            Clear
          </button>
          <button
            className={button}
            onClick={() => {
              ink.current.pop();
              pointer.current = null;
              setConsent(false);
              paint();
            }}
          >
            Undo
          </button>
        </div>
        {!stored && (
          <label className="block">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />{' '}
            Save my signature on this device for future approvals
          </label>
        )}
        {(stored || remember) && (
          <label className="block">
            Signature password
            <input
              className={field}
              autoComplete="off"
              type="password"
              placeholder="At least 10 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {stored && (
          <div className={row}>
            <button
              className={button}
              onClick={async () => {
                try {
                  ink.current = await recall(key, password);
                  paint();
                  setConsent(false);
                  setError('');
                  setPassword('');
                } catch {
                  setError('Could not unlock the saved signature.');
                }
              }}
            >
              Use saved signature
            </button>
            <button
              className={button}
              onClick={() => {
                if (confirm('Forget the saved signature on this device?')) {
                  localStorage.removeItem(key);
                  setStored(false);
                  setPassword('');
                }
              }}
            >
              Forget signature
            </button>
          </div>
        )}
        <label className="block">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />{' '}
          I am {name}. I approve this certificate and authorize my signature on
          this copy only.
        </label>
        <p className="text-sm">
          The agency receives the signed certificate. Saving on this device
          never grants permission to sign another copy.
        </p>
        {error && <p role="alert">{error}</p>}
        <button
          className={primary}
          disabled={!ready || !consent || busy}
          onClick={sign}
        >
          {busy ? 'Signing…' : 'Sign this certificate'}
        </button>
      </fieldset>
    </div>
  );
}
export function GuestSignature({ token }: { token: string }) {
  const [id, index, secret] = token.split('.'),
    slot = Number(index);
  const [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  const [copy, setCopy] = useState<{
    name: string;
    title: string;
    image: string;
    agency: string;
  } | null>(null);
  const args = { id, slot, secret, code };
  return (
    <main className="min-h-screen bg-paper p-4 text-ink">
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-xl font-bold">Shutfey · Certificate signature</h1>
        {done ? (
          <p role="status">
            Signed. Your signature has been returned to the agency. You can
            close this page.
          </p>
        ) : copy ? (
          <Pad
            {...copy}
            submit={async (ink) => {
              await request(
                { ...args, action: 'accept', consent: true, ink },
                true,
              );
              setCopy(null);
              setDone(true);
            }}
          />
        ) : (
          <form
            className={card}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setCopy(await request({ ...args, action: 'preview' }, true));
                setError('');
              } catch (ex) {
                setError(err(ex));
              }
            }}
          >
            <label>
              Enter the six-digit code from your agency
              <input
                className={field}
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button className={primary}>Review certificate</button>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
      </div>
    </main>
  );
}
export function SignatureDesk({
  agency,
  session,
  copy,
  close,
}: {
  agency: string;
  session: string | null;
  copy: Copy | null;
  close: () => void;
}) {
  const [items, setItems] = useState<Packet[]>([]),
    [current, setCurrent] = useState<Packet | null>(null);
  const [pending, setPending] = useState(copy),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [who, setWho] = useState<number | null>(null);
  const [invite, setInvite] = useState<{
    slot: number;
    url: string;
    pin: string;
    expires: number;
  } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  async function call(action: string, params: Record<string, unknown> = {}) {
    if (!session || session !== sessionCredentialKey())
      throw Error('Sign-in changed. Reopen the studio.');
    const result = await request({ action, agency, ...params });
    if (session !== sessionCredentialKey())
      throw Error('Sign-in changed. Reopen the studio.');
    return result;
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }
  async function list() {
    const result = await call('list');
    setItems(result.items);
    setCurrent(null);
    setInvite(null);
    setPending(null);
  }
  useEffect(() => {
    root.current?.focus();
    if (!copy) void run(list);
  }, []);
  useEffect(() => {
    root.current?.scrollTo(0, 0);
  }, [current?.id, who, invite, error]);
  const id = current?.id;
  const refresh = async () => {
    const data = await call('view', { id });
    setCurrent(data);
    if (invite && data.slots[invite.slot].signedAt) setInvite(null);
  };
  useEffect(() => {
    if (
      !current ||
      who !== null ||
      busy ||
      !current.slots.some((s) => s.expires)
    )
      return;
    const update = () => {
      if (document.visibilityState === 'visible') void run(refresh);
    };
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [current, who, busy, invite]);
  const link = async (slot: number) => {
    const r = await call('invite', { id, slot });
    setInvite({
      slot,
      pin: r.pin,
      expires: r.expires,
      url:
        location.origin + '/#certificate-sign=' + id + '.' + slot + '.' + r.key,
    });
    setCurrent(
      (p) =>
        p && {
          ...p,
          slots: p.slots.map((s, i) =>
            i === slot ? { ...s, expires: r.expires } : s,
          ),
        },
    );
  };
  return (
    <div
      ref={root}
      tabIndex={-1}
      className="absolute inset-0 z-50 overflow-auto bg-paper p-4 text-ink"
    >
      <div className="mx-auto max-w-xl space-y-4 pb-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Signatures</h2>
          <button className={button} aria-label="Close" onClick={close}>
            Close
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Working…</p>}
        {pending ? (
          <div className={card}>
            <h3 className="text-lg font-bold">{pending.title}</h3>
            <img
              alt="Review copy for signing"
              className="w-full"
              src={'data:image/jpeg;base64,' + pending.image}
            />
            <p>{pending.slots.map((s) => s.name).join(' · ')}</p>
            <p>
              Create a fixed copy for these signers. Your editable draft stays
              separate. Download the signed PDF within seven days.
            </p>
            <button
              className={primary}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const packet = await call('create', pending);
                  setPending(null);
                  setCurrent({ ...packet, image: pending.image });
                })
              }
            >
              Create signing copy
            </button>
          </div>
        ) : current && who !== null ? (
          <>
            <button className={button} onClick={() => setWho(null)}>
              Back
            </button>
            <Pad
              name={current.slots[who].name}
              title={current.title}
              agency={agency}
              image={current.image}
              submit={async (ink) => {
                const result = await call('accept', {
                  id,
                  slot: who,
                  ink,
                  consent: true,
                });
                setCurrent({ ...result, image: current.image });
                setWho(null);
              }}
            />
          </>
        ) : current ? (
          <>
            <div className={row}>
              <button
                className={button}
                disabled={busy}
                onClick={() => run(list)}
              >
                All requests
              </button>
              <button
                className={button}
                disabled={busy}
                onClick={() => run(refresh)}
              >
                Refresh status
              </button>
            </div>
            <h3 className="text-lg font-bold">{current.title}</h3>
            <p>Download by {when(current.until)}</p>
            {invite && (
              <div className={card}>
                <b>{current.slots[invite.slot].name}</b>
                <p>
                  Share only with this signer. Send the code separately. The
                  link works once, until {when(invite.expires)}.
                </p>
                <input
                  className={field}
                  aria-label="Signature link"
                  readOnly
                  value={invite.url}
                  onFocus={(e) => e.target.select()}
                />
                <div className={row}>
                  <button
                    className={button}
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(invite.url);
                        setError('Link copied.');
                      })
                    }
                  >
                    Copy link
                  </button>
                  {typeof navigator.share === 'function' && (
                    <button
                      className={button}
                      onClick={() =>
                        run(async () =>
                          navigator.share({
                            title: 'Review and sign',
                            url: invite.url,
                          }),
                        )
                      }
                    >
                      Share link
                    </button>
                  )}
                </div>
                <p>
                  Separate code · <b className="text-xl">{invite.pin}</b>
                </p>
                <p className="text-sm">
                  Copy these before leaving. Creating a new link replaces the
                  previous one.
                </p>
              </div>
            )}
            {current.slots.map((s, i) => (
              <div className={card} key={i}>
                <b>{s.name}</b>
                {s.signedAt ? (
                  <p>
                    Signed · {s.method === 'link' ? 'By link' : 'In person'} ·{' '}
                    {when(s.signedAt)}
                  </p>
                ) : (
                  <>
                    <p>
                      {s.expires
                        ? 'Link expires ' + when(s.expires)
                        : 'Awaiting signature'}
                    </p>
                    <div className={row}>
                      {!s.expires && (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() => setWho(i)}
                        >
                          Sign myself
                        </button>
                      )}
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() => run(() => link(i))}
                      >
                        {s.expires ? 'Replace link' : 'Create link'}
                      </button>
                      {s.expires && (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await call('revoke', { id, slot: i });
                              setInvite(null);
                              await refresh();
                            })
                          }
                        >
                          Revoke link
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
            {current.slots.every((s) => s.signedAt) && (
              <button
                className={primary}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const blob = await call('pdf', { id });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download =
                      current.title.replace(/[^\p{L}\p{N}-]+/gu, '_') +
                      '-signed.pdf';
                    document.body.append(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
                  })
                }
              >
                Download signed PDF
              </button>
            )}
            <details>
              <summary>Review original copy</summary>
              <img
                alt="Original before signing"
                src={'data:image/jpeg;base64,' + current.image}
              />
            </details>
            <button
              className={button}
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    'Permanently delete this copy and all its signatures?',
                  )
                )
                  void run(async () => {
                    await call('delete', { id });
                    await list();
                  });
              }}
            >
              Delete signing copy
            </button>
          </>
        ) : (
          <>
            <p>
              Signing copies are available for seven days. Open a request to
              sign, share or download.
            </p>
            <button
              className={button}
              disabled={busy}
              onClick={() => run(list)}
            >
              Refresh requests
            </button>
            {!busy && !items.length && !error && <p>No active requests.</p>}
            {items.map((p) => (
              <button
                key={p.id}
                className={card + ' block w-full text-left'}
                disabled={busy}
                onClick={() =>
                  run(async () => setCurrent(await call('view', { id: p.id })))
                }
              >
                <b>{p.title}</b>
                <p>
                  {p.slots.filter((s) => s.signedAt).length} of {p.slots.length}{' '}
                  signed · {when(p.created)}
                </p>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
