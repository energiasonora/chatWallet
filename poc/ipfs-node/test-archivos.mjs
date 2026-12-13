// Prueba la lista de Archivos de upload-server.mjs (etiqueta opaca, índice cifrado, agregar por
// CID, despinear y liberar) contra un Kubo FALSO (no toca ningún nodo real).
//   unset NODE_OPTIONS; node poc/ipfs-node/test-archivos.mjs
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const DIR = fileURLToPath(new URL('.', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'cw-archivos-'));
const PLANES = join(tmp, 'espacio-planes.json');
const ARCH = join(tmp, 'archivos.json');
const KPORT = 45011, UPORT = 43110;
const U = `http://127.0.0.1:${UPORT}`;

// Kubo falso: el CID sale del sha256 del cuerpo multipart (mismo contenido → mismo CID).
const pins = new Set(['bafsitio' + 'a'.repeat(30)]); // algo del sitio, pineado de antes
const sizes = new Map([['bafsitio' + 'a'.repeat(30), 1234]]);
const rms = [];
const kubo = createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    const arg = u.searchParams.get('arg');
    if (u.pathname === '/api/v0/add') {
      const body = Buffer.concat(chunks);
      const cid = 'bafy' + createHash('sha256').update(body.subarray(body.indexOf('\r\n\r\n') + 4, body.lastIndexOf('\r\n--'))).digest('hex').slice(0, 40).replace(/[0189]/g, 'z');
      if (u.searchParams.get('only-hash') !== 'true') { pins.add(cid); }
      res.end(JSON.stringify({ Hash: cid }) + '\n');
    } else if (u.pathname === '/api/v0/repo/stat') res.end(JSON.stringify({ RepoSize: 1, StorageMax: 100 }));
    else if (u.pathname === '/api/v0/pin/ls') {
      if (pins.has(arg)) res.end(JSON.stringify({ Keys: { [arg]: { Type: 'recursive' } } }));
      else { res.statusCode = 500; res.end(JSON.stringify({ Message: 'not pinned' })); }
    } else if (u.pathname === '/api/v0/pin/rm') { rms.push(arg); pins.delete(arg); res.end('{}'); }
    else if (u.pathname === '/api/v0/files/stat') res.end(JSON.stringify({ Type: 'file', Size: sizes.get(arg.replace('/ipfs/', '')) || 99 }));
    else { res.statusCode = 404; res.end(); }
  });
}).listen(KPORT);

const W = () => ethers.Wallet.createRandom();
const yo = W(), tag = W();              // la wallet y su etiqueta derivada
writeFileSync(PLANES, JSON.stringify({ [yo.address.toLowerCase()]: { bytes: 1e9, used: 0, until: '2099-01-01' } }));

const srv = spawn(process.execPath, [join(DIR, 'upload-server.mjs')], {
  env: { ...process.env, KUBO_API: `http://127.0.0.1:${KPORT}`, UPLOAD_PORT: String(UPORT), ESPACIO_PLANES: PLANES, ARCHIVOS_FILE: ARCH },
  stdio: ['ignore', 'pipe', 'pipe'],
});
srv.stderr.on('data', (d) => process.env.VERBOSE && process.stderr.write(d));
await new Promise((ok) => srv.stdout.on('data', (d) => String(d).includes('upload server') && ok()));

let fallas = 0;
const ok = (nombre, cond, extra = '') => { if (!cond) fallas++; console.log(`${cond ? '✓' : '✗'} ${nombre}${extra ? ' — ' + extra : ''}`); };
const used = () => JSON.parse(readFileSync(PLANES, 'utf8'))[yo.address.toLowerCase()].used;

