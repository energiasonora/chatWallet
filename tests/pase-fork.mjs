// «Pasar a otra red» con ETH y cambio de moneda, contra los contratos REALES en forks de anvil
// de Ethereum y Base: Uniswap (SwapRouter02 + Quoter), el OptimismPortal de Base y Across (la
// cotización la arma la API real de Across; la transacción se ejecuta en el fork). La llegada
// del otro lado no existe en un fork: se simula (saldo en Base / estado de Across de mentira).
// Chrome headless se cierra solo a los ~30 s: cada tramo levanta uno nuevo sobre el MISMO perfil,
// así que de paso se prueba que lo que quedó en camino se retoma al volver a abrir la app.
// Se corre con tests/run-pase-fork.sh.
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import * as ethers from 'ethers';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8865/dapp.html';
const RPC_BASE = process.env.RPC_BASE || 'http://127.0.0.1:8571';
const RPC_ETH = process.env.RPC_ETH || 'http://127.0.0.1:8572';
const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const COMISION = '0xA3fDb2AadD797b0e7D6B9C595B79d67A1d23ef21';
const ACROSS = '0x97CCDBea4632140639aD5eA9b944aa034eb15fD4';
const PORTAL = '0x49048044D57e1C92A77f79988d21Fa8fAF74E97e';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };

const pB = new ethers.JsonRpcProvider(RPC_BASE, 8453, { staticNetwork: true, cacheTimeout: -1 });
const pE = new ethers.JsonRpcProvider(RPC_ETH, 1, { staticNetwork: true, cacheTimeout: -1 });
const usdcB = new ethers.Contract(USDC_BASE, ['function balanceOf(address) view returns (uint256)'], pB);
const wallet = ethers.Wallet.createRandom();
const slot = a => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [a, 9]));
await pB.send('anvil_setBalance', [wallet.address, ethers.toQuantity(ethers.parseEther('0.05'))]);
await pB.send('anvil_setStorageAt', [USDC_BASE, slot(wallet.address), ethers.toBeHex(20_000_000n, 32)]);
await pE.send('anvil_setBalance', [wallet.address, ethers.toQuantity(ethers.parseEther('0.05'))]);

// ── El relayer de verdad (relay/relay-server.mjs) acá, contra el fork de Base: vende gas ──
const PK_RELAY = ethers.hexlify(ethers.randomBytes(32));
Object.assign(process.env, { RELAYER_PRIVATE_KEY: PK_RELAY, RPC_8453: RPC_BASE, NODE_ENV: 'test',
    RELAY_LEDGER: fs.mkdtempSync(os.tmpdir() + '/cw-relay-') + '/libro.jsonl' });
const { app: relayApp } = await import('../relay/relay-server.mjs');
const relaySrv = relayApp.listen(0);
const RELAY_LOCAL = `http://127.0.0.1:${relaySrv.address().port}`;
await pB.send('anvil_setBalance', [new ethers.Wallet(PK_RELAY).address, ethers.toQuantity(ethers.parseEther('1'))]);

