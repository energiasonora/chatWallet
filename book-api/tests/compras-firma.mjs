// Recuperar compras con firma: API + página src/book.html en Chrome headless (CDP, sin playwright).
// Lo corre tests/run-compras-firma.sh, que siembra la compra y levanta el Worker.
import http from 'node:http'; import fs from 'node:fs'; import { spawn } from 'node:child_process';
import { Wallet } from 'ethers';
const B = process.env.API, EST = process.env.EST, PP = 8790, CDP = 9471;
const W = new Wallet(process.env.CLAVE), OTRA = Wallet.createRandom(), A = W.address.toLowerCase();
let ok = 0, mal = 0; const chk = (c, m) => { c ? ok++ : mal++; console.log(`${c ? '✔' : '✘'} ${m}`); };
const dormir = (ms) => new Promise(r => setTimeout(r, ms));
const msg = (a, t) => `Cripto para Soberanos (chatwallet.org)\nRecuperar mis compras. No mueve fondos ni cuesta gas.\n\nWallet: ${a}\nHora: ${t}`;
const post = async (b, crudo) => { const r = await fetch(B + '/purchases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: crudo ?? JSON.stringify(b) }); return [r.status, await r.json(), r]; };
const firmada = async (w, a, ts) => ({ address: a, ts, signature: await w.signMessage(msg(a, ts)) });

let r = await fetch(`${B}/purchases?address=${W.address}`), t = await r.text();
chk(r.status === 200 && JSON.parse(t).hay === true, 'GET: dice que hay compra');
chk(!t.includes('tok-') && JSON.parse(t).purchases.length === 0, 'GET: no muestra el token');
chk((await (await fetch(`${B}/purchases?address=${OTRA.address}`)).json()).hay === false, 'GET: otra wallet, no hay');
const n = Date.now();
let [s, j, res] = await post(await firmada(W, A, n));
chk(s === 200 && j.purchases[0]?.id === 'tok-nuevo' && j.purchases.length === 2, 'firma del dueño: salen sus dos compras, la más nueva primero');
chk(!JSON.stringify(j).includes('tok-g1'), 'las compras en Ğ1 no salen');
chk(res.headers.get('cache-control') === 'no-store', 'la respuesta con token no se cachea');
chk((await post({ ...(await firmada(W, A, n)), address: W.address }))[0] === 200, 'dirección con mayúsculas: también');
chk((await post(await firmada(OTRA, A, n)))[0] === 401, 'firma de otra wallet → 401');
chk((await post(await firmada(W, A, n - 6 * 60000)))[0] === 401, 'firma vencida → 401');
chk((await post(await firmada(W, A, n + 6 * 60000)))[0] === 401, 'firma con hora futura → 401');
chk((await post({ ...(await firmada(W, A, n - 6 * 60000)), ts: n }))[0] === 401, 'firma vieja con la hora cambiada → 401');
chk((await post({ address: A, ts: n, signature: '0x00' }))[0] === 401, 'firma ilegible → 401');
chk((await post({ address: A }))[0] === 400, 'sin firma → 400');
chk((await post(null, 'null'))[0] === 400 && (await post(null, '{'))[0] === 400, 'cuerpo roto → 400');

// ── página ── (los <script type=module> con imports pelados no cargan sin Parcel: no hacen falta acá)
const raiz = new URL('../../src/', import.meta.url).pathname;
const srv = http.createServer((q, o) => { const p = new URL(q.url, 'http://x').pathname;
  try { let c = fs.readFileSync(raiz + p.replace(/\.\./g, '')); if (p === '/book.html') c = c.toString().replace('https://api.chatwallet.org"', B + '"');
    o.setHeader('content-type', p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'application/octet-stream'); o.end(c); } catch { o.statusCode = 404; o.end(); } }).listen(PP, '127.0.0.1');
const ch = spawn(process.env.CHROME, [`--remote-debugging-port=${CDP}`, `--user-data-dir=${EST}/chrome`, '--headless', '--window-size=420,900', 'about:blank'], { stdio: 'ignore' });
try {
  let tab; for (let i = 0; i < 40 && !tab; i++) { await dormir(250); tab = await fetch(`http://127.0.0.1:${CDP}/json`).then(x => x.json()).then(l => l.find(x => x.type === 'page')).catch(() => null); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(x => ws.onopen = x);
  let id = 0; const esp = new Map(); let cancelar = true, pedidas = 0;
  const cmd = (m, p = {}) => new Promise(x => { esp.set(++id, x); ws.send(JSON.stringify({ id, method: m, params: p })); });
  const ev = async (e) => (await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
  ws.onmessage = async (e) => { const d = JSON.parse(e.data); if (d.id) { esp.get(d.id)?.(d); esp.delete(d.id); }
    if (d.method === 'Runtime.bindingCalled') { const { i, hex } = JSON.parse(d.params.payload); pedidas++;
      if (cancelar) return ev(`__fin(${i},null)`); ev(`__fin(${i},${JSON.stringify(await W.signMessage(Buffer.from(hex.slice(2), 'hex')))})`); } };
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Runtime.addBinding', { name: '__firmar' });
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `{const P={};let k=0;window.__fin=(i,s)=>s?P[i][0](s):P[i][1](Object.assign(new Error('no'),{code:4001}));
    window.ethereum={on(){},request:({method,params})=>method==='eth_accounts'||method==='eth_requestAccounts'?Promise.resolve(['${W.address}']):method==='eth_chainId'?Promise.resolve('0xa4b1'):method==='personal_sign'?new Promise((a,b)=>{P[++k]=[a,b];__firmar(JSON.stringify({i:k,hex:params[0]}))}):Promise.reject(new Error(method))}}` });
  await cmd('Page.navigate', { url: `http://127.0.0.1:${PP}/book.html` });
  const hasta = async (e) => { for (let i = 0; i < 60; i++) { if (await ev(e)) return true; await dormir(200); } return false; };
  chk(await hasta(`!!document.getElementById('recuperar-compra')`), 'página: ofrece recuperar la descarga');
  chk(pedidas === 0, 'página: no pide firma sola al cargar');
  chk(await ev(`resultSection.style.display!=='block' && !mintBtn.disabled`), 'página: sin firma no muestra la descarga y deja comprar');
  if (process.env.FOTO) fs.writeFileSync(process.env.FOTO, Buffer.from((await ev(`document.getElementById('recuperar-compra').scrollIntoView({block:'center'})`), await cmd('Page.captureScreenshot')).result.data, 'base64'));
  await ev(`document.getElementById('recuperar-compra').click()`);
  chk(await hasta(`statusBox.textContent.includes('Firma cancelada') && !!document.getElementById('recuperar-compra')`), 'página: si cancela, puede reintentar');
  cancelar = false; await ev(`document.getElementById('recuperar-compra').click()`);
  chk(await hasta(`resultSection.style.display==='block'`), 'página: con la firma aparece la compra');
  const h = await ev(`downloadLink.href`); chk(h === `${B}/download?token=tok-nuevo`, 'página: el enlace lleva el token correcto');
  const pdf = await fetch(h); chk(pdf.status === 200 && (await pdf.text()).startsWith('%PDF'), 'el enlace baja el PDF');
} finally { ch.kill(); srv.close(); }
console.log(`\n${ok} ✔  ${mal} ✘`); process.exit(mal ? 1 : 0);
