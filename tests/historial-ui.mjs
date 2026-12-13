// Historial EVM nuevo (Chrome headless por CDP) contra un Blockscout FALSO: una fila por cada caso
// (pago a contacto, permiso, orden de P2P.me, comisión, fallida, cambio, llegada por CCTP, ETH
// recibido, token basura con código en el símbolo, dirección envenenada) + copia sin red + 320 px.
// Se corre con tests/run-historial-ui.sh (buildea y sirve la web).
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8856/dapp.html';
const CDP = 9417;
const sleep = ms => new Promise(r => setTimeout(r, ms));
setInterval(() => { }, 1000);
let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };

const wallet = ethers.Wallet.createRandom();
const yo = wallet.address.toLowerCase();
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const dir = () => '0x' + hex(20);
const pepe = '0xabcd' + hex(16) + 'ef01';
const trucha = '0xabcd' + hex(16) + 'ef01';          // mismo principio y final que Pepe
const USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const WETH = '0x4200000000000000000000000000000000000006';
const DIAMOND = '0x4cad6ec90e65babec9335cad728ddc610c316368';
const CWFEE = '0xa3fdb2aadd797b0e7d6b9c595b79d67a1d23ef21';
const UNI = '0x2626664c2603336e57b271c5c0b26f421741e481';
const SPAM = dir();
const ahora = Math.floor(Date.now() / 1000);
const pad = (x) => x.replace(/^0x/, '').padStart(64, '0');
const h = () => '0x' + hex(32);
const tx = (o) => ({ hash: h(), timeStamp: String(o.ts), from: o.from, to: o.to, value: o.value || '0', input: o.input || '0x', isError: o.err ? '1' : '0', txreceipt_status: o.err ? '0' : '1' });
const tr = (o) => ({ hash: o.hash || h(), timeStamp: String(o.ts), from: o.from, to: o.to, value: o.value, contractAddress: o.token || USDC, tokenSymbol: o.sym || 'USDC', tokenDecimal: o.dec || '6' });

const tAprob = tx({ ts: ahora - 600, from: yo, to: USDC, input: '0x095ea7b3' + pad(DIAMOND) + pad((4890000).toString(16)) });
const tOrden = tx({ ts: ahora - 590, from: yo, to: DIAMOND, input: '0x5ab9e7b3' + pad('1') });
const tPepe = tx({ ts: ahora - 500, from: yo, to: USDC, input: '0xa9059cbb' + pad(pepe) + pad((2500000).toString(16)) });
const tCom = tx({ ts: ahora - 580, from: yo, to: USDC, input: '0xa9059cbb' + pad(CWFEE) + pad((24000).toString(16)) });
const tFalla = tx({ ts: ahora - 86400 - 100, from: yo, to: DIAMOND, input: '0xdeadbeef' + pad('2'), err: true });
const tSwap = tx({ ts: ahora - 86400 - 50, from: yo, to: UNI, input: '0x04e45aaf' + pad('3') });
const tEth = tx({ ts: ahora - 5 * 86400, from: dir(), to: yo, value: '10000000000000000' });
const normales = [tAprob, tOrden, tPepe, tCom, tFalla, tSwap, tEth];
const tokens = [
  tr({ hash: tOrden.hash, ts: tOrden.timeStamp, from: yo, to: DIAMOND, value: '4890000' }),
  tr({ hash: tPepe.hash, ts: tPepe.timeStamp, from: yo, to: pepe, value: '2500000' }),
  tr({ hash: tCom.hash, ts: tCom.timeStamp, from: yo, to: CWFEE, value: '24000' }),
  tr({ hash: tSwap.hash, ts: tSwap.timeStamp, from: yo, to: UNI, value: '10000000' }),
  tr({ hash: tSwap.hash, ts: tSwap.timeStamp, from: UNI, to: yo, value: '3000000000000000', token: WETH, sym: 'WETH', dec: '18' }),
  tr({ ts: ahora - 4 * 86400, from: '0x0000000000000000000000000000000000000000', to: yo, value: '4000001' }),                       // CCTP
  tr({ ts: ahora - 300, from: pepe, to: yo, value: '1000000' }),                                                                     // Pepe me paga
  tr({ ts: ahora - 200, from: dir(), to: yo, value: '9000000000000000000', token: SPAM, sym: '<img src=x onerror="window.__xss=1">', dec: '18' }),
  tr({ ts: ahora - 100, from: trucha, to: yo, value: '0' }),                                                                        // envenenamiento
];
const RESP = { txlist: { status: '1', message: 'OK', result: normales }, tokentx: { status: '1', message: 'OK', result: tokens } };

