// Mandar Monero en la app armada, contra una red de juguete local (monerod --regtest).
// Mide: un QR de Monero abre Mandar con destino y monto, errores (dirección, sin fondos),
// cancelar suelta la billetera, revisar muestra monto/comisión/total, mandar, quedar anotado
// con la clave de la transacción, el saldo baja y el otro recibe.
//
// Correr:  monerod --regtest --offline --fixed-difficulty 1 --rpc-bind-port 18091 \
//            --rpc-access-control-origins '*' --data-dir <dir>   (en otra terminal)
//          ./tests/run-monero-envio.sh

import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import { Wallet } from 'ethers';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8847/dapp.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; return c; };

async function chrome(port) {
    const dir = fs.mkdtempSync(os.tmpdir() + '/cw-xmr-');
    const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run',
        `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=390,844', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'], { stdio: 'ignore' });
    let ws;
    for (let i = 0; i < 40 && !ws; i++) {
        await sleep(500);
        try {
            const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
            const pg = l.find(t => t.type === 'page');
            if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl);
        } catch { }
    }
    if (!ws) throw new Error('Chrome no levantó');
    await new Promise((res, bad) => { ws.onopen = res; ws.onerror = bad; });
    let id = 0; const pend = new Map(); const errores = [];
    ws.addEventListener('message', e => {
        const m = JSON.parse(e.data);
        if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
        if (m.method === 'Runtime.exceptionThrown') errores.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
    });
    const rpc = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expr) => {
        const r = await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
        const ex = r.result?.exceptionDetails;
        if (ex) throw new Error((ex.exception?.description || ex.text || '').slice(0, 300));
        return r.result?.result?.value;
    };
    const listo = async (expr, seg = 60) => {
        for (let i = 0; i < seg * 2; i++) { try { const v = await ev(expr); if (v) return v; } catch { } await sleep(500); }
        return null;
    };
    await rpc('Page.enable'); await rpc('Runtime.enable');
    await rpc('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const close = () => { try { ws.close(); } catch { } try { proc.kill('SIGKILL'); } catch { } try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } };
    return { rpc, ev, listo, close, errores };
}


const NODO = process.env.NODO_REGTEST || 'http://127.0.0.1:18091';
const rpcNodo = async (method, params) => (await (await fetch(NODO + '/json_rpc', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: '0', method, params }) })).json()).result;
const minar = (n, addr) => rpcNodo('generateblocks', { amount_of_blocks: n, wallet_address: addr });
const clic = (C, sel) => C.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
const boton = (C, txt) => C.ev(`(() => { const b = [...document.querySelectorAll('#xmrModal button')].find(b => b.textContent.trim() === ${JSON.stringify(txt)} && !b.disabled); if (!b) return false; b.click(); return true; })()`);
const deslizar = (C, v = 100) => C.ev(`(() => { const r = document.querySelector('#xmrModal .xmr-deslizador input[type=range]'); if (!r || !r.offsetWidth || r.disabled) return false; r.value = ${v}; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); return true; })()`);
const textoModal = (C) => C.ev(`document.getElementById('xmrModal')?.innerText || ''`);
async function captura(C, nombre) {
    if (!process.env.SHOTS) return;
    const r = await C.rpc('Page.captureScreenshot');
    fs.writeFileSync(process.env.SHOTS + '/' + nombre + '.png', Buffer.from(r.result.data, 'base64'));
}
// B empieza vacía (clave al azar en cada corrida); los bloques para desbloquear se minan a C.
const pkB = Wallet.createRandom().privateKey, pkC = '0x' + 'c0'.repeat(32);

const w = Wallet.createRandom();
const A = await chrome(9431);
try {
    if (!(await rpcNodo('get_info'))) throw new Error('no hay monerod --regtest en ' + NODO);
    await A.rpc('Page.navigate', { url: BASE });
    await A.listo(`typeof renderContacts === 'function'`);
    await A.ev(`localStorage.setItem('xmtp-chat-wallet', '${w.privateKey}'); localStorage.setItem('cw-xmr-regtest', '1'); localStorage.setItem('cw-xmr-nodo', '${NODO}'); true`);
    await A.rpc('Page.navigate', { url: BASE });
    await A.listo(`window.currentWallet && currentWallet.address`, 60);
    // Cuenta de Monero de la billetera (desde el bloque 0 de la red de juguete) y la de B.
    const dirs = await A.ev(`(async () => { const M = await cwCargarMonero(); const a = await M.cuenta(currentWallet.privateKey); const b = await M.cuenta('${pkB}'); const c = await M.cuenta('${pkC}');
        localStorage.setItem(claveEstadoXmr(currentWallet.address), JSON.stringify({ direccion: a.direccion, nacimiento: 0, total: '0', desbloqueado: '0', altura: 0, t: 0 }));
        localStorage.setItem(claveRedXmr(), '1'); return { a: a.direccion, b: b.direccion, c: c.direccion }; })()`);
    await minar(5, dirs.a); await minar(70, dirs.c);
    console.log('\n── saldo minado ──');
    await A.ev(`pintarRedXmr(true).then(() => true)`);
    const est = await A.ev(`estadoXmr()`);
    ok(BigInt(est.desbloqueado) > 0n, 'la billetera tiene XMR (de la red de juguete)', `${est.desbloqueado} piconero`);

    console.log('\n── QR de Monero abre Mandar ──');
    await A.ev(`handleScannedData('monero:${dirs.b}?tx_amount=0.25').then(() => true)`);
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    const pre = await A.ev(`({ d: document.querySelector('#xmrModal textarea').value, m: document.querySelector('#xmrModal input[type=text]').value })`);
    ok(pre.d === dirs.b && pre.m === '0.25', 'el QR llena destino y monto', JSON.stringify({ m: pre.m }));
    await boton(A, 'Cancelar');

    console.log('\n── errores ──');
    await clic(A, '#sendBtn');
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    ok(/Podés mandar/.test(await textoModal(A)), 'muestra cuánto se puede mandar');
    await A.ev(`document.querySelector('#xmrModal textarea').value = '4abc'; true`);
    await boton(A, 'Revisar');
    ok(/no es válida/.test(await textoModal(A)), 'rechaza una dirección inválida');
    await A.ev(`document.querySelector('#xmrModal textarea').value = '${dirs.b}'; document.querySelector('#xmrModal input[type=text]').value = '999999'; true`);
    await boton(A, 'Revisar');
    const sinFondos = await A.listo(`/No alcanza/.test(document.getElementById('xmrModal')?.innerText || '')`, 120);
    ok(!!sinFondos, 'pedir de más dice «No alcanza»', (await textoModal(A)).split('\n').slice(-3).join(' | '));
    await boton(A, 'Cancelar');
    ok(!!await A.listo(`pintarRedXmr(true).then(() => true)`, 120), 'cancelar suelta la billetera (se puede volver a poner al día)');

    console.log('\n── cancelar mientras se prepara ──');
    await clic(A, '#sendBtn');
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    await A.ev(`document.querySelector('#xmrModal textarea').value = '${dirs.b}'; document.querySelector('#xmrModal input[type=text]').value = '1'; true`);
    // Con el turno tomado (como cuando el saldo se está actualizando) queda esperando.
    await A.ev(`turnoXmr().then(f => { window.__soltarPrueba = f; xmrInfo = { progreso: 0.43, faltan: 1234 }; return true; })`);
    await boton(A, 'Revisar');
    await sleep(800);
    const prep = await A.ev(`(() => { const m = document.getElementById('xmrModal'), b = [...m.querySelectorAll('button')].pop(); return { txt: m.innerText, boton: b.textContent, apagado: b.disabled && +getComputedStyle(b).opacity < 0.6, ancho: m.querySelector('.xmr-barra > div').style.width, barra: m.querySelector('.xmr-barra').offsetHeight }; })()`);
    ok(prep.apagado && prep.boton === 'Preparando…', 'mientras prepara, el botón se ve apagado y dice «Preparando…»', JSON.stringify(prep.boton));
    ok(parseInt(prep.ancho) >= 38 && prep.barra > 0 && /43 % \(faltan 1.?234 bloques\)/.test(prep.txt), 'muestra el avance de la puesta al día en curso', prep.ancho);
    await captura(A, 'xmr-envio-0-avance');
    await A.ev(`document.getElementById('xmrModal').click(); true`);
    ok(await A.ev(`!!document.getElementById('xmrModal')`), 'tocar afuera no corta la preparación');
    await boton(A, 'Cancelar');
    await A.ev(`xmrInfo = null; __soltarPrueba(); true`);
    ok(await A.ev(`Promise.race([turnoXmr().then(f => { f(); return true; }), new Promise(r => setTimeout(() => r(false), 8000))])`), 'cancelar esperando no deja la billetera trabada');
    // Y cancelar con la billetera ya abierta, preparando.
    await clic(A, '#sendBtn');
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    await A.ev(`document.querySelector('#xmrModal textarea').value = '${dirs.b}'; document.querySelector('#xmrModal input[type=text]').value = '1'; true`);
    await boton(A, 'Revisar');
    await sleep(300);
    await boton(A, 'Cancelar');
    ok(await A.ev(`Promise.race([turnoXmr().then(f => { f(); return true; }), new Promise(r => setTimeout(() => r(false), 90000))])`), 'cancelar preparando la suelta al terminar');

    console.log('\n── mandar 1,5 XMR ──');
    await clic(A, '#sendBtn');
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    await A.ev(`document.querySelector('#xmrModal textarea').value = '${dirs.b}'; document.querySelector('#xmrModal input[type=text]').value = '1,5'; true`);
    await boton(A, 'Revisar');
    const listo = await A.listo(`/Comisión/.test(document.getElementById('xmrModal')?.innerText || '')`, 120);
    const resumen = await textoModal(A);
    ok(!!listo && /Mandás 1,5 XMR/.test(resumen) && /Total:/.test(resumen), 'muestra monto, comisión y total antes de mandar', resumen.split('\n').filter(l => /Comisión|Total/.test(l)).join(' | '));
    ok(await A.ev(`(() => { const d = document.querySelector('#xmrModal .xmr-dir-entera'); return d && d.offsetHeight > 0 && d.textContent === '${dirs.b}'; })()`), 'muestra la dirección COMPLETA antes de mandar');
    await captura(A, 'xmr-envio-1-confirmar');
    await deslizar(A, 60);
    await sleep(500);
    ok(await A.ev(`(() => { const m = document.getElementById('xmrModal'); return m.querySelector('.xmr-deslizador input').value === '0' && !m.querySelector('.xmr-tilde') && ![...m.querySelectorAll('button')].some(b => b.offsetWidth && b.textContent !== 'Cancelar'); })()`), 'se confirma deslizando; soltar a mitad de camino no manda');
    ok(await deslizar(A), 'desliza hasta el final');
    const fin = await A.listo(`/Mandaste/.test(document.getElementById('xmrModal')?.innerText || '')`, 60);
    ok(!!fin, 'dice «Mandaste 1,5 XMR»');
    ok(await A.ev(`document.querySelector('#xmrModal .xmr-tilde')?.offsetHeight > 0 && document.querySelector('#xmrModal .xmr-barra').offsetHeight === 0`), 'con un ✓ grande y sin barra');
    await captura(A, 'xmr-envio-2-enviado');
    const envios = await A.ev(`leerJSONLocal(claveEnviosXmr(currentWallet.address))`);
    ok(envios && envios[0] && envios[0].monto === '1500000000000' && envios[0].claves[0], 'queda anotado con su clave de transacción (para probar el pago)');
    const est2 = await A.ev(`estadoXmr()`);
    ok(BigInt(est2.total) < BigInt(est.total), 'el saldo baja enseguida', `${est.total} → ${est2.total}`);
    await boton(A, 'Cerrar');
    await minar(12, dirs.a);
    const recibido = await A.ev(`(async () => { const M = await cwCargarMonero(); const r = await M.sincronizar({ privEvm: '${pkB}', nodo: '${NODO}', nacimiento: 0, datos: null, regtest: true }); return r.total; })()`);
    ok(recibido === '1500000000000', 'B (que estaba vacía) recibe exactamente 1,5 XMR', recibido);

    console.log('\n── a una subdirección propia ──');
    await A.ev(`pintarRedXmr(true).then(() => true)`);
    const antesPropio = await A.ev(`estadoXmr().total`);
    const mia = await A.ev(`nuevaSubdirXmr(currentWallet.address, currentWallet.privateKey, null, true)`);
    await clic(A, '#sendBtn');
    await A.listo(`!!document.querySelector('#xmrModal textarea')`, 10);
    await A.ev(`document.querySelector('#xmrModal textarea').value = '${mia.dir}'; document.querySelector('#xmrModal input[type=text]').value = '0,7'; window.__anchos = []; window.__obs = setInterval(() => { const b = document.querySelector('#xmrModal .xmr-barra:not(.hidden) > div'); if (b) __anchos.push(parseInt(b.style.width)); }, 150); true`);
    await boton(A, 'Revisar');
    await A.listo(`/Comisión/.test(document.getElementById('xmrModal')?.innerText || '')`, 120);
    const anchos = await A.ev(`clearInterval(__obs), __anchos`);
    ok(anchos.length > 5 && anchos.every((x, i) => !i || x >= anchos[i - 1]) && new Set(anchos).size > 5 && anchos.at(-1) === 100, 'la barra avanza de a poco, sin retroceder, y termina en 100', [...new Set(anchos)].join(' '));
    ok(/Esta dirección es tuya/.test(await textoModal(A)), 'avisa que la dirección es propia');
    await deslizar(A);
    ok(!!await A.listo(`/Mandaste 0,7/.test(document.getElementById('xmrModal')?.innerText || '')`, 60), 'la manda');
    await boton(A, 'Cerrar');
    const e3 = await A.ev(`({ total: estadoXmr().total, com: leerJSONLocal(claveEnviosXmr(currentWallet.address))[0].comision })`);
    ok(BigInt(antesPropio) - BigInt(e3.total) === BigInt(e3.com), 'el saldo sólo baja la comisión', `${antesPropio} → ${e3.total}`);
    await A.ev(`(async () => { document.querySelector('[data-view="historyView"]').click(); await new Promise(r => setTimeout(r, 300)); historyNetworkSelector.value = 'xmr'; await fetchTransactionHistory(); return true; })()`);
    const f0 = await A.listo(`document.querySelector('#transactionList .hist-quien')?.textContent`, 20);
    const f1 = await A.ev(`(() => { const [f, g] = document.querySelectorAll('#transactionList .hist-fila'); return { sale: g.querySelector('.hist-monto').textContent, det2: g.querySelector('.hist-detalle').textContent, monto: f.querySelector('.hist-monto').textContent, det: f.querySelector('.hist-detalle').textContent, entero: f.querySelector('.hist-quien').scrollWidth <= f.querySelector('.hist-quien').clientWidth + 1 }; })()`);
    ok(f0 === 'Subdir. #' + mia.i && f1.entero && f1.det.includes('A tu subdirección #' + mia.i), 'el historial dice a qué subdirección propia fue, sin cortar el número', f0);
    ok(f1.monto === '+0,7 XMR' && /^−0,70\d+ XMR$/.test(f1.sale) && f1.det2.includes('A tu subdirección #' + mia.i), 'y se ven la entrada y la salida', f1.monto + ' / ' + f1.sale);

    console.log('\n── lo propio también avisa ──');
    const suena = `(document.body.innerText.match(/Llegaron 0,7 XMR[\\s\\S]{0,60}/) || [])[0] || null`;
    ok(!await A.ev(suena), 'recién mandado, todavía no avisa');
    await minar(1, dirs.c);
    await A.ev(`pintarRedXmr(true).then(() => true)`);
    const avisoPropio = await A.listo(suena, 20);
    ok(!!avisoPropio && avisoPropio.includes('subdirección #' + mia.i), 'cuando entra en un bloque avisa que llegó', String(avisoPropio).replace(/\s+/g, ' '));
    await A.ev(`(async () => { document.querySelector('[data-view="historyView"]').click(); historyNetworkSelector.value = 'xmr'; await fetchTransactionHistory(); return true; })()`);
    const montos = await A.listo(`(() => { const m = [...document.querySelectorAll('#transactionList .hist-monto')].slice(0, 2).map(x => x.textContent); return m.length === 2 && m; })()`, 20);
    ok(montos[0] === '+0,7 XMR' && /^−0,70\d+ XMR$/.test(montos[1]), 'ya confirmado sigue en el historial, con entrada y salida', montos.join(' / '));
    await A.ev(`window.__avisos = 0; window.__cwN = cwNotify; cwNotify = function (o) { if (o.tag === 'xmr-cobro') __avisos++; return __cwN(o); }; true`);
    await minar(1, dirs.c);
    await A.ev(`pintarRedXmr(true).then(() => true)`);
    ok(await A.ev(`__avisos === 0`), 'y avisa una sola vez');

    console.log('\n── cobro nuevo ──');
    // C le paga a la subdirección de A; A se entera sola, sin tocar nada.
    await A.ev(`(async () => { const M = await cwCargarMonero(); const s = await M.prepararEnvio({ privEvm: '${pkC}', nodo: '${NODO}', nacimiento: 0, datos: null, regtest: true, destino: '${mia.dir}', monto: '300000000000' }); await s.confirmar();
        const k = claveEstadoXmr(currentWallet.address), e = leerJSONLocal(k); e.t = Date.now() - 3 * 60 * 1000; localStorage.setItem(k, JSON.stringify(e)); return true; })()`);
    const aviso = await A.listo(`(document.body.innerText.match(/Llegaron 0,3 XMR[\\s\\S]{0,60}/) || [])[0]`, 60);
    ok(!!aviso && aviso.includes('subdirección #' + mia.i), 'con la app abierta se entera sola y avisa a qué subdirección llegó', String(aviso).replace(/\s+/g, ' '));
    await captura(A, 'xmr-envio-3-cobro');

    console.log('\n── sin errores de página ──');
    const errs = A.errores.filter(e => !/favicon|ERR_|Failed to fetch|NetworkError|XMTP|xmtp/i.test(e));
    ok(!errs.length, 'ninguna excepción sin atrapar', errs.join(' | ').slice(0, 400));
} catch (e) {
    ok(false, 'la prueba se cortó', e.message);
} finally {
    A.close();
}
console.log(fails ? `\n${fails} fallaron` : '\ntodo bien');
process.exit(fails ? 1 : 0);
