// Enviar con P2P.me activo: el monto también en pesos (Chrome headless por CDP).
// Cotizaciones sembradas (dólar P2P.me 1500, ETH US$ 3000): no depende de la red.
// Se corre con tests/run-envio-pesos.sh (buildea y sirve la web).
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8857/dapp.html';
const CDP = 9418;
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

const udir = fs.mkdtempSync(os.tmpdir() + '/cw-envio-chrome-');
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${CDP}`, `--user-data-dir=${udir}`, 'about:blank'], { stdio: 'ignore' });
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

const vis = (id) => `(() => { const e = document.getElementById('${id}'); return !!e && !e.classList.contains('hidden') && e.offsetParent !== null; })()`;
const txt = (id) => `document.getElementById('${id}').textContent.replace(/\\s+/g, ' ').trim()`;
const escribir = (id, v) => ev(`(() => { const e = document.getElementById('${id}'); e.value = '${v}'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const red = (re) => ev(`(async () => { const i = optionsList.findIndex(o => ${re}.test(o.TOKEN_CHAIN_NAME)); await switchNetwork(i); return optionsList[i].TOKEN_CHAIN_NAME; })()`);
const abrir = async () => {
  await ev(`(() => { const m = document.getElementById('sendModal'); m.classList.add('hidden'); m.classList.remove('flex'); document.getElementById('sendBtn').click(); return true; })()`);
  await esperar(vis('amount') + ` || ${vis('amountFiat')}`, 5000, 'modal abierto');
};
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`!!window.currentWallet && document.getElementById('sendBtn')?.offsetParent !== null`, 90000, 'wallet lista');
  const nUsdc = await red(/^USDC on Base$/);
  await abrir();
  await esperar(vis('amountEq'), 8000, 'línea en pesos');
  ok(true, `con P2P.me activo aparece la línea en pesos (${nUsdc})`);
  ok(await ev(txt('amountSufijo')) === 'USDC', 'el monto lleva el sufijo del token', await ev(txt('amountSufijo')));
  await escribir('amount', '12.5');
  ok(/≈ \$\s?18\.750 ARS/.test(await ev(txt('amountEqV'))), '12,5 USDC ≈ $ 18.750 ARS', await ev(txt('amountEqV')));
  ok(/dólar P2P\.me \$\s?1\.500/.test(await ev(txt('amountEqNota'))), 'dice a qué dólar', await ev(txt('amountEqNota')));
  ok(await ev(txt('amountSwap')) === '⇅ ARS', 'botón ⇅ ARS');
  await foto('envio-usdc');

  await ev(`document.getElementById('amountSwap').click()`);
  ok(await ev(vis('amountFiat')) && !await ev(vis('amount')), '⇅: se escribe en pesos');
  ok(await ev(`document.getElementById('amountFiat').value`) === '18750', '…arrancando con lo que ya había (18750)');
  await escribir('amountFiat', '20000');
  ok(await ev(`document.getElementById('amount').value`) === '13.333333', '$ 20.000 → se envían 13,333333 USDC', await ev(`document.getElementById('amount').value`));
  ok(/^= 13,333333 USDC$/.test(await ev(txt('amountEqV'))), 'debajo, los USDC que salen', await ev(txt('amountEqV')));
  ok(/se envía esto/.test(await ev(txt('amountEqNota'))), '…«se envía esto»');
  ok(await ev(txt('amountSufijo')) === 'ARS' && await ev(txt('amountSwap')) === '⇅ USDC', 'sufijo ARS y botón ⇅ USDC');
  await ev(`document.getElementById('recipientAddress').value = '0x000000000000000000000000000000000000dEaD'; true`);
  ok(await ev(`document.getElementById('sendForm').checkValidity()`), 'el formulario es válido en modo pesos');
  await foto('envio-pesos');
  // Confirmación previa: también en pesos (se cancela, no se envía nada).
  await ev(`document.getElementById('sendForm').requestSubmit(); true`);
  await esperar(`!document.getElementById('confirmTxModal').classList.contains('hidden')`, 10000, 'confirmación').catch(async e => { console.log('txStatus:', await ev(txt('txStatus')), 'offline:', await ev('isOffline')); throw e; });
  const conf = await ev(txt('confirmTxDetails'));
  ok(/En pesos: ≈ \$\s?20\.000 ARS \(dólar P2P\.me \$\s?1\.500\)/.test(conf), 'la confirmación muestra los pesos', conf.slice(-70));
  ok(await ev(`JSON.stringify(window.cwEnvioFiatRecibo('13.333333'))`) === JSON.stringify({ iso: 'ARS', monto: 20000, dolar: 1500 }), 'el recibo lleva los pesos que escribió (20000) y el dólar');
  await foto('envio-confirmacion');
  await ev(`document.getElementById('cancelConfirmTxBtn').click(); true`);
  await escribir('amountFiat', '');
  ok(!await ev(`document.getElementById('sendForm').checkValidity()`), 'pesos vacío: no deja enviar');
  await escribir('amountFiat', '20000');
  await ev(`document.getElementById('maxAmountBtn').click()`);
  const mx = await ev(`document.getElementById('amount').value`);
  ok(await ev(`document.getElementById('amountFiat').value`) === String(Math.round(parseFloat(mx || 0) * 1500 * 100) / 100) || !(parseFloat(mx) > 0), 'MAX en modo pesos: el campo de pesos acompaña', mx);
  await escribir('amountFiat', '20000');
  await ev(`document.getElementById('amountSwap').click()`);
  ok(await ev(vis('amount')) && await ev(`document.getElementById('amount').value`) === '13.333333', 'volver al token deja el monto calculado');
  ok(/≈ \$\s?20\.000 ARS/.test(await ev(txt('amountEqV'))), '…≈ $ 20.000 ARS', await ev(txt('amountEqV')));

  await ev(`document.getElementById('amountSwap').click()`);
  ok(await ev(vis('amountFiat')) && await ev(`document.getElementById('amountFiat').value`) === '20000', 'de nuevo en pesos: $ 20.000');
  await red(/^Base$/);
  await esperar(`document.getElementById('amount').value === '0.004444'`, 8000, 'recalcula a ETH');
  ok(true, 'cambiar a ETH estando en pesos: mantiene $ 20.000 y recalcula 0,004444 ETH');
  ok(/^= 0,004444 ETH$/.test(await ev(txt('amountEqV'))), '…y lo muestra', await ev(txt('amountEqV')));
  await ev(`document.getElementById('amountSwap').click()`);
  ok(await ev(txt('amountSufijo')) === 'ETH', 'de vuelta al token: sufijo ETH');
  await escribir('amount', '0.005');
  ok(/≈ \$\s?22\.500 ARS/.test(await ev(txt('amountEqV'))), '0,005 ETH ≈ $ 22.500 ARS', await ev(txt('amountEqV')));
  ok(/ETH US\$ 3\.000 · dólar P2P\.me/.test(await ev(txt('amountEqNota'))), 'con el precio del ETH a la vista', await ev(txt('amountEqNota')));
  await foto('envio-eth');

  // Sin red: la cotización guardada de hace 3 horas se usa igual, diciendo de cuándo es.
  await ev(`(() => { const k = 'cw-precio-p2p-ARS'; const p = JSON.parse(localStorage.getItem(k)); p.cuando = Date.now() - 3 * 3600e3; localStorage.setItem(k, JSON.stringify(p)); cwPrecioMem.ARS = null; window.__fetchReal = window.fetch; window.fetch = () => Promise.reject(new TypeError('Failed to fetch')); return true; })()`);
  await rpc('Network.enable'); await rpc('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await red(/^USDC on Base$/);
  await abrir();
  await esperar(`/de hace 3 h/.test(document.getElementById('amountEqNota').textContent)`, 20000, 'cotización vieja etiquetada');
  ok(true, 'sin red: usa la última cotización y dice «de hace 3 h»');
  await rpc('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await ev(`window.fetch = window.__fetchReal; true`);

  await red(/Sepolia/);
  await abrir();
  await sleep(1500);
  ok(!await ev(vis('amountEq')) && !await ev(vis('amountSufijo')), 'en una testnet no hay pesos (no vale nada)');

  await ev(`localStorage.removeItem('cw-p2p-pago'); true`);
  await red(/^USDC on Base$/);
  await abrir();
  await sleep(1500);
  ok(!await ev(vis('amountEq')) && !await ev(vis('amountSufijo')) && !await ev(vis('amountFiat')), 'sin P2P.me activo, el envío queda como antes');
  ok(await ev(`document.getElementById('amount').required`), '…con el monto obligatorio como siempre');
  // Tarjeta del pago en el chat (lo que ve quien recibe).
  const RED = `{ TOKEN_CHAIN_NAME: 'USDC on Base', TOKEN_CHAINID: '8453', EXPLORER: 'https://basescan.org/', TOKEN_SYMBOL: 'USDC', TOKEN_ADDRESS: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' }`;
  await ev(`(() => { const d = document.createElement('div'); d.id = '__tarjetas'; d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#111827;padding:16px;display:flex;flex-direction:column;gap:12px';
    d.innerHTML = createTransactionCard({ type: 'send', amount: 13.333333, txHash: '0x' + 'a'.repeat(64), network: ${RED}, fiat: { iso: 'ARS', monto: 20000, dolar: 1500 } }, 'received')
      + createTransactionCard({ type: 'send', amount: 13.333333, txHash: '0x' + 'b'.repeat(64), network: ${RED}, fiat: { iso: 'ARS', monto: 20000, dolar: 1500 } }, 'sent')
      + '<div id="__mala">' + createTransactionCard({ type: 'send', amount: 1, network: ${RED}, fiat: { iso: '<img src=x onerror=window.__xss=1>', monto: '1e3', dolar: 1 } }, 'received') + '</div>'
      + '<div id="__vieja">' + createTransactionCard({ type: 'send', amount: 1, network: ${RED} }, 'received') + '</div>';
    document.body.appendChild(d); return true; })()`);
  const tarjeta = (await ev(`document.getElementById('__tarjetas').innerText`)).replace(/\s+/g, ' ');
  ok(/Recibiste 13\.333333 USDC ≈ \$\s?20\.000 ARS dólar P2P\.me \$\s?1\.500 · al enviar/.test(tarjeta), 'la tarjeta recibida dice ≈ $ 20.000 ARS y a qué dólar', tarjeta.slice(0, 110));
  ok(/Enviaste 13\.333333 USDC ≈ \$\s?20\.000 ARS/.test(tarjeta), 'la enviada también');
  await sleep(300);
  ok(!await ev(`!!window.__xss || !!document.querySelector('#__mala img')`) && !/ARS|≈/.test(await ev(`document.getElementById('__mala').innerText`)), 'un fiat trucho no se dibuja ni ejecuta nada');
  ok(!/≈/.test(await ev(`document.getElementById('__vieja').innerText`)), 'un pago sin pesos (versiones viejas) se ve como siempre');
  await foto('envio-tarjetas');
  await ev(`document.getElementById('__tarjetas').remove(); true`);
  ok(errores.length === 0, 'sin excepciones en la página', errores.join(' | '));
} catch (e) { ok(false, 'el test se cortó', e.message); console.log(await ev(`JSON.stringify({ red: optionsList[currentTokenIndex].TOKEN_CHAIN_NAME, suf: document.getElementById('amountSufijo').textContent, eq: document.getElementById('amountEq').className, clave: cwClavePrecio(optionsList[currentTokenIndex]) })`).catch(x => x.message)); }
chrome.kill();
console.log(fallas ? `\n${fallas} fallas` : '\nTodo verde');
process.exit(fallas ? 1 : 0);