const AVATAR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const INICIO = `
try { localStorage.setItem('xmtp-chat-wallet', '${wallet.privateKey}'); localStorage.setItem('chatwallet-lang', 'es');
      localStorage.setItem('cw-precios-usd', JSON.stringify({ USDC: 1, ETH: 3000, cuando: Date.now() })); } catch (e) {}
window.__blockscoutCaido = false;
const fetchReal = window.fetch.bind(window);
const RESP = ${JSON.stringify(RESP)};
window.fetch = (url, opts) => {
  const u = typeof url === 'string' ? url : (url && url.url) || '';
  if (u.startsWith('https://base.blockscout.com/api')) {
    if (window.__blockscoutCaido) return Promise.reject(new TypeError('Failed to fetch'));
    const a = new URL(u).searchParams.get('action');
    return Promise.resolve(new Response(JSON.stringify(RESP[a]), { headers: { 'content-type': 'application/json' } }));
  }
  return fetchReal(url, opts);
};`;

const udir = fs.mkdtempSync(os.tmpdir() + '/cw-hist-chrome-');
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
  if (m.method === 'Runtime.consoleAPICalled' && process.env.VERBOSE) console.log('  [page]', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
};
const rpc = (method, params = {}) => new Promise(r => { const id = ++mid; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => { const r = await rpc('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
async function esperar(expr, ms = 30000, nombre = expr) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(250)) { try { const v = await ev(expr); if (v) return v; } catch { } }
  throw new Error('timeout: ' + nombre);
}
const foto = async (n) => { if (!process.env.SHOT) return; const r = await rpc('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(process.env.SHOT, n + '.png'), Buffer.from(r.result.data, 'base64')); };
const tam = (w, h) => rpc('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: w < 700 });
await rpc('Page.enable'); await rpc('Runtime.enable');
await tam(412, 900);
await rpc('Page.addScriptToEvaluateOnNewDocument', { source: INICIO });

const filas = `[...document.querySelectorAll('#transactionList > .hx-fila')]`;
const texto = (sel) => `[...document.querySelectorAll('${sel}')].map(f => f.innerText.replace(/\\s+/g, ' ').trim())`;
const elegirBase = `(() => { const s = document.getElementById('historyNetworkSelector'); const o = [...s.options].find(o => /^Base$/.test(o.textContent.trim())); s.value = o.value; s.dispatchEvent(new Event('change')); return true; })()`;
try {
  await rpc('Page.navigate', { url: BASE });
  await esperar(`!!window.currentWallet && typeof contacts !== 'undefined' && document.getElementById('historyNavBtn')?.offsetParent !== null`, 90000, 'wallet lista');
  await ev(`contacts.push({ address: '${pepe}', name: 'Pepe', avatar: '${AVATAR}', status: 'offline' }); true`);
  await ev(`document.getElementById('historyNavBtn').click()`);
  await sleep(500);
  await ev(elegirBase);
  await esperar(`${filas}.length >= 8`, 20000, 'filas');
  const t = await ev(texto('#transactionList > .hx-fila'));
  if (process.env.VERBOSE) console.log(t);
  const fila = (re) => t.find(x => re.test(x)) || '';

  ok(await ev(`!window.__xss && !document.querySelector('#transactionList img:not(.hx-ava)')`), 'el símbolo con código del token basura NO se ejecuta (era un XSS)');
  ok(await ev(`document.getElementById('historyHeader').classList.contains('hidden')`), 'en EVM no se ve la tabla vieja Fecha/Hash/Monto');
  ok(/Permiso/.test(fila(/Permiso/)) && /P2P\.me/.test(fila(/Permiso/)) && /4,89 USDC/.test(fila(/Permiso/)), 'la aprobación aparece: Permiso · 4,89 USDC · P2P.me', fila(/Permiso/));
  ok(/Contrato.*-4,89 USDC.*P2P\.me/.test(fila(/Contrato.*-4,89/)), 'la orden de P2P.me: Contrato con el USDC que salió', fila(/Contrato.*-4,89/));
  ok(/Enviado.*-2,5 USDC.*Pepe.*US\$\s?2,50/.test(fila(/-2,5 USDC/)), 'el pago a un contacto: nombre, monto y valor en dólares', fila(/-2,5 USDC/));
  ok(await ev(`!!document.querySelector('#transactionList .hx-ava')`), 'el contacto lleva su avatar');
  ok(/Recibido.*\+1 USDC.*De.*Pepe/.test(fila(/\+1 USDC/)), 'lo que te pagó Pepe: Recibido De Pepe', fila(/\+1 USDC/));
  ok(/ChatWallet/.test(fila(/0,024/)), 'la comisión dice ChatWallet', fila(/0,024/));
  ok(/Falló/.test(t.join('|')), 'la fallida se marca como Falló');
  ok(/Cambio.*-10 USDC.*Uniswap.*\+1 más/.test(fila(/Cambio/)), 'el cambio: sale USDC, entra WETH (+1 más), Uniswap', fila(/Cambio/));
  ok(/Emitido.*\+4 USDC.*De.*Emisión nueva/.test(fila(/Emitido/)), 'la llegada por CCTP: Emitido', fila(/Emitido/));
  ok(/Recibido.*\+0,01 ETH.*US\$\s?30/.test(fila(/0,01 ETH/)), 'el ETH recibido con su valor', fila(/0,01 ETH/));
  ok(await ev(`[...document.querySelectorAll('#transactionList .hx-dia')].map(d => d.textContent).slice(0, 2).join(',') === 'Hoy,Ayer'`), 'agrupado por día: Hoy, Ayer…');

  const ocultas = await ev(`document.querySelector('.hx-ver-ocultas')?.textContent || ''`);
  ok(/Ocultas: 2/.test(ocultas), 'el token basura y la dirección envenenada van a Ocultas', ocultas);
  await ev(`document.querySelector('.hx-ver-ocultas').click()`);
  await ev(`document.querySelector('.hx-alerta').click()`);
  const alerta = await ev(`document.querySelector('.hx-alerta .hx-det').innerText`);
  ok(/igual que Pepe.*NO es la misma/s.test(alerta), 'la envenenada avisa que se parece a Pepe', alerta.slice(0, 90));
  await ev(`document.querySelector('.hx-ver-ocultas').click()`);
  ok(await ev(`document.querySelector('.hx-fila').querySelector('.hx-det').classList.contains('hidden')`), 'el detalle arranca cerrado');
  await foto('hist-412');

  // Sin red: la copia de la última lectura
  await ev(`window.__blockscoutCaido = true`);
  await ev(elegirBase);
  await esperar(`/Sin conexión/.test(document.querySelector('.hx-nota')?.textContent || '')`, 15000, 'nota sin red');
  ok(await ev(`${filas}.length >= 8`), 'sin red muestra lo último que se leyó, con aviso');

  // Pantalla chica
  await tam(320, 568);
  await sleep(400);
  const ancho = await ev(`(() => { const l = document.getElementById('transactionList'); const fuera = [...l.querySelectorAll('.hx-fila')].some(f => f.getBoundingClientRect().right > 321); return { sw: document.documentElement.scrollWidth, fuera }; })()`);
  ok(ancho.sw <= 320 && !ancho.fuera, 'en 320 px nada se sale de la pantalla', JSON.stringify(ancho));
  await foto('hist-320');
  await tam(1000, 900);
  await sleep(400);
  await foto('hist-1000');
  // Modo oculto
  await ev(`localStorage.setItem('cw-hide-balance', 'true')`);
} catch (e) {
  ok(false, 'el recorrido se cortó', e.message);
}
if (errores.length) console.log('Excepciones de la página:', errores.slice(0, 5));
chrome.kill();
console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien');
process.exit(fallas ? 1 : 0);
