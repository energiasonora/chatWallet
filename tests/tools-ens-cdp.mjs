// Prueba de chatwallet.org/tools/ens contra una copia de Ethereum mainnet (anvil fork) en Chrome real.
//   tests/run-tools-ens.sh   (arranca el fork, el servidor y Chrome)
//
// La firma la hace una "billetera del navegador" falsa que reenvía al fork con la cuenta
// impersonada: lo que se prueba es la página (qué pide firmar, en qué orden, contra qué
// contratos) y que el resultado en la cadena sea un nombre que RESUELVE a la dirección.
//   · validación: corto, ocupado (vitalik.eth), libre con precio en USDC;
//   · sin USDC avisa cómo conseguirlo; con USDC registra: 6 firmas, sólo contratos de ENS
//     y USDC, permiso EXACTO (nunca ilimitado), «ChatWallet» como referido;
//   · el nombre resuelve a la dirección y queda como nombre principal;
//   · rechazar una firma no rompe nada: «Seguir» retoma;
//   · un segundo nombre reusa el resolver y, recargando la página en la espera, sigue solo.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ethers from 'ethers';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RPC = process.env.RPC || 'http://127.0.0.1:8574';
const WEB_PORT = Number(process.env.WEB_PORT || 8833), CDP_PORT = Number(process.env.CDP_PORT || 9463);
const ENS = {
  registrar: '0xd6d8369e55c94ae8afa714e6cf7ab5be54d5cc81', fabrica: '0x77510ba162dfea3d8989e3f0928a691b345730d2',
  reversoDef: '0x283f227c4bd38ece252c4ae7ece650b0e913f1f9', usdc: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, bad = 0;
const check = (cond, msg, det = '') => { cond ? ok++ : bad++; console.log((cond ? '✔ ' : '✘ ') + msg + (det && !cond ? ' — ' + det : '')); };

const prov = new ethers.JsonRpcProvider(RPC, 1, { staticNetwork: true });
const rpc = (m, p = []) => prov.send(m, p);
// Una cuenta nueva, sin código (la #0 de anvil tiene una delegación EIP-7702 en mainnet).
const YO = ethers.Wallet.createRandom().address;
await rpc('anvil_setBalance', [YO, ethers.toBeHex(10n ** 18n)]);
await rpc('anvil_impersonateAccount', [YO]);
const usdc = new ethers.Contract(ENS.usdc, ['function balanceOf(address) view returns (uint256)'], prov);
const slotUsdc = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [YO, 9]));
const ponerUsdc = v => rpc('anvil_setStorageAt', [ENS.usdc, slotUsdc, ethers.toBeHex(v, 32)]);

const kids = [];
kids.push(spawn('python3', ['-m', 'http.server', String(WEB_PORT), '--bind', '127.0.0.1'], { cwd: path.join(ROOT, 'src/static'), stdio: 'ignore' }));
const perfil = path.join(os.tmpdir(), 'cw-ens-cdp-' + Date.now());
kids.push(spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${perfil}`, '--window-size=900,1400', 'about:blank'], { stdio: 'ignore' }));
process.on('exit', () => kids.forEach(k => { try { k.kill(); } catch {} }));

let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()).find(x => x.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const errores = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const hasta = async (expr, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(300); } return false; };
const texto = id => ev(`document.getElementById('${id}').textContent`);

// La billetera falsa: entra antes que la página y reenvía al fork. Anota cada pedido de firma.
await cdp('Runtime.enable'); await cdp('Page.enable');
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__txs = []; window.__rechazar = false;
  window.ethereum = { request: async ({ method, params }) => {
    if (method === 'eth_requestAccounts' || method === 'eth_accounts') return ['${YO}'];
    if (method === 'wallet_switchEthereumChain') return null;
    if (method === 'eth_sendTransaction') {
      if (window.__rechazar) { window.__rechazar = false; throw Object.assign(new Error('User rejected the request.'), { code: 4001 }); }
      window.__txs.push(params[0]);
    }
    const r = await fetch('${RPC}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    const j = await r.json();
    if (j.error) throw Object.assign(new Error(j.error.message), { code: j.error.code });
    return j.result;
  } };` });