async function subir(wallet, bytes, { conTag = tag, tagFirma } = {}) {
  const sha = createHash('sha256').update(bytes).digest('hex');
  const msg = `ipfs-upload:${sha}:${bytes.length}`;
  const headers = { 'content-type': 'application/octet-stream', 'x-address': wallet.address, 'x-signature': await wallet.signMessage(msg), 'x-sha256': sha, 'x-size': String(bytes.length) };
  if (conTag) { headers['x-tag'] = conTag.address; headers['x-tag-signature'] = tagFirma ?? await conTag.signMessage(msg); }
  const r = await fetch(`${U}/api/ipfs/upload`, { method: 'POST', headers, body: bytes });
  return { status: r.status, ...(await r.json()) };
}
async function lista(t = tag, firmante = t) {
  const ts = Date.now();
  const r = await fetch(`${U}/api/archivos/${t.address}`, { headers: { 'x-ts': String(ts), 'x-signature': await firmante.signMessage(`cw-archivos:${t.address.toLowerCase()}:${ts}`) } });
  return { status: r.status, ...(await r.json()) };
}
const post = async (ruta, body) => { const r = await fetch(`${U}${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
async function despinear(cid, { t = tag, w = yo, sinWallet } = {}) {
  const ts = Date.now(); const msg = `cw-despinear:${cid}:${ts}`;
  return post('/api/archivos/despinear', { tag: t.address, cid, ts, signature: await t.signMessage(msg), ...(sinWallet ? {} : { address: w.address, walletSignature: await w.signMessage(msg) }) });
}
async function adoptar(cid, t = tag) { const ts = Date.now(); return post('/api/archivos/adoptar', { tag: t.address, cid, ts, signature: await t.signMessage(`cw-adoptar:${cid}:${ts}`) }); }
async function indice(idx, ts = Date.now(), t = tag) {
  const sha = createHash('sha256').update(idx).digest('hex');
  return post('/api/archivos/indice', { tag: t.address, idx, ts, signature: await t.signMessage(`cw-archivos-idx:${sha}:${ts}`) });
}

// ── Subir con etiqueta ──
const A = randomBytes(3000), B = randomBytes(5000);
const ra = await subir(yo, A), rb = await subir(yo, B);
ok('sube A y B con etiqueta', ra.status === 200 && rb.status === 200);
ok('el plan cuenta 8000 bytes', used() === 8000, String(used()));
let l = await lista();
ok('la lista tiene los dos, con tamaño y plan', l.pins.length === 2 && l.pins.every((p) => p.plan) && l.pins.find((p) => p.cid === ra.cid)?.size === 3000);
const disco = readFileSync(ARCH, 'utf8');
ok('el disco de la lista no menciona la wallet', !disco.toLowerCase().includes(yo.address.slice(2).toLowerCase()));
ok('etiqueta con firma falsa → 401', (await subir(yo, randomBytes(10), { tagFirma: await W().signMessage('x') })).status === 401);
ok('sin etiqueta (respaldo) sube igual y no se anota', (await subir(yo, randomBytes(100), { conTag: null })).status === 200 && (await lista()).pins.length === 2);
ok('leer la lista con firma de otro → 401', (await lista(tag, W())).status === 401);

// ── Índice cifrado ──
const t1 = Date.now();
ok('guarda el índice', (await indice('CIFRADO-1', t1)).status === 200);
ok('índice más viejo → 409', (await indice('CIFRADO-0', t1 - 10)).status === 409);
l = await lista();
ok('la lista devuelve el índice', l.idx === 'CIFRADO-1' && l.idxTs === t1);

// ── Despinear y liberar ──
let d = await despinear(ra.cid);
ok('despinear A devuelve 3000 y lo despinea de Kubo', d.status === 200 && d.liberado === 3000 && d.despineado && rms.includes(ra.cid));
ok('el plan queda en 5000 (+100 del respaldo sin lista)', used() === 5100, String(used()));
ok('despinear A otra vez → 404', (await despinear(ra.cid)).status === 404);
ok('despinear con plan pero sin firma de la wallet → 401', (await despinear(rb.cid, { sinWallet: true })).status === 401);
ok('despinear B con la etiqueta de otro → 404', (await despinear(rb.cid, { t: W() })).status === 404);

// ── Mismo contenido en dos listas: se despinea sólo cuando no lo tiene nadie ──
const otro = W(), tagOtro = W();
writeFileSync(PLANES, JSON.stringify({ ...JSON.parse(readFileSync(PLANES, 'utf8')), [otro.address.toLowerCase()]: { bytes: 1e9, used: 0, until: '2099-01-01' } }));
await new Promise((r) => setTimeout(r, 20));
const rb2 = await subir(otro, B, { conTag: tagOtro });
ok('otro sube el mismo B → mismo CID', rb2.cid === rb.cid);
rms.length = 0;
d = await despinear(rb.cid);
ok('yo despineo B: me devuelve el espacio pero sigue pineado para el otro', d.liberado === 5000 && !d.despineado && !rms.length);
d = await despinear(rb.cid, { t: tagOtro, w: otro });
ok('el otro despinea B: ahora sí sale de Kubo', d.despineado && rms.includes(rb.cid));

// ── Contenido que ya estaba pineado (sitio) nunca se despinea ──
const SITIO = 'bafsitio' + 'a'.repeat(30);
const rs = await adoptar(SITIO);
ok('agregar por CID algo del nodo', rs.status === 200 && rs.size === 1234);
ok('agregar por CID algo que no está → 404', (await adoptar('bafy' + 'q'.repeat(50))).status === 404);
ok('agregar algo que no es CID → 400', (await adoptar('hola')).status === 400);
l = await lista();
ok('aparece como agregado a mano, sin plan', l.pins.some((p) => p.cid === SITIO && p.adoptado && !p.plan));
rms.length = 0;
const u0 = used();
d = await despinear(SITIO);
ok('quitarlo: no lo despinea ni toca el plan', d.status === 200 && !d.despineado && !rms.length && used() === u0);

// ── Persistencia ──
srv.kill(); await new Promise((r) => srv.on('exit', r));
const srv2 = spawn(process.execPath, [join(DIR, 'upload-server.mjs')], {
  env: { ...process.env, KUBO_API: `http://127.0.0.1:${KPORT}`, UPLOAD_PORT: String(UPORT), ESPACIO_PLANES: PLANES, ARCHIVOS_FILE: ARCH }, stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((r) => srv2.stdout.on('data', (x) => String(x).includes('upload server') && r()));
l = await lista();
ok('tras reiniciar sigue el índice', l.idx === 'CIFRADO-1');

// ── espacio.mjs descontar ──
const out = execFileSync(process.execPath, [join(DIR, 'espacio.mjs'), 'descontar', otro.address, '0.001'], { env: { ...process.env, ESPACIO_PLANES: PLANES } }).toString();
ok('espacio.mjs descontar', /usado/.test(out), out.trim());

srv2.kill(); kubo.close();
console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien');
process.exit(fallas ? 1 : 0);