// La página cree que habla con los nodos de siempre: se desvían a los forks. Arbitrum y el resto
// quedan sin red (no hace falta y no se le pega a mainnet con la wallet de prueba).
// Across: /swap/approval va a la API real (salvo que el test la quiera adulterar);
// /deposit/status lo contesta el test con window.__acrossEstado.
const INICIO = `
try { localStorage.setItem('xmtp-chat-wallet', '${wallet.privateKey}'); localStorage.setItem('chatwallet-lang', 'es'); } catch (e) {}
window.__acrossEstado = 'pending'; window.__acrossAdulterar = false; window.__propinaReal = false;
const fetchReal = window.fetch.bind(window);
window.fetch = async (url, opts) => {
    const u = typeof url === 'string' ? url : (url && url.url) || '';
    // Con __propinaReal, la propina del fork (1 gwei) se reescribe a la de Base real (~0,001 gwei):
    // si no, 0,0001 ETH de gas comprado no alcanza ni para el permiso.
    if (/^https:\\/\\/(mainnet\\.base\\.org|base-rpc\\.publicnode\\.com)/.test(u)) return fetchReal('${RPC_BASE}', opts).then(async r => {
        if (!window.__propinaReal) return r;
        const b = opts && opts.body;
        let pedido; try { pedido = JSON.parse(typeof b === 'string' ? b : b ? new TextDecoder().decode(b) : 'null'); } catch (e) { return r; }
        const ids = new Set((Array.isArray(pedido) ? pedido : [pedido]).filter(x => x && x.method === 'eth_maxPriorityFeePerGas').map(x => x.id));
        if (!ids.size) return r;
        const j = await r.json(), fijar = x => ids.has(x.id) ? { ...x, result: '0xf4240' } : x;
        return new Response(JSON.stringify(Array.isArray(j) ? j.map(fijar) : fijar(j)), { headers: { 'content-type': 'application/json' } });
    });
    if (u.startsWith('https://relay.chatwallet.org')) return fetchReal('${RELAY_LOCAL}' + u.slice('https://relay.chatwallet.org'.length), opts);
    if (/^https:\\/\\/(ethereum-rpc\\.publicnode\\.com|eth\\.llamarpc\\.com|eth\\.drpc\\.org|1rpc\\.io|rpc\\.mevblocker\\.io|cloudflare-eth\\.com)/.test(u)) return fetchReal('${RPC_ETH}', opts);
    if (/arbitrum|optimism|polygon|arb1/.test(u)) throw new TypeError('Failed to fetch');
    if (u.startsWith('https://app.across.to/api/deposit/status')) return new Response(JSON.stringify({ status: window.__acrossEstado, fillTx: '0x' + 'ab'.repeat(32) }));
    if (u.startsWith('https://app.across.to/api/swap/approval') && window.__acrossAdulterar) {
        const d = await (await fetchReal(url, opts)).json();
        d.swapTx.to = '0x000000000000000000000000000000000000bEEF';
        return new Response(JSON.stringify(d));
    }
    return fetchReal(url, opts);
};`;

