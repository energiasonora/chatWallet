// Prueba de chatwallet.org/tools/token contra una cadena local (anvil) en Chrome real.
//   anvil --port 8546 &   (lo arranca este script si no está)
//   node tests/tools-token-cdp.mjs
// Sirve src/static con python, abre token.html?rpc=…, siembra una clave de anvil como
// "clave de un solo uso", despliega, y comprueba: dirección prevista = real, saldo del
// destinatario = suministro, verificación por huella OK, y que un contrato ajeno da "no coinciden".
import { spawn, execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RPC_PORT = 8546, WEB_PORT = 8831, CDP_PORT = 9461;
const RPC = `http://127.0.0.1:${RPC_PORT}`;
const PK0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'; // anvil #0
const DEST = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';                       // anvil #2
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, bad = 0;
const check = (cond, msg) => { cond ? ok++ : bad++; console.log((cond ? '✔ ' : '✘ ') + msg); };

const kids = [];
kids.push(spawn('anvil', ['--port', String(RPC_PORT), '--silent'], { stdio: 'ignore' }));
kids.push(spawn('python3', ['-m', 'http.server', String(WEB_PORT)], { cwd: path.join(ROOT, 'src/static'), stdio: 'ignore' }));
const prof = path.join(os.tmpdir(), 'cw-token-cdp-' + Date.now());
kids.push(spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${prof}`, '--window-size=900,1400', 'about:blank'], { stdio: 'ignore' }));
const cleanup = () => kids.forEach(k => { try { k.kill(); } catch {} });
process.on('exit', cleanup);

async function rpcCall(method, params = []) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return (await r.json()).result;
}

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()).find(x => x.type === 'page'); } catch {}
}
for (let i = 0; i < 50; i++) { try { if (await rpcCall('eth_chainId')) break; } catch {} await sleep(200); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const errors = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const until = async (expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(250); } return false; };

await cdp('Runtime.enable'); await cdp('Page.enable');
const URL_ = `http://127.0.0.1:${WEB_PORT}/tools/token.html?rpc=${encodeURIComponent(RPC)}`;
await cdp('Page.navigate', { url: URL_ });
await sleep(1500);
await ev(`localStorage.setItem('cw-tools-token-key', '${PK0}')`);
await cdp('Page.reload'); await sleep(1500);
await ev(`document.querySelector('[data-lang=es]').click()`);  // headless arranca en inglés
check(await ev(`document.querySelector('input[name=signer]:checked').value`) === 'chatwallet', 'arranca en ChatWallet, sin cargar el puente: ' + await ev(`document.querySelectorAll('iframe').length`));
// guía
const gPaso = () => ev(`document.querySelector('#gPasos [aria-current]')?.dataset.paso || 'fin'`);
const gToca = () => ev(`document.querySelector('#gPasos .toca')?.textContent || ''`);
const gSigue = () => ev(`document.querySelector('#gPie .prin').click()`);
check(await gPaso() === '1', 'guía: arranca en el paso 1');
await ev(`(() => { const e = document.getElementById('inSupply'); e.value = '0'; e.dispatchEvent(new Event('input')); })()`);
check(/cuántos/.test(await gToca()) && /Llevame/.test(await ev(`document.getElementById('gPie').textContent`)), 'guía: con suministro 0 pide corregirlo: ' + await gToca());
await gSigue();
check(await ev(`document.activeElement.id`) === 'inSupply', 'guía: «Llevame ahí» enfoca el campo');
await ev(`(() => { const e = document.getElementById('inSupply'); e.value = '1000000'; e.dispatchEvent(new Event('input')); })()`);
check(/1 000 000/.test(await ev(`document.querySelector('#gPasos .tareas').textContent`)), 'guía: muestra el suministro');
await gSigue(); check(await gPaso() === '2', 'guía: seguir → paso 2');
await gSigue(); check(await gPaso() === '3', 'guía: seguir → paso 3');
check(/casilla/.test(await gToca()), 'guía: en red real pide la casilla');
await ev(`document.getElementById('mainnetOk').click()`);
check(await gToca() === 'Conectá ChatWallet', 'guía: después, conectar ChatWallet');
check(await ev(`document.querySelectorAll('iframe').length`) === 0, 'guía: no conecta sola');
await ev(`document.getElementById('mainnetOk').click()`);
await ev(`document.querySelector('input[name=signer][value=local]').click()`);

check(await until(`document.getElementById('outFrom').textContent === '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'`), 'la clave sembrada es el firmante');
check(await until(`/10000/.test(document.getElementById('outBalance').textContent)`), 'lee el saldo de anvil');
check(await ev(`document.getElementById('mainnetWarn').classList.contains('show')`), 'red no-testnet muestra el aviso');
const predicted = await ev(`document.getElementById('outPredicted').textContent`);
check(/^0x[0-9a-fA-F]{40}$/.test(predicted), 'dirección prevista: ' + predicted);
check(await ev(`document.getElementById('argWords').children.length`) === 8, 'argumentos ABI en 8 palabras');

// validación
await ev(`(() => { const s = document.getElementById('inSymbol'); s.value = 'CON ESPACIO'; s.dispatchEvent(new Event('input')); })()`);
check(await ev(`document.getElementById('designErr').classList.contains('show')`), 'símbolo inválido avisa');

// sin la casilla de red real, no despliega
await ev(`(() => { const set = (i, v) => { const e = document.getElementById(i); e.value = v; e.dispatchEvent(new Event('input')); };
  set('inName', 'Moneda <b>del</b> Barrio'); set('inSymbol', 'BARRIO'); set('inSupply', '21000000.5'); set('inTo', '${DEST}'); })()`);
await ev(`document.getElementById('btnDeploy').click()`); await sleep(500);
check(/casilla/.test(await ev(`document.getElementById('deployErr').textContent`)), 'exige la casilla de red real');

await ev(`document.getElementById('mainnetOk').click()`);
check(await until(`document.querySelector('#gPasos [aria-current]')?.dataset.paso === '4'`), 'guía: con firmante, gas y casilla → paso 4');
await ev(`document.getElementById('btnDeploy').click()`);
check(await until(`document.getElementById('deployOk').classList.contains('show')`), 'despliega');
const addr = await ev(`document.getElementById('outAddr').textContent`);
check(addr.toLowerCase() === predicted.toLowerCase(), 'dirección real = prevista');
check(/: sí\.$/.test(await ev(`document.getElementById('deployOk').textContent`)), 'el aviso dice que coincide');
check(await until(`document.getElementById('verifyOk').classList.contains('show')`), 'verificación automática: huella coincide');
check(await ev(`document.getElementById('vName').textContent`) === 'Moneda <b>del</b> Barrio', 'name() como texto (sin HTML)');
check(await ev(`document.getElementById('vSupply').textContent`) === '21000000.5', 'totalSupply() = 21000000.5');

check(await until(`!document.querySelector('#gPasos [aria-current]')`) && /BARRIO existe/.test(await ev(`document.getElementById('gPie').textContent`)), 'guía: termina y lo dice');
check(await ev(`document.querySelectorAll('#gPasos li.hecho').length`) === 5, 'guía: los cinco pasos hechos');

// saldo del destinatario directo de la cadena
const data = '0x70a08231' + DEST.slice(2).toLowerCase().padStart(64, '0');
const bal = BigInt(await rpcCall('eth_call', [{ to: addr, data }, 'latest']));
check(bal === 21000000500000000000000000n, 'todo el suministro le llegó al destinatario');
const balDeployer = BigInt(await rpcCall('eth_call', [{ to: addr, data: '0x70a08231' + 'f39fd6e51aad88f6f4ce6ab8827279cfffb92266'.padStart(64, '0') }, 'latest']));
check(balDeployer === 0n, 'quien desplegó no se quedó con nada');

// un contrato ajeno: mismo token con código distinto → "no coinciden"
const otherCode = '0x600a600c600039600a6000f3602a60005260206000f3'; // devuelve 42 siempre
await ev(`(async () => { const w = new ethers.Wallet('${PK0}', new ethers.JsonRpcProvider('${RPC}'));
  const tx = await w.sendTransaction({ data: '${otherCode}' }); const rc = await tx.wait(); window.__other = rc.contractAddress; })()`);
await ev(`document.getElementById('inVerify').value = window.__other; document.getElementById('btnVerify').click()`);
check(await until(`document.getElementById('verifyBad').classList.contains('show')`), 'contrato ajeno: no coinciden');
await ev(`document.getElementById('inVerify').value = '0x000000000000000000000000000000000000dEaD'; document.getElementById('btnVerify').click()`);
check(await until(`/ningún contrato/.test(document.getElementById('verifyBad').textContent)`), 'dirección sin código avisa');

check(await gPaso() === 'fin', 'guía: verificar un contrato ajeno no la confunde');
await ev(`(() => { const e = document.getElementById('inName'); e.value = 'Otro'; e.dispatchEvent(new Event('input')); })()`);
check(await gPaso() === '1', 'guía: al armar otro token vuelve al paso 1');

// idiomas
await ev(`document.querySelector('[data-lang=fr]').click()`);
check(await ev(`document.querySelector('h1').textContent`) === 'Créer et déployer un jeton souverain', 'francés');
await ev(`document.querySelector('[data-lang=en]').click()`);
check(await ev(`document.querySelector('h1').textContent`) === 'Create and deploy a sovereign token', 'inglés');

const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
const fs = await import('node:fs');
const out = process.env.SHOT || path.join(os.tmpdir(), 'tools-token.png');
fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('captura:', out);

check(errors.length === 0, 'sin excepciones en la página' + (errors.length ? ': ' + errors.join(' | ') : ''));
console.log(`\n${ok} ✔  ${bad} ✘`);
cleanup();
process.exit(bad ? 1 : 0);
