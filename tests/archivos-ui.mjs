// Pestaña Archivos de punta a punta (Chrome headless por CDP) contra el upload-server REAL con un
// Kubo FALSO. La página cree que habla con backup/gateway.chatwallet.org: se desvía al local.
// Se corre con tests/run-archivos-ui.sh (buildea y sirve la web).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, webcrypto } from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8855/dapp.html';
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const KPORT = 45021, UPORT = 43120, CDP = 9416;
const sleep = ms => new Promise(r => setTimeout(r, ms));
setInterval(() => { }, 1000);
let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };

// ── Kubo falso: add/pin/ls/pin/rm/files/stat + gateway /ipfs/<cid> ──
const datos = new Map(), pins = new Set(), rms = [];
const cidDe = (b) => 'bafy' + createHash('sha256').update(b).digest('hex').slice(0, 40).replace(/[0189]/g, 'z');
function pinear(bytes) { const c = cidDe(bytes); datos.set(c, Buffer.from(bytes)); pins.add(c); return c; }
const kubo = createServer((req, res) => {
  const chunks = []; req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const u = new URL(req.url, 'http://x'), arg = u.searchParams.get('arg');
    res.setHeader('access-control-allow-origin', '*');
    if (u.pathname === '/api/v0/add') {
      const body = Buffer.concat(chunks);
      const file = body.subarray(body.indexOf('\r\n\r\n') + 4, body.lastIndexOf('\r\n--'));
      const cid = cidDe(file);
      if (u.searchParams.get('only-hash') !== 'true') { datos.set(cid, Buffer.from(file)); pins.add(cid); }
      res.end(JSON.stringify({ Hash: cid }) + '\n');
    } else if (u.pathname === '/api/v0/repo/stat') res.end(JSON.stringify({ RepoSize: 1, StorageMax: 100 }));
    else if (u.pathname === '/api/v0/pin/ls') {
      if (pins.has(arg)) res.end(JSON.stringify({ Keys: { [arg]: { Type: 'recursive' } } }));
      else { res.statusCode = 500; res.end('{"Message":"not pinned"}'); }
    } else if (u.pathname === '/api/v0/pin/rm') { rms.push(arg); pins.delete(arg); res.end('{}'); }
    else if (u.pathname === '/api/v0/files/stat') res.end(JSON.stringify({ Type: 'file', Size: datos.get(arg.replace('/ipfs/', ''))?.length || 0 }));
    else if (u.pathname.startsWith('/ipfs/')) {
      const d = datos.get(u.pathname.slice(6));
      if (!d) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-length', d.length); res.end(d);
    } else { res.statusCode = 404; res.end(); }
  });
}).listen(KPORT);

// ── La wallet, su plan, y lo subido "antes" (sin lista) ──
const wallet = ethers.Wallet.createRandom();
const addr = wallet.address.toLowerCase();
const tmp = fs.mkdtempSync(os.tmpdir() + '/cw-arch-ui-');
const PLANES = path.join(tmp, 'planes.json'), ARCH = path.join(tmp, 'archivos.json');
// PNG de 1×1 relleno hasta ~2 MB, cifrado como los privados de siempre: el huérfano a recuperar.
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc0f01f0005000201e5274fe50000000049454e44ae426082', 'hex');
const pngGrande = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
const k = await webcrypto.subtle.importKey('raw', await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(wallet.privateKey)), { name: 'AES-GCM' }, false, ['encrypt']);
const iv = webcrypto.getRandomValues(new Uint8Array(12));
const huerfano = pinear(Buffer.concat([iv, Buffer.from(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, pngGrande))]));
const viejoLocal = pinear(Buffer.from('un texto público subido desde este teléfono hace meses\n'));
const otroSitio = pinear(Buffer.from('video de la landing'));
fs.writeFileSync(PLANES, JSON.stringify({ [addr]: { bytes: 1024 ** 3, used: datos.get(huerfano).length + datos.get(viejoLocal).length, until: '2099-01-01' } }));
const usado = () => JSON.parse(fs.readFileSync(PLANES, 'utf8'))[addr].used;