const DIR = fs.mkdtempSync(os.tmpdir() + '/cw-pase-');
class Dev {
    constructor(port) { this.port = port; this.id = 0; this.pending = new Map(); }
    async launch() {
        this.proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
            `--remote-debugging-port=${this.port}`, `--user-data-dir=${DIR}`, '--window-size=420,900', 'about:blank'], { stdio: 'ignore' });
        for (let i = 0; i < 60; i++) {
            await sleep(500);
            try {
                const page = (await (await fetch(`http://127.0.0.1:${this.port}/json/list`)).json()).find(t => t.type === 'page');
                if (page) { await this.connect(page.webSocketDebuggerUrl); break; }
            } catch { }
        }
        await this.rpc('Page.navigate', { url: BASE });
        for (let i = 0; i < 120; i++) { await sleep(500); if (await this.eval(`typeof window.cwCctpAbrir === 'function' && typeof currentWallet !== 'undefined' && !!currentWallet`).catch(() => false)) return; }
        throw new Error('la app no arrancó');
    }
    async rpcBrowser(method) {
        const v = await (await fetch(`http://127.0.0.1:${this.port}/json/version`)).json();
        const ws = new WebSocket(v.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.send(JSON.stringify({ id: 1, method }));
        await sleep(300);
        try { ws.close(); } catch { }
    }
    connect(url) {
        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(url);
            this.ws.onopen = async () => {
                await this.rpc('Page.enable'); await this.rpc('Runtime.enable');
                await this.rpc('Emulation.setDeviceMetricsOverride', { width: 412, height: 900, deviceScaleFactor: 2, mobile: true });
                await this.rpc('Page.addScriptToEvaluateOnNewDocument', { source: INICIO });
                resolve();
            };
            this.ws.onerror = reject;
            this.ws.onmessage = e => {
                const m = JSON.parse(e.data);
                if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
                if (m.method === 'Runtime.consoleAPICalled' && (process.env.VERBOSE || /\[pase\]/.test(JSON.stringify(m.params.args).slice(0, 200))))
                    console.log('  [page]', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
            };
        });
    }
    // Si Chrome se muere, lo pendiente falla en vez de quedar colgado para siempre.
    rpc(method, params = {}) {
        const id = ++this.id;
        return new Promise((res, rej) => {
            const tm = setTimeout(() => { this.pending.delete(id); rej(new Error('CDP sin respuesta: ' + method)); }, 15000);
            this.pending.set(id, m => { clearTimeout(tm); res(m); });
            try { this.ws.send(JSON.stringify({ id, method, params })); } catch (e) { clearTimeout(tm); this.pending.delete(id); rej(e); }
        });
    }
    async eval(expr) {
        const r = await this.rpc('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
        return r.result?.result?.value;
    }
    async foto(nombre) {
        if (!process.env.FOTO) return;
        await this.eval(`document.querySelectorAll('.cw-notif').forEach(n => n.remove())`).catch(() => {});
        const r = await this.rpc('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(`${process.env.FOTO}/${nombre}.png`, Buffer.from(r.result.data, 'base64'));
    }
    async kill() {
        try { this.ws.close(); } catch { }
        if (!this.proc || this.proc.exitCode !== null) return;
        // Mismo perfil para el próximo: hay que esperar a que éste termine de verdad, si no el
        // Chrome nuevo se cuelga del viejo (un solo proceso por perfil).
        const fin = new Promise(r => this.proc.once('exit', r));
        // Browser.close guarda el localStorage en disco; una señal lo puede perder.
        try { await this.rpcBrowser('Browser.close'); } catch { }
        await Promise.race([fin, sleep(4000)]);
        if (this.proc.exitCode === null) this.proc.kill();
        await Promise.race([fin, sleep(5000)]);
        if (this.proc.exitCode === null) { this.proc.kill('SIGKILL'); await Promise.race([fin, sleep(3000)]); }
    }
}

const ficha = `(() => {
    const el = id => document.getElementById(id), visto = id => !!el(id) && !el(id).classList.contains('hidden');
    return { abierta: visto('cctpModal'), cotiz: el('cctpQuote').textContent.replace(/\\s+/g, ' ').trim(),
        err: visto('cctpErr') ? el('cctpErr').textContent : '', errAmbar: el('cctpErr').classList.contains('text-amber-300'),
        go: el('cctpGo').textContent, goOff: el('cctpGo').disabled, llega: el('paseLlega').value, sale: el('cctpAmount').value,
        ruta: el('paseRuta').textContent.replace(/\\s+/g, ' ').trim(), cambio: visto('paseCambio') ? el('paseCambio').textContent : '',
        velocidad: visto('cctpSpeedRow'), saldo: el('cctpMax').textContent,
        items: (typeof cwPaseLista === 'function' ? cwPaseLista() : []).map(x => ({ estado: x.estado, err: x.err || '', tx: x.tx || '' })) };
})()`;

let dev = null;
const levantar = async () => { if (dev) await dev.kill(); await sleep(500); dev = new Dev(9417); await dev.launch(); };
// Chrome headless se cierra solo a los ~30 s: si se muere esperando, se levanta otro sobre el
// mismo perfil y se sigue esperando (lo que estaba en camino lo retoma la app al arrancar).
const hasta = async (cond, tope = 60000) => {
    let f;
    for (const t0 = Date.now(); Date.now() - t0 < tope; await sleep(300)) {
        try { f = await dev.eval(ficha); } catch (e) { console.log('  (Chrome se cerró; se levanta otro)'); await levantar(); continue; }
        if (cond(f)) return f;
    }
    return f;
};
// Elige moneda y redes tocando como una persona: moneda de salida, red de salida, moneda de llegada, red de llegada.
const elegir = async (inC, src, outC, dst) => {
    await dev.eval(`(async () => {
        const t = sel => document.querySelector(sel)?.click();
        t('[data-pase-in="${inC}"]'); t('[data-pase-src="${src}"]'); t('[data-pase-out="${outC}"]'); t('[data-pase-dst="${dst}"]');
    })()`);
};
const tipear = v => dev.eval(`(() => { const i = document.getElementById('cctpAmount'); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const abrir = async () => { await dev.eval(`cwCctpAbrir()`); await hasta(f => f.saldo && !/Leyendo/.test(f.cotiz), 40000); };
const confirmar = async () => {
    const f = await hasta(x => !x.goOff || x.err && !x.errAmbar, 40000);
    if (f.goOff) return f;
    await dev.eval(`document.getElementById('cctpGo').click()`);
    const g = await dev.eval(ficha);
    await dev.eval(`document.getElementById('cctpGo').click()`);
    return g;
};
const eth = x => Number(ethers.formatEther(x));

async function casoGas() {
    let f;
    // ── 8. Sin ETH: el gas se le compra al relayer y el cambio sale ──
    console.log('\n▶ Sin ETH en Base: se carga gas con USDC al relayer y 5 USDC pasan a ETH');
    await pB.send('anvil_setBalance', [wallet.address, '0x0']);
    await pB.send('anvil_setStorageAt', [USDC_BASE, slot(wallet.address), ethers.toBeHex(20_000_000n, 32)]);
    await levantar();
    await dev.eval(`window.__propinaReal = true`);
    await abrir();
    await elegir('USDC', '8453', 'ETH', '8453');
    await tipear('5');
    f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 40000);
    ok(!f.goOff && /Gas \(se carga\)\s*0,\d+ USDC/.test(f.cotiz) && /Te falta gas en Base/.test(f.cotiz) && /Se cargan 0,0001 ETH por 0,\d+ USDC \(0,\d+ de costo \+ 0,0\d+ del servicio\)/.test(f.cotiz),
        'sin ETH no frena: ofrece cargar gas con su precio y su servicio', f.cotiz.slice(-260));
    await dev.eval(`document.getElementById('paseGas')?.scrollIntoView({ block: 'center' })`);
    await dev.foto('c1-cambio-gas');
    const gasU = Number(/Gas \(se carga\)\s*(0,\d+) USDC/.exec(f.cotiz)?.[1].replace(',', '.'));
    const n0 = await dev.eval(`cwPaseLista().length`);
    const f8 = await hasta(x => !x.goOff, 40000);
    await dev.eval(`document.getElementById('cctpGo').click(); document.getElementById('cctpGo').scrollIntoView({ block: 'end' })`);
    await dev.foto('c2-cambio-confirmar');
    const g8 = await dev.eval(ficha);
    await dev.eval(`document.getElementById('cctpGo').click()`);
    await sleep(400); await dev.foto('c3-cambio-cargando');
    void f8;
    ok(/^Confirmar: 5,00 USDC → .* \(\+ 0,\d+ USDC de gas\)$/.test(g8.go), 'el confirmar dice también el gas', g8.go);
    // El último pase (por fecha): esperar a que termine. Chrome headless puede morirse en el medio.
    const ultimo = `cwPaseLista().slice().sort((a, b) => b.t - a.t)[0]?.estado`;
    for (let i = 0; i < 300; i++) {
        let e = ''; try { e = await dev.eval(ultimo); } catch { await levantar(); await dev.eval(`window.__propinaReal = true`); }
        if (['listo', 'error'].includes(e) && (await dev.eval(`cwPaseLista().length`)) > n0) break;
        await sleep(300);
    }
    const fin = await dev.eval(`cwPaseLista().slice().sort((a, b) => b.t - a.t)[0]`);
    await dev.eval(`document.getElementById('cctpModal')?.scrollTo?.(0, 0); document.querySelector('#cctpModal > div')?.scrollTo(0, 0)`).catch(() => {});
    await dev.foto('c4-cambio-listo');
    ok(fin?.estado === 'listo' && (await dev.eval(`cwPaseLista().length`)) === n0 + 1, 'el cambio se hizo', JSON.stringify(fin).slice(0, 200));
    const usdcFin = await usdcB.balanceOf(wallet.address), ethFin = await pB.getBalance(wallet.address);
    const salioGas = Number(15_000_000n - usdcFin) / 1e6;
    ok(Math.abs(salioGas - gasU) < 0.0002, 'salieron los 5 USDC y exactamente el gas confirmado', `gas ${salioGas.toFixed(6)} USDC`);
    ok(ethFin > BigInt(fin?.recibe || 0) * 9n / 10n, 'llegó el ETH del cambio (y sobra algo de la carga)', `${eth(ethFin).toFixed(8)} ETH`);
}

try {
    if (process.env.SOLO_GAS) { await casoGas(); throw Object.assign(new Error('solo'), { solo: true }); }
    // ── 1. Uniswap en Base: 10 USDC → ETH ──
    console.log('\n▶ Uniswap en la misma red: 10 USDC → ETH en Base');
    await levantar();
    await abrir();
    await elegir('USDC', '8453', 'ETH', '8453');
    await tipear('10');
    let f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 40000);
    ok(/Uniswap/.test(f.ruta) && !f.velocidad, 'la ruta dice Uniswap y no muestra las opciones de Circle', f.ruta);
    ok(/Con cambio de moneda: USDC → ETH/.test(f.cambio), 'avisa el cambio de moneda', f.cambio);
    ok(/Comisión ChatWallet \(0,25 %\)/.test(f.cotiz) && /≈ 0,00\d+ ETH · Base/.test(f.cotiz), 'el resumen muestra lo que llega y la comisión', f.cotiz.slice(0, 200));
    const comEth0 = await pB.getBalance(COMISION), walEth0 = await pB.getBalance(wallet.address);
    const g1 = await confirmar();
    ok(/^Confirmar: 10,00 USDC → /.test(g1.go), 'el primer toque pide confirmar con lo que sale y lo que llega', g1.go);
    f = await hasta(x => ['listo', 'error'].includes(x.items[0]?.estado), 60000);
    ok(f.items[0]?.estado === 'listo', 'el cambio se hizo', JSON.stringify(f.items[0]));
    const comEth = (await pB.getBalance(COMISION)) - comEth0, walEth = (await pB.getBalance(wallet.address)) - walEth0;
    const usdcQueda = await usdcB.balanceOf(wallet.address);
    ok(usdcQueda === 10_000_000n, 'salieron exactamente 10 USDC', usdcQueda.toString());
    // La comisión es el 0,25 % de lo cambiado: lo que la app calculó que te llegaba es 399 veces eso.
    // (El saldo de la wallet no sirve para comparar: en el fork el gas de Base no es despreciable.)
    const recibe = BigInt(await dev.eval(`cwPaseLista()[0].recibe`));
    ok(comEth > 0n && Math.abs(Number(recibe) / Number(comEth) - 399) < 1 && walEth > 0n, 'ChatWallet recibió el 0,25 % en ETH: lo que te llega es 399 veces la comisión',
        `comisión ${eth(comEth).toFixed(8)} ETH · te llega ${eth(recibe).toFixed(8)} ETH`);

    // ── 2. Uniswap en Base: ETH → USDC ──
    console.log('\n▶ Uniswap en la misma red: 0,002 ETH → USDC en Base');
    await levantar();
    await abrir();
    await elegir('ETH', '8453', 'USDC', '8453');
    await tipear('0,002');
    const comU0 = await usdcB.balanceOf(COMISION), walU0 = await usdcB.balanceOf(wallet.address);
    await confirmar();
    f = await hasta(x => ['listo', 'error'].includes(x.items[0]?.estado), 60000);
    ok(f.items[0]?.estado === 'listo', 'el cambio se hizo', JSON.stringify(f.items[0]));
    const comU = (await usdcB.balanceOf(COMISION)) - comU0, walU = (await usdcB.balanceOf(wallet.address)) - walU0;
    ok(comU > 0n && Math.abs(Number(walU) / Number(comU) - 399) < 1, 'ChatWallet recibió el 0,25 % en USDC: lo de la wallet es 399 veces la comisión',
        `comisión ${Number(comU) / 1e6} USDC · wallet +${Number(walU) / 1e6} USDC`);

    // ── 2b. Al revés: «quiero que lleguen 10 USDC» ──
    console.log('\n▶ Escribir lo que llega: 10 USDC desde ETH en Base');
    await levantar();
    await abrir();
    await elegir('ETH', '8453', 'USDC', '8453');
    await dev.eval(`(() => { const i = document.getElementById('paseLlega'); i.value = '10'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 60000);
    const sale = Number(f.sale);
    ok(sale > 0.001 && sale < 0.05, 'la app calcula cuánto ETH sale', f.sale);
    ok(f.llega === '10', 'lo que escribiste abajo queda como lo escribiste', f.llega);
    const llegaQ = Number((f.cotiz.match(/Llega\s*≈\s*([\d.,]+) USDC/) || [])[1]?.replace(',', '.'));
    ok(llegaQ >= 10 && llegaQ < 10.02, 'la cotización da 10 USDC o apenas más (nunca menos)', f.cotiz.slice(0, 80));
    const walR0 = await usdcB.balanceOf(wallet.address);
    await confirmar();
    f = await hasta(x => ['listo', 'error'].includes(x.items[0]?.estado), 60000);
    ok(f.items[0]?.estado === 'listo', 'el cambio se hizo', JSON.stringify(f.items[0]));
    const walR = (await usdcB.balanceOf(wallet.address)) - walR0;
    ok(walR >= 9_950_000n && walR <= 10_050_000n, 'llegaron ~10 USDC a la wallet (±0,5 % de margen de precio)', `${Number(walR) / 1e6} USDC`);
    // Across al revés (sólo cotizar): ETH de Base → USDC en Ethereum
    await elegir('ETH', '8453', 'USDC', '1');
    await dev.eval(`(() => { const i = document.getElementById('paseLlega'); i.value = '5'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    f = await hasta(x => /Across/.test(x.ruta) && (!x.goOff || (x.err && !x.errAmbar)), 60000);
    const llegaA = Number((f.cotiz.match(/Llega\s*≈\s*([\d.,]+) USDC/) || [])[1]?.replace(',', '.'));
    ok(llegaA >= 5 && llegaA < 5.03 && Number(f.sale) > 0, 'por Across también: pedir 5 USDC en Ethereum calcula lo que sale', `sale ${f.sale} ETH · ${f.cotiz.slice(0, 60)}`);

    // ── 3. Puente oficial Ethereum → Base ──
    console.log('\n▶ ETH de Ethereum a Base por el puente oficial');
    await levantar();
    await abrir();
    await elegir('ETH', '1', 'ETH', '8453');
    await tipear('0,01');
    f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 40000);
    ok(/puente oficial/.test(f.ruta) && /sin comisión/.test(f.cotiz) && !/ChatWallet/.test(f.cotiz), 'la ruta es el puente oficial y no cobra comisión', f.cotiz.slice(0, 160));
    ok(/≈ 0,01 ETH · Base/.test(f.cotiz), 'llega lo mismo que sale', f.cotiz.slice(0, 80));
    await confirmar();
    f = await hasta(x => ['llegando', 'error'].includes(x.items[0]?.estado), 60000);
    ok(f.items[0]?.estado === 'llegando', 'salió de Ethereum y espera la llegada', JSON.stringify(f.items[0]));
    const rc = await pE.getTransactionReceipt(f.items[0].tx);
    const txO = await pE.getTransaction(f.items[0].tx);
    ok(rc?.status === 1 && txO.to.toLowerCase() === PORTAL.toLowerCase() && txO.value === ethers.parseEther('0.01'),
        'la transacción va al OptimismPortal de Base con 0,01 ETH', `${txO?.to} · ${txO && ethers.formatEther(txO.value)}`);
    const depositado = rc.logs.some(l => l.address.toLowerCase() === PORTAL.toLowerCase()
        && l.topics[0] === ethers.id('TransactionDeposited(address,address,uint256,bytes)')
        && ethers.getAddress('0x' + l.topics[2].slice(26)) === wallet.address);
    ok(depositado, 'el portal emitió TransactionDeposited hacia la misma dirección en Base');
    // Se cierra la app antes de que llegue: al volver a abrir la tiene que seguir esperando.
    await levantar();
    const llegada = (await pB.getBalance(wallet.address)) + ethers.parseEther('0.01');
    await pB.send('anvil_setBalance', [wallet.address, ethers.toQuantity(llegada)]);
    const delPuente = x => x.items.find(i => i.tx === txO.hash);
    f = await hasta(x => ['listo', 'error'].includes(delPuente(x)?.estado), 40000);
    ok(delPuente(f)?.estado === 'listo', 'al reabrir la app retoma, ve la llegada en Base y lo da por terminado', JSON.stringify(delPuente(f)));

    // ── 4. Across Base → Ethereum ──
    console.log('\n▶ ETH de Base a Ethereum por Across (API real, ejecutado en el fork)');
    await levantar();
    await abrir();
    await elegir('ETH', '8453', 'ETH', '1');
    await tipear('0,01');
    f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 40000);
    ok(/Across/.test(f.ruta) && /Comisión ChatWallet/.test(f.cotiz) && /Costo total/.test(f.cotiz), 'la ruta es Across y muestra costo total y comisión', f.cotiz.slice(0, 220));
    const nonceB0 = await pB.getTransactionCount(wallet.address);
    await confirmar();
    f = await hasta(x => ['llegando', 'error'].includes(x.items[0]?.estado), 60000);
    ok(f.items[0]?.estado === 'llegando', 'salió de Base', JSON.stringify(f.items[0]));
    if (!f.items[0]?.tx) throw new Error('no hubo transacción de Across');
    const txA = await pB.getTransaction(f.items[0].tx);
    ok(txA.to.toLowerCase() === ACROSS.toLowerCase() && txA.value === ethers.parseEther('0.01') && txA.data.toLowerCase().includes(COMISION.slice(2).toLowerCase()),
        'firmó sólo hacia el contrato de Across, por el monto exacto y con la comisión adentro', `${txA.to} · ${ethers.formatEther(txA.value)}`);
    ok((await pB.getTransactionReceipt(f.items[0].tx))?.status === 1, 'el depósito de Across se ejecutó en el fork');
    ok(await pB.getTransactionCount(wallet.address) === nonceB0 + 1, 'una sola firma');
    await dev.eval(`window.__acrossEstado = 'filled'`);
    f = await hasta(x => ['listo', 'error'].includes(x.items[0]?.estado), 30000);
    ok(f.items[0]?.estado === 'listo', 'cuando Across dice «filled» lo da por llegado', JSON.stringify(f.items[0]));

    // ── 5. Across adulterado: no se firma ──
    console.log('\n▶ Si Across devuelve otro contrato, no se firma nada');
    await levantar();
    await abrir();
    await dev.eval(`window.__acrossAdulterar = true`);
    await elegir('USDC', '8453', 'ETH', '1');
    await tipear('5');
    f = await hasta(x => !!x.err && !x.errAmbar, 40000);
    ok(/no reconocemos/.test(f.err) && f.goOff, 'avisa y no deja seguir', f.err);
    ok(await pB.getTransactionCount(wallet.address) === nonceB0 + 1, 'no salió ninguna transacción');
    await dev.eval(`window.__acrossAdulterar = false`);

    // ── 6. Costo alto ──
    console.log('\n▶ Monto chico de Base a Ethereum: avisa que el costo es alto');
    await tipear('0,0002');
    await elegir('ETH', '8453', 'ETH', '1');
    await tipear('0,0002');
    f = await hasta(x => x.errAmbar || (x.err && !x.errAmbar), 40000);
    ok(f.errAmbar && /Ojo: el costo es el \d+ %/.test(f.err) && !f.goOff, 'aviso en amarillo, pero deja seguir', f.err);

    // ── 7. USDC entre redes sigue siendo Circle ──
    console.log('\n▶ USDC de Base a Ethereum sigue yendo por Circle, sin comisión de ChatWallet');
    await elegir('USDC', '8453', 'USDC', '1');
    await tipear('1');
    f = await hasta(x => !x.goOff || (x.err && !x.errAmbar), 40000);
    ok(/Circle/.test(f.ruta) && f.velocidad && !/ChatWallet/.test(f.cotiz), 'ruta Circle, con velocidad y sin comisión de ChatWallet', f.ruta);

    await casoGas();
} catch (e) {
    if (!e.solo) ok(false, 'el test se cortó', e.stack?.slice(0, 400));
} finally {
    if (dev) await dev.kill();
    relaySrv.close();
    try { fs.rmSync(DIR, { recursive: true, force: true }); } catch { }
}
console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
