// Comprobante para compartir (Chrome headless por CDP), contra una transferencia REAL de USDC en Base
// (pública, sólo lectura): lee monto/de/para/hora de la cadena, arma la imagen y la comparte
// (en headless no hay menú de compartir: cae a descargar). Se corre con tests/run-comprobante.sh.
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8859/dapp.html';
const CDP = 9420;
const sleep = ms => new Promise(r => setTimeout(r, ms));
setInterval(() => { }, 1000);
let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };

const wallet = ethers.Wallet.createRandom();
const INICIO = `
try { if (!sessionStorage.getItem('__sembrado')) { sessionStorage.setItem('__sembrado', '1');
      localStorage.setItem('xmtp-chat-wallet', '${wallet.privateKey}'); localStorage.setItem('chatwallet-lang', 'es');
      localStorage.setItem('cw-p2p-pago', '1');
      localStorage.setItem('cw-precios-usd', JSON.stringify({ USDC: 1, ETH: 3000, cuando: Date.now() + 864e5 }));
      localStorage.setItem('cw-precio-p2p-ARS', JSON.stringify({ iso: 'ARS', compra: 1450, venta: 1500, spread: 1, cuando: Date.now() + 864e5 })); } } catch (e) {}`;

const udir = fs.mkdtempSync(os.tmpdir() + '/cw-comprobante-chrome-');
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--remote-debugging-port=${CDP}`, `--user-data-dir=${udir}`, 'about:blank'], { stdio: 'ignore' });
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
  if (m.method === 'Page.javascriptDialogOpening') { console.log('  (diálogo: ' + m.params.message + ')'); ws.send(JSON.stringify({ id: ++mid, method: 'Page.handleJavaScriptDialog', params: { accept: true } })); }
  if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails?.exception?.description?.slice(0, 300));
};
const rpc = (method, params = {}) => new Promise(r => { const id = ++mid; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => { const r = await rpc('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
async function esperar(expr, ms = 30000, nombre = expr) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(250)) { try { const v = await ev(expr); if (v) return v; } catch { } }
  throw new Error('timeout: ' + nombre);
}
const foto = async (n) => { if (!process.env.SHOT) return; const r = await rpc('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.SHOT, n + '.png'), Buffer.from(r.result.data, 'base64')); };
await rpc('Page.enable'); await rpc('Runtime.enable');
await rpc('Emulation.setDeviceMetricsOverride', { width: 412, height: 900, deviceScaleFactor: 2, mobile: true });
await rpc('Page.addScriptToEvaluateOnNewDocument', { source: INICIO });

const vis = (id) => `(() => { const e = document.getElementById('${id}'); return !!e && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none' && (e.offsetParent !== null || getComputedStyle(e).position === 'fixed'); })()`;
const txt = (id) => `document.getElementById('${id}').textContent.replace(/\\s+/g, ' ').trim()`;
const escribir = (id, v) => ev(`(() => { const e = document.getElementById('${id}'); e.value = '${v}'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const red = (re) => ev(`(async () => { const i = optionsList.findIndex(o => ${re}.test(o.TOKEN_CHAIN_NAME)); await switchNetwork(i); return optionsList[i].TOKEN_CHAIN_NAME; })()`);
const abrir = async () => {
  await ev(`(() => { const m = document.getElementById('sendModal'); m.classList.add('hidden'); m.classList.remove('flex'); document.getElementById('sendBtn').click(); return true; })()`);
  await esperar(vis('amount') + ` || ${vis('amountFiat')}`, 5000, 'modal abierto');
};


const HASH = process.env.HASH || '0x6ce4dd4887f9bf4b6e2f5064d13caf14d21d5d5bbe10669cacd42e9b5afba22e';
const MONTO = process.env.MONTO || '55.04';
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`!!window.currentWallet && document.getElementById('sendBtn')?.offsetParent !== null`, 90000, 'wallet lista');
  await rpc('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: process.env.SHOT || os.tmpdir() }).catch(() => { });

  console.log('\n▶ Lo que dice la cadena');
  const d = await ev(`window.cwComprobanteDatos('${HASH}', '8453')`);
  ok(d.monto === MONTO, `monto leído del Transfer: ${d.monto}`);
  ok(d.simbolo === 'USDC', 'token USDC (del log, no del chat)');
  ok(/^0x[0-9a-fA-F]{40}$/.test(d.de) && /^0x[0-9a-fA-F]{40}$/.test(d.para), 'de y para del log');
  ok(d.ms > 1.7e12, 'hora del bloque', new Date(d.ms).toISOString());
  ok(d.red === 'Base' && d.explorer === 'https://basescan.org/tx/' + HASH, 'red y enlace al explorador');
  ok(d.fiat === null, 'sin pista: sin pesos');

  await ev(`window.cwCompPista('${HASH}', { fiat: { iso: 'ARS', monto: 1, dolar: 1500 }, monto: '5' }); true`);
  ok((await ev(`window.cwComprobanteDatos('${HASH}', '8453')`)).fiat === null, 'pesos de un monto que no coincide: se ignoran');
  const ars = Math.round(parseFloat(MONTO) * 1500);
  await ev(`window.cwCompPista('${HASH}', { fiat: { iso: 'ARS', monto: ${ars}, dolar: 1500 }, monto: '${MONTO}' }); true`);
  ok((await ev(`window.cwComprobanteDatos('${HASH}', '8453')`)).fiat?.monto === ars, 'pesos del mismo monto: van');

  console.log('\n▶ El comprobante en pantalla');
  await ev(`window.cwComprobanteAbrir('${HASH}', '8453'); true`);
  await esperar(vis('comprobanteImg'), 30000, 'imagen');
  ok(true, 'se arma la imagen');
  const dim = await ev(`(async () => { const i = document.getElementById('comprobanteImg'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; })()`);
  ok(dim[0] === 840 && dim[1] > 900 && dim[1] < 1400, 'tamaño 840 × alto justo', dim.join('×'));
  ok(await ev(vis('comprobanteCompartir')) && await ev(vis('comprobanteGuardar')), 'botones Compartir y Guardar');
  ok(await ev(`document.getElementById('comprobanteVer').href`) === 'https://basescan.org/tx/' + HASH, 'Ver en la red → basescan');
  if (process.env.SHOT) {
    const b64 = await ev(`(async () => { const r = await fetch(document.getElementById('comprobanteImg').src); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); })()`);
    fs.writeFileSync(path.join(process.env.SHOT, 'comprobante.png'), Buffer.from(b64, 'base64'));
  }
  await foto('modal');
  await ev(`document.getElementById('comprobanteCompartir').click(); true`);
  await esperar(`/descargado/i.test(document.body.innerText)`, 8000, 'toast descargado').catch(() => { });
  ok(/descargado/i.test(await ev(`document.body.innerText`)), 'sin menú de compartir (headless): lo descarga y avisa');
  await ev(`document.getElementById('comprobanteCerrar').click(); true`);
  ok(!await ev(vis('comprobanteModal')), 'cerrar');

  console.log('\n▶ Casos raros');
  await ev(`window.cwComprobanteAbrir('${HASH}', '999999'); true`);
  await esperar(`/no tenés esa red/i.test(document.getElementById('comprobanteEstado').textContent)`, 5000, 'red desconocida');
  ok(true, 'red que no tenés: lo dice');
  await ev(`document.getElementById('comprobanteCerrar').click(); true`);
  await ev(`window.cwComprobanteAbrir('0x' + '0'.repeat(64), '8453'); true`);
  await esperar(`/no aparece confirmada/i.test(document.getElementById('comprobanteEstado').textContent)`, 20000, 'tx inexistente');
  ok(true, 'hash que no existe: «todavía no aparece confirmada»');
  await ev(`document.getElementById('comprobanteCerrar').click(); true`);
  await ev(`window.cwComprobanteAbrir('<img src=x onerror=alert(1)>', '8453'); true`);
  await sleep(300);
  ok(!await ev(vis('comprobanteModal')), 'un hash con forma rara ni abre');
} catch (e) {
  ok(false, 'el test se cortó', e.message);
} finally {
  if (errores.length) console.log('errores de página:', errores.slice(0, 5));
  chrome.kill();
  console.log(`\n${fallas ? '❌ ' + fallas + ' fallas' : '✅ todo bien'}`);
  process.exit(fallas ? 1 : 0);
}
