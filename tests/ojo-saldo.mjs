// El ojo de ocultar saldo también en Balances y en el Historial (Chrome headless por CDP):
// se muestra/oculta desde ahí, sin volver a la billetera, y los tres ojos quedan en sintonía.
// Se corre con tests/run-ojo-saldo.sh.
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8860/dapp.html';
const CDP = 9421;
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

const udir = fs.mkdtempSync(os.tmpdir() + '/cw-ojo-chrome-');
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


const abiertoEn = (id) => `!document.querySelector('#${id} .cw-ojo-abierto, #${id} #hideBalanceIconOpen')?.classList.contains('hidden')`;
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`!!window.currentWallet && document.getElementById('sendBtn')?.offsetParent !== null`, 90000, 'wallet lista');
  // Ocultar desde la billetera, como hasta ahora.
  await ev(`document.getElementById('hideBalanceBtn').click(); true`);
  ok(await ev(`!${abiertoEn('hideBalanceBtn')}`), 'ojo de la billetera: oculto');

  console.log('\n▶ Balances');
  await ev(`document.getElementById('balancesNavBtn').click(); true`);
  await esperar(vis('balHideBtn'), 8000, 'ojo en Balances');
  ok(true, 'Balances tiene su ojo');
  ok(await ev(`!${abiertoEn('balHideBtn')}`), '…que arranca tachado (saldo oculto)');
  await esperar(`/••••/.test(document.getElementById('balTotal').textContent)`, 20000, 'total oculto');
  ok(true, 'el total está como ••••');
  await foto('1-balances-oculto');
  await ev(`document.getElementById('balHideBtn').click(); true`);
  await esperar(`!/••••/.test(document.getElementById('balTotal').textContent)`, 20000, 'total visible');
  ok(true, 'tocar el ojo en Balances muestra el total ahí mismo', await ev(`document.getElementById('balTotal').textContent`));
  ok(await ev(abiertoEn('balHideBtn')) && await ev(abiertoEn('hideBalanceBtn')), 'y el ojo de la billetera acompaña');
  await foto('2-balances-visible');

  console.log('\n▶ Historial');
  await ev(`document.getElementById('historyNavBtn').click(); true`);
  await esperar(vis('histHideBtn'), 8000, 'ojo en Historial');
  ok(await ev(abiertoEn('histHideBtn')), 'el Historial tiene su ojo, en sintonía (abierto)');
  await ev(`document.getElementById('histHideBtn').click(); true`);
  ok(await ev(`!${abiertoEn('histHideBtn')}`) && await ev(`!${abiertoEn('balHideBtn')}`) && await ev(`!${abiertoEn('hideBalanceBtn')}`), 'ocultar desde el Historial: los tres ojos tachados');
  await foto('3-historial');
  await ev(`document.getElementById('histHideBtn').click(); true`);
  ok(await ev(abiertoEn('hideBalanceBtn')), 'y volver a mostrar desde ahí');
} catch (e) {
  ok(false, 'el test se cortó', e.message);
} finally {
  if (errores.length) console.log('errores de página:', errores.slice(0, 5));
  chrome.kill();
  console.log(`\n${fallas ? '❌ ' + fallas + ' fallas' : '✅ todo bien'}`);
  process.exit(fallas ? 1 : 0);
}
