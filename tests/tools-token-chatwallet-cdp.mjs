// Ver run-tools-token-chatwallet.sh. Las dos pestañas comparten navegador y origen a propósito.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://127.0.0.1:8857', RPC = 'http://127.0.0.1:8547', PORT = 9514;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, fin = false;
const check = (n, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '✔' : '✘'} ${n}${x ? ' — ' + x : ''}`); return ok; };
const chain = async (method, params = []) => (await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${fs.mkdtempSync(os.tmpdir() + '/cw-tok-')}`, '--window-size=900,1400', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => proc.kill());
async function conectar(url) {
  const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let n = 0; const pend = new Map(); const errores = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  ws.onclose = () => { if (!fin) { console.log('✘ se cerró Chrome o la pestaña'); process.exit(2); } };
  const rpc = (method, params = {}) => new Promise(r => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async x => { const r = await rpc('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  const esperar = async (x, seg = 90) => { for (let i = 0; i < seg * 2; i++) { try { const v = await ev(x); if (v) return v; } catch { } await sleep(500); } return false; };
  await rpc('Page.enable'); await rpc('Runtime.enable');
  return { rpc, ev, esperar, errores };
}
const abrir = async url => conectar((await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json()).webSocketDebuggerUrl);
const txt = id => `document.getElementById('${id}').textContent`;
const visto = id => `document.getElementById('${id}').classList.contains('show')`;
const modal = async W => W.esperar(`document.getElementById('wc-yes') && document.getElementById('wc-body').textContent`, 120);
const tocar = async (W, id) => { await W.ev(`document.getElementById('${id}').click()`); await sleep(800); };

try {
  for (let i = 0; i < 80; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch { await sleep(250); } }
  const W = await abrir(BASE + '/dapp.html'); await sleep(2500);
  await W.ev(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); })()`);
  await W.ev(`localStorage.setItem('xmtp-chat-wallet', '0x${randomBytes(32).toString('hex')}')`);
  await W.rpc('Page.reload');
  if (!check('billetera con chat', !!await W.esperar(`window.chatwalletxmtp && chatwalletxmtp.inboxId`, 240))) throw new Error('sin XMTP');
  const yo = await W.ev(`currentWallet.address`);
  await chain('anvil_setBalance', [yo, '0x8ac7230489e80000']);

  const A = await abrir(`${BASE}/tools/token.html?rpc=${encodeURIComponent(RPC)}`); await sleep(1500);
  await A.ev(`document.querySelector('[data-lang=es]').click()`);
  await A.ev(`document.getElementById('mainnetOk').checked = true`);
  await tocar(A, 'btnDeploy');
  check('sin conectar no despliega', /firmante/.test(await A.ev(txt('deployErr'))));
  await tocar(A, 'btnCw');
  const link = await A.esperar(`!document.getElementById('cwPair').hidden && document.getElementById('cwLink').href`, 120);
  check('QR y link', /^https:\/\/chatwallet\.org\/dapp\?wc=1&.*inbox=0x/.test(link || '') && await A.ev(`!!document.querySelector('#cwQr svg')`), link || await A.ev(txt('st3')));
  if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, Buffer.from((await A.rpc('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).result.data, 'base64'));
  await W.rpc('Page.bringToFront');
  W.ev(`handleScannedData(${JSON.stringify(link)})`).catch(() => { });
  check('el vínculo nombra a la herramienta', /Token soberano/.test(await modal(W)));
  await tocar(W, 'wc-yes');
  check('la página sabe quién firma', await A.esperar(`${txt('outFrom')} === '${yo}'`, 120), await A.ev(txt('st3')));
  check('lee su saldo', await A.esperar(`/^10\\.0 /.test(${txt('outBalance')})`));
  const previa = await A.ev(txt('outPredicted'));

  // red equivocada
  await A.ev(`document.getElementById('btnDeploy').click()`);
  check('otra red: lo dice y no molesta a la persona', await A.esperar(`/otra red/.test(${txt('deployErr')})`, 90) && !await W.ev(`!!document.getElementById('wc-yes')`));

  await W.ev(`provider = new ethers.JsonRpcProvider('${RPC}'); 1`);
  // rechazo
  await A.ev(`document.getElementById('btnDeploy').click()`);
  const c1 = await modal(W);
  check('el aviso dice qué token nace y para quién', /CREA|CREATE|CRÉER/.test(c1) && c1.includes('Moneda del Barrio') && c1.includes('1000000.0') && c1.includes(yo) && !/undefined/.test(c1), c1);
  await tocar(W, 'wc-no');
  check('rechazar: no se mandó nada', await A.esperar(`/Rechazaste/.test(${txt('deployErr')})`) && Number(await chain('eth_getTransactionCount', [yo, 'latest'])) === 0);

  // aprobar
  await A.ev(`document.getElementById('btnDeploy').click()`);
  await modal(W); await tocar(W, 'wc-yes');
  check('despliega', await A.esperar(visto('deployOk'), 120), await A.ev(txt('deployErr')));
  const addr = await A.ev(txt('outAddr'));
  check('dirección real = prevista', addr === previa, addr);
  check('verifica la huella', await A.esperar(visto('verifyOk')));
  check('todo el suministro es de la billetera', BigInt(await chain('eth_call', [{ to: addr, data: '0x70a08231' + yo.slice(2).toLowerCase().padStart(64, '0') }, 'latest'])) === 10n ** 24n);
  check('la página no guardó ninguna clave', await A.ev(`localStorage.getItem('cw-tools-token-key') === null`));
  check('el chat de la billetera sigue vivo', await W.ev(`(async () => { await chatwalletxmtp.conversations.sync(); return true; })()`));
  check('la herramienta no quedó de contacto', !await W.ev(`contacts.some(c => String(c.address).toLowerCase() === '${new URL(link).searchParams.get('inbox')}')`));

  // cambiar de firmante cierra la sesión
  await A.ev(`document.querySelector('input[name=signer][value=local]').click()`);
  check('cambiar de firmante avisa a ChatWallet (bye)', await W.esperar(`JSON.parse(localStorage.getItem('chatwallet-wc-sessions') || '[]').length === 0`, 60));
  check('sin excepciones en la página', A.errores.length === 0, A.errores.join(' | '));
} catch (e) { fails++; console.error('💥', e); }
fin = true;
console.log(fails ? `\n${fails} fallas` : '\nTodo verde');
process.exit(fails ? 1 : 0);