const NODE = process.execPath;
const srv = spawn(NODE, [path.join(ROOT, 'poc/ipfs-node/upload-server.mjs')], {
  env: { ...process.env, KUBO_API: `http://127.0.0.1:${KPORT}`, UPLOAD_PORT: String(UPORT), ESPACIO_PLANES: PLANES, ARCHIVOS_FILE: ARCH }, stdio: ['ignore', 'pipe', 'pipe'],
});
srv.stderr.on('data', d => process.env.VERBOSE && process.stderr.write(d));
await new Promise(r => srv.stdout.on('data', d => String(d).includes('upload server') && r()));

// ── Chrome ──
const historialViejo = JSON.stringify([{ name: 'nota-vieja.txt', size: 55, cid: viejoLocal, isPrivate: false, date: '2026-09-01T12:00:00Z' }]);
const INICIO = `
try { localStorage.setItem('xmtp-chat-wallet', '${wallet.privateKey}'); localStorage.setItem('chatwallet-lang', 'es');
      if (!sessionStorage.getItem('sembrado')) { localStorage.setItem('chatwallet_ipfs_uploads', ${JSON.stringify(historialViejo)}); sessionStorage.setItem('sembrado', '1'); } } catch (e) {}
window.confirm = () => true;
const fetchReal = window.fetch.bind(window);
window.fetch = (url, opts) => {
  const u = typeof url === 'string' ? url : (url && url.url) || '';
  if (u.startsWith('https://backup.chatwallet.org/')) return fetchReal(u.replace('https://backup.chatwallet.org', 'http://127.0.0.1:${UPORT}'), opts);
  if (u.startsWith('https://gateway.chatwallet.org/')) return fetchReal(u.replace('https://gateway.chatwallet.org', 'http://127.0.0.1:${KPORT}'), opts);
  return fetchReal(url, opts);
};`;
const dir = fs.mkdtempSync(os.tmpdir() + '/cw-arch-chrome-');
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${CDP}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
let ws, mid = 0; const pend = new Map();
for (let i = 0; i < 60 && !ws; i++) {
  await sleep(500);
  try { const pg = (await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json()).find(t => t.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch { }
}
await new Promise(r => ws.onopen = r);
const errores = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails?.exception?.description?.slice(0, 200));
  if (m.method === 'Runtime.consoleAPICalled' && (process.env.VERBOSE || /archivos/.test(JSON.stringify(m.params.args)))) console.log('  [page]', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
const rpc = (method, params = {}) => new Promise(r => { const id = ++mid; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => { const r = await rpc('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
async function esperar(expr, ms = 30000, nombre = expr) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(250)) { try { const v = await ev(expr); if (v) return v; } catch { } }
  throw new Error('timeout: ' + nombre);
}
await rpc('Page.enable'); await rpc('Runtime.enable'); await rpc('DOM.enable');
await rpc('Emulation.setDeviceMetricsOverride', { width: 412, height: 900, deviceScaleFactor: 2, mobile: true });
await rpc('Page.addScriptToEvaluateOnNewDocument', { source: INICIO });

const foto = async (n) => { if (!process.env.SHOT) return; const r = await rpc('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.SHOT, n + '.png'), Buffer.from(r.result.data, 'base64')); };
const filas = `[...document.querySelectorAll('#ipfsHistory button[data-acc="ver"]')].map(b => b.innerText.replace(/\\s+/g, ' '))`;
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`document.querySelector('[data-view="documentView"]')?.classList.contains('hidden') === false && !!window.currentWallet`, 90000, 'pestaña Archivos visible');
  await ev(`document.querySelector('[data-view="documentView"]').click()`);

  // 1. La lista vieja de este teléfono pasa al nodo
  await esperar(`${filas}.some(t => t.includes('nota-vieja.txt'))`, 30000, 'migración');
  ok(true, 'la lista local vieja aparece, ahora desde el nodo');
  ok(await ev(`localStorage.getItem('chatwallet_ipfs_uploads') === null`), 'la lista local vieja se borró del teléfono');

  // 2. El resumen explica lo usado que no está en la lista (el huérfano de ~2 MB)
  await esperar(`!document.getElementById('ipfsListaResumen').classList.contains('hidden')`, 15000, 'resumen');
  ok(/2[.,]\d+ MB de lo usado no están en la lista/.test(await ev(`document.getElementById('ipfsListaResumen').textContent`)), 'dice cuánto de lo usado no está en la lista', await ev(`document.getElementById('ipfsListaResumen').textContent`));

  // 3. Subir un archivo privado por la pestaña
  const archivo = path.join(tmp, 'contrato secreto.txt');
  fs.writeFileSync(archivo, 'Cláusula 1: nadie más lo puede leer.\n');
  const { root } = (await rpc('DOM.getDocument')).result;
  const { nodeId } = (await rpc('DOM.querySelector', { nodeId: root.nodeId, selector: '#ipfsFileInput' })).result;
  await ev(`document.getElementById('ipfsPrivateToggle').checked = true`);
  await rpc('DOM.setFileInputFiles', { nodeId, files: [archivo] });
  await esperar(`!document.getElementById('ipfsControls').classList.contains('hidden')`, 5000, 'cola');
  const u0 = usado();
  await ev(`document.getElementById('ipfsUploadBtn').click()`);
  await esperar(`${filas}.some(t => t.includes('contrato secreto.txt') && t.includes('privado'))`, 30000, 'subido en la lista');
  ok(usado() > u0, 'el plan contó la subida', `${u0} → ${usado()}`);
  const disco = fs.readFileSync(ARCH, 'utf8');
  ok(!disco.toLowerCase().includes(addr.slice(2)) && !disco.includes('contrato') && !disco.includes('nota-vieja'), 'el disco del nodo no tiene la wallet ni los nombres');

  // 4. + CID: recuperar el huérfano y verlo (es privado: se descubre al descifrar)
  await ev(`document.getElementById('ipfsAddCidBtn').click()`);
  await ev(`document.getElementById('ipfsAddCidInput').value = 'https://gateway.chatwallet.org/ipfs/${huerfano}?filename=x'; document.getElementById('ipfsAddCidRow').requestSubmit()`);
  await esperar(`${filas}.some(t => t.includes('Agregado por CID'))`, 15000, 'agregado por CID');
  ok(true, '+ CID acepta un link de gateway y suma el archivo');
  ok(await esperar(`document.getElementById('ipfsListaResumen').classList.contains('hidden')`, 10000, 'resumen se va'), 'con el huérfano en la lista, el resumen ya no aparece');
  await ev(`document.querySelector('#ipfsHistory button[data-acc="ver"][data-cid="${huerfano}"]').click()`);
  await esperar(`!!document.querySelector('#archVisor img')`, 30000, 'visor con la imagen');
  ok(true, 'el huérfano se descifra y se ve en la app como imagen');
  const info = await ev(`document.querySelector('#archVisor [data-v="info"]').textContent`);
  ok(/image\/png/.test(info) && /privado/.test(info), 'el visor dice tipo y privado', info);
  await ev(`document.querySelector('#archVisor [data-v="cerrar"]').click()`);
  await esperar(`${filas}.some(t => t.includes('Agregado por CID') && t.includes('privado'))`, 10000, 'índice aprende privado');
  ok(true, 'lo aprendido (privado, tipo) queda en el índice');

  // 5. Ver el privado subido (texto)
  const cidContrato = await ev(`[...document.querySelectorAll('#ipfsHistory button[data-acc="ver"]')].find(b => b.innerText.includes('contrato')).dataset.cid`);
  await ev(`document.querySelector('#ipfsHistory button[data-acc="ver"][data-cid="${cidContrato}"]').click()`);
  await esperar(`document.querySelector('#archVisor pre')?.textContent.includes('Cláusula 1')`, 15000, 'visor texto');
  ok(true, 'el privado subido se ve descifrado (texto)');
  await ev(`document.querySelector('#archVisor [data-v="cerrar"]').click()`);

  // 6. Otro "dispositivo": sin nada local, la lista viene entera del nodo
  await ev(`(() => { const pk = localStorage.getItem('xmtp-chat-wallet'); localStorage.clear(); localStorage.setItem('xmtp-chat-wallet', pk); localStorage.setItem('chatwallet-lang','es'); })()`);
  await ev(`window.__viejo = 1`);
  await rpc('Page.reload');
  await esperar(`!window.__viejo && document.readyState === 'complete'`, 30000, 'recarga');
  await esperar(`document.querySelector('[data-view="documentView"]')?.classList.contains('hidden') === false && !!window.currentWallet`, 90000, 'pestaña tras recargar');
  await ev(`document.querySelector('[data-view="documentView"]').click()`);
  await esperar(`${filas}.length === 3`, 30000, '3 filas tras recargar');
  const t = await ev(filas);
  await ev(`document.getElementById('ipfsHistory').scrollIntoView()`); await sleep(300); await foto('lista');
  ok(t.some(x => x.includes('contrato secreto.txt')) && t.some(x => x.includes('nota-vieja.txt')), 'otro dispositivo ve los nombres (descifrados acá)', t.length);

  // 7. ✕ despinea y devuelve el espacio
  const u1 = usado();
  await ev(`document.querySelector('#ipfsHistory button[data-acc="quitar"][data-cid="${cidContrato}"]').click()`);
  await esperar(`!${filas}.some(t => t.includes('contrato'))`, 15000, 'sale de la lista');
  ok(usado() < u1 && rms.includes(cidContrato), '✕ despinea de Kubo y devuelve el espacio', `${u1} → ${usado()}`);
  // Lo agregado por CID: sale de la lista, no se despinea (el nodo no sabe quién lo subió)
  rms.length = 0;
  await ev(`document.querySelector('#ipfsHistory button[data-acc="quitar"][data-cid="${viejoLocal}"]').click()`);
  await esperar(`!${filas}.some(t => t.includes('nota-vieja'))`, 15000, 'viejo sale de la lista');
  ok(!rms.length && pins.has(viejoLocal), 'lo agregado por CID sale de la lista sin despinearse');
  ok(pins.has(otroSitio), 'lo del sitio sigue pineado');

  // 8. El visor entra en una pantalla chica
  await rpc('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
  await ev(`document.querySelector('#ipfsHistory button[data-acc="ver"][data-cid="${huerfano}"]').click()`);
  await esperar(`!!document.querySelector('#archVisor img')?.complete`, 30000, 'img chica');
  await sleep(300); await foto('visor-320');
  const caja = await ev(`(() => { const v = document.getElementById('archVisor').getBoundingClientRect(); const i = document.querySelector('#archVisor img').getBoundingClientRect(); const top = document.elementFromPoint(160, 30)?.closest('#archVisor'); return { w: v.width, h: v.height, iw: i.right <= 320, ih: i.bottom <= 568, arriba: !!top, sw: document.documentElement.scrollWidth }; })()`);
  ok(caja.w === 320 && caja.h === 568 && caja.iw && caja.ih && caja.arriba, 'el visor ocupa la pantalla y queda arriba en 320×568', JSON.stringify(caja));
} catch (e) {
  ok(false, 'el recorrido se cortó', e.message);
  if (process.env.VERBOSE) console.log(await ev(`document.getElementById('ipfsHistory').innerText`).catch(() => ''));
}
if (errores.length) console.log('Excepciones de la página:', errores.slice(0, 5));
chrome.kill(); srv.kill(); kubo.close();
console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien');
process.exit(fallas ? 1 : 0);