const URL_ = `http://127.0.0.1:${WEB_PORT}/tools/ens.html?rpc=${encodeURIComponent(RPC)}`;
await cdp('Page.navigate', { url: URL_ });
await hasta(`!!document.getElementById('btnBuscar')`);
await ev(`document.querySelector('[data-lang=es]').click()`);   // headless arranca en inglés

console.log('\n── buscar ──');
const buscar = async n => { await ev(`document.getElementById('boxBuscar').className = 'box'; document.getElementById('inNombre').value = ${JSON.stringify(n)}; document.getElementById('btnBuscar').click()`); await hasta(`document.getElementById('boxBuscar').classList.contains('show')`, 30000); return texto('boxBuscar'); };
check(/no es válido/.test(await buscar('ab')), '«ab» es corto: no válido');
check(/ya tiene dueño/.test(await buscar('vitalik')), 'vitalik.eth está ocupado');
const label = 'cwprueba' + Math.floor(Math.random() * 1e8);
check(/está libre/.test(await buscar(label)), label + '.eth está libre');
const precioTxt = await texto('outPrecio');
check(/^8[.,]01 USDC$/.test(precioTxt), 'precio de un año: 8,01 USDC', precioTxt);
check(/ETH/.test(await texto('outGas')), 'muestra el gas estimado', await texto('outGas'));

console.log('\n── conectar ──');
await ev(`document.querySelector('input[name=firmante][value=wallet]').click()`);
await ev(`document.getElementById('btnConectar').click()`);
await hasta(`document.getElementById('outDesde').textContent.startsWith('0x')`);
check((await texto('outDesde')).toLowerCase() === YO.toLowerCase(), 'muestra la dirección conectada');
await hasta(`document.getElementById('boxUsdc').classList.contains('show')`, 15000);
check(/Te faltan/.test(await texto('boxUsdc')) && /Pasar a otra red/.test(await texto('boxUsdc')), 'sin USDC: avisa cómo conseguirlo', await texto('boxUsdc'));
check(await ev(`document.querySelectorAll('iframe').length`) === 0, 'con la billetera del navegador no carga el puente de ChatWallet');

await ponerUsdc(100n * 10n ** 6n);
await buscar(label);
await hasta(`!document.getElementById('boxUsdc').classList.contains('show')`, 15000);
check(!(await ev(`document.getElementById('boxUsdc').classList.contains('show')`)), 'con USDC el aviso se va');

console.log('\n── registrar (y rechazar una firma en el medio) ──');
const usdcAntes = await usdc.balanceOf(YO);
await ev(`document.getElementById('btnRegistrar').click()`);
// rechazar la 3.ª firma (la dirección en el resolver)
await hasta(`window.__txs.length >= 2`, 60000);
await ev(`window.__rechazar = true`);
await hasta(`/Rechazaste/.test(document.getElementById('st3').textContent)`, 60000);
check(/Rechazaste/.test(await texto('st3')), 'rechazar una firma lo dice y no rompe', await texto('st3'));
check(await texto('btnRegistrar') === 'Seguir', 'el botón pasa a «Seguir»');
await ev(`document.getElementById('btnRegistrar').click()`);
const avanzarReloj = async () => {
  await hasta(`/faltan/.test(document.querySelector('#listaPasos li.ahora')?.textContent || '')`, 90000);
  await rpc('evm_increaseTime', [65]); await rpc('evm_mine', []);
};
await avanzarReloj();
await hasta(`document.getElementById('boxFin').classList.contains('show')`, 120000);
const fin = await texto('boxFin');
check(new RegExp(label + '\\.eth es tuyo').test(fin), 'termina: «es tuyo y apunta a…»', fin);

