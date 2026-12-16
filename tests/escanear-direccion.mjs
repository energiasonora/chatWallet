// Escanear una dirección (Chrome headless por CDP):
//  · en Enviar, el botón de escanear pone la dirección (y el monto de un ethereum:…?amount=);
//  · en la pantalla principal, una 0x suelta pregunta «Enviarle / Chatear» en vez de abrir un chat;
//  · los QR de ChatWallet y los contactos conocidos siguen entrando directo al chat.
// Se corre con tests/run-escanear-direccion.sh (buildea y sirve la web).
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8858/dapp.html';
const CDP = 9419;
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

const udir = fs.mkdtempSync(os.tmpdir() + '/cw-escanear-chrome-');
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

const RELAYER = '0xD2c5539eA53c2a7d8e9f1374faF56dd9699948B3';
const OTRA = '0x000000000000000000000000000000000000dEaD';
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`!!window.currentWallet && document.getElementById('sendBtn')?.offsetParent !== null`, 90000, 'wallet lista');

  console.log('\n▶ Enviar: botón de escanear');
  await abrir();
  ok(await ev(vis('scanForRecipientBtn')), 'el campo destinatario tiene botón de escanear');
  await foto('1-enviar-con-boton');
  await escribir('amount', '0.5');
  await ev(`document.getElementById('scanForRecipientBtn').click(); true`);
  await sleep(300);
  ok(!await ev(vis('sendModal')), 'al escanear se esconde Enviar');
  await ev(`void window.cwAlEscanear('${RELAYER}'); true`); await sleep(400);
  await sleep(300);
  ok(await ev(vis('sendModal')), 'vuelve Enviar');
  ok(await ev(`document.getElementById('recipientAddress').value`) === RELAYER, 'con la dirección escaneada');
  ok(await ev(`document.getElementById('amount').value`) === '0.5', 'sin perder el monto escrito');
  ok(await ev(`!window.cwHayContacto('${RELAYER}')`), 'no crea contacto ni abre chat');
  await foto('2-enviar-escaneado');

  await abrir();
  await ev(`document.getElementById('scanForRecipientBtn').click(); true`);
  await ev(`void window.cwAlEscanear('ethereum:${OTRA}@8453?amount=0.25'); true`); await sleep(400);
  await sleep(300);
  ok(await ev(`document.getElementById('recipientAddress').value`) === OTRA, 'ethereum:…@8453 → la dirección');
  ok(await ev(`document.getElementById('amount').value`) === '0.25', '…y el monto del QR (0.25)');

  await abrir();
  await ev(`document.getElementById('scanForRecipientBtn').click(); true`);
  await ev(`void window.cwAlEscanear('https://chatwallet.org/@vitalik.eth'); true`); await sleep(400);
  await sleep(300);
  ok(await ev(`document.getElementById('recipientAddress').value`) === 'vitalik.eth', 'un link chatwallet.org/@nombre.eth → nombre.eth');

  await abrir();
  await ev(`document.getElementById('scanForRecipientBtn').click(); true`);
  await ev(`void window.cwAlEscanear('hola que tal'); true`); await sleep(400);
  await sleep(300);
  ok(await ev(vis('sendModal')) && await ev(`document.getElementById('recipientAddress').value`) === '', 'un QR sin dirección vuelve a Enviar sin tocar nada');

  await abrir();
  await ev(`document.getElementById('scanForRecipientBtn').click(); true`);
  await ev(`document.getElementById('closeScannerBtn').click(); true`);
  await sleep(300);
  ok(await ev(vis('sendModal')), 'cerrar el escáner vuelve a Enviar');
  await ev(`document.getElementById('cancelSendBtn').click(); true`);

  console.log('\n▶ Pantalla principal: 0x suelta');
  const antes = 0;
  ev(`window.handleScannedData('${RELAYER}')`).catch(() => { });
  await esperar(vis('scanAddrChoiceModal'), 5000, 'pregunta');
  ok(true, 'una 0x suelta pregunta qué hacer');
  ok(await ev(txt('scanAddrChoiceAddr')) === RELAYER, 'muestra la dirección');
  ok(!await ev(`window.cwHayContacto('${RELAYER}') || window.cwHayContacto('${OTRA}')`), 'todavía no crea contacto');
  await sleep(1500);
  await foto('3-pregunta');
  await ev(`document.getElementById('scanAddrChoiceSend').click(); true`);
  await esperar(`document.getElementById('recipientAddress').value === '${RELAYER}'`, 5000, 'Enviar con la dirección');
  ok(await ev(vis('sendModal')) && !await ev(vis('scanAddrChoiceModal')), '«Enviarle» abre Enviar con la dirección puesta');
  ok(!await ev(`window.cwHayContacto('${RELAYER}') || window.cwHayContacto('${OTRA}')`), '…sin crear contacto');
  await foto('4-enviarle');
  await ev(`document.getElementById('cancelSendBtn').click(); true`);

  ev(`window.handleScannedData('ethereum:${OTRA}?amount=1.5')`).catch(() => { });
  await esperar(vis('scanAddrChoiceModal'), 5000, 'pregunta 2');
  await ev(`document.getElementById('scanAddrChoiceSend').click(); true`);
  await esperar(`document.getElementById('amount').value === '1.5'`, 5000, 'monto 1.5');
  ok(await ev(`document.getElementById('recipientAddress').value`) === OTRA, 'ethereum:…?amount=1.5 → Enviar con dirección y monto');
  await ev(`document.getElementById('cancelSendBtn').click(); true`);

  ev(`window.handleScannedData('${OTRA}')`).catch(() => { });
  await esperar(vis('scanAddrChoiceModal'), 5000, 'pregunta 3');
  await ev(`document.getElementById('scanAddrChoiceClose').click(); true`);
  await sleep(300);
  ok(!await ev(vis('scanAddrChoiceModal')) && !await ev(`window.cwHayContacto('${RELAYER}') || window.cwHayContacto('${OTRA}')`), '✕ cierra sin hacer nada');

  ev(`window.handleScannedData('${OTRA}')`).catch(() => { });
  await esperar(vis('scanAddrChoiceModal'), 5000, 'pregunta 4');
  ev(`document.getElementById('scanAddrChoiceChat').click(); true`).catch(() => { });
  await esperar(`window.cwHayContacto('${OTRA}')`, 8000, 'contacto creado');
  ok(true, '«Chatear» crea el contacto y abre el chat como antes');

  console.log('\n▶ Lo que ya era de ChatWallet entra directo');
  ev(`window.handleScannedData('${OTRA}')`).catch(() => { });
  await sleep(800);
  ok(!await ev(vis('scanAddrChoiceModal')), 'un contacto conocido no pregunta');
  const otra2 = ethers.Wallet.createRandom().address;
  ev(`window.handleScannedData('https://chatwallet.org/dapp?address=${otra2}')`).catch(() => { });
  await sleep(800);
  ok(!await ev(vis('scanAddrChoiceModal')), 'el QR de una ChatWallet (link ?address=) no pregunta');
  await esperar(`window.cwHayContacto('${otra2}')`, 8000, 'contacto link').catch(() => { });
  ok(await ev(`window.cwHayContacto('${otra2}')`), '…y crea el contacto directo');
} catch (e) {
  ok(false, 'el test se cortó', e.message);
} finally {
  if (errores.length) console.log('errores de página:', errores.slice(0, 5));
  chrome.kill();
  console.log(`\n${fallas ? '❌ ' + fallas + ' fallas' : '✅ todo bien'}`);
  process.exit(fallas ? 1 : 0);
}