const txs = await ev(`window.__txs`);
const destinos = txs.map(t => t.to.toLowerCase());
check(txs.length === 6, 'seis firmas: reservar, resolver, dirección, permiso, registro, nombre principal', String(txs.length));
const resolverDir = destinos[2];
const permitidos = new Set([ENS.registrar, ENS.fabrica, ENS.usdc, ENS.reversoDef, resolverDir]);
check(destinos.every(d => permitidos.has(d)), 'sólo contratos de ENS, USDC y tu resolver', JSON.stringify(destinos));
check(txs.every(t => !t.value || BigInt(t.value) === 0n), 'ninguna manda ETH');
const ifUsdc = new ethers.Interface(['function approve(address,uint256)']);
const aprobar = ifUsdc.decodeFunctionData('approve', txs[3].data);
const usdcDespues = await usdc.balanceOf(YO);
const cobrado = usdcAntes - usdcDespues;
check(aprobar[0].toLowerCase() === ENS.registrar && aprobar[1] === cobrado, 'el permiso es por el monto EXACTO cobrado', `${aprobar[1]} vs ${cobrado}`);
check(txs[4].data.includes(ethers.encodeBytes32String('ChatWallet').slice(2)), 'el registro lleva «ChatWallet» de referido');
check(cobrado > 7n * 10n ** 6n && cobrado < 9n * 10n ** 6n, 'se cobraron ~8 USDC', ethers.formatUnits(cobrado, 6));
check((await prov.resolveName(label + '.eth'))?.toLowerCase() === YO.toLowerCase(), 'en la cadena, ' + label + '.eth resuelve a la dirección');
check((await prov.lookupAddress(YO)) === label + '.eth', 'y es el nombre principal de la dirección');

console.log('\n── un segundo nombre: reusa el resolver y sigue tras recargar ──');
const label2 = label + 'b';
check(/está libre/.test(await buscar(label2)), label2 + '.eth está libre');
await ev(`document.getElementById('chkPrincipal').checked = false; document.getElementById('chkPrincipal').dispatchEvent(new Event('change'))`);
const nAntes = txs.length;
await ev(`document.getElementById('btnRegistrar').click()`);
await hasta(`/faltan/.test(document.querySelector('#listaPasos li.ahora')?.textContent || '')`, 90000);
const txs2a = (await ev(`window.__txs`)).length - nAntes;   // misma carga de página: se descuentan las del primero
check(txs2a === 3, 'hasta la espera: reservar, dirección y permiso (sin crear otro resolver)', String(txs2a));
check(/ya lo tenés/.test(await ev(`document.getElementById('listaPasos').textContent`)), 'la lista dice que el resolver ya lo tenés');
await cdp('Page.reload');
await hasta(`!!document.getElementById('btnRegistrar')`);
await ev(`document.querySelector('[data-lang=es]').click()`);
await ev(`document.querySelector('input[name=firmante][value=wallet]').click()`);
await ev(`document.getElementById('btnConectar').click()`);
await hasta(`document.getElementById('btnRegistrar').textContent === 'Seguir' && !document.getElementById('btnRegistrar').disabled`, 30000);
check(await texto('btnRegistrar') === 'Seguir', 'al volver, ofrece «Seguir»');
check(await ev(`document.getElementById('inNombre').value`) === label2, 'y recuerda el nombre');
await ev(`document.getElementById('btnRegistrar').click()`);
await avanzarReloj();
await hasta(`document.getElementById('boxFin').classList.contains('show')`, 120000);
check(new RegExp(label2 + '\\.eth es tuyo').test(await texto('boxFin')), 'el segundo termina', await texto('boxFin'));
const txs2b = await ev(`window.__txs`);
check(txs2b.length === 1 && txs2b[0].to.toLowerCase() === ENS.registrar, 'tras recargar sólo faltaba firmar el registro', JSON.stringify(txs2b.map(t => t.to)));
check((await prov.resolveName(label2 + '.eth'))?.toLowerCase() === YO.toLowerCase(), label2 + '.eth también resuelve a la dirección');
check((await prov.lookupAddress(YO)) === label + '.eth', 'el nombre principal sigue siendo el primero (no se tildó)');

check(errores.length === 0, 'sin excepciones en la página', errores.join(' | '));
console.log(`\n${bad ? '✘' : '✅'} ${ok} bien, ${bad} mal`);
ws.close();
process.exit(bad ? 1 : 0);
