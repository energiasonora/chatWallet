// Ethereum mainnet y «USDC on Ethereum» entre las redes de fábrica (4/12/2026).
// 1) Instalación nueva: están, y las redes de antes conservan su posición (la red elegida se
//    guarda por índice).
// 2) Quien ya había agregado mainnet a mano ("Ethereum Mainnet", del diccionario) y la tenía
//    elegida: su fila se reemplaza en el mismo lugar, sin duplicarse, y sigue elegida.
// 3) Saldo real en mainnet (ETH y USDC) por los nodos de la fila, contra la red de verdad.
// Se corre con tests/run-redes-ethereum.sh.
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import * as ethers from 'ethers';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://127.0.0.1:8855/dapp.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };

// Una cuenta con saldo conocido en mainnet (vitalik.eth): tiene ETH y USDC.
const CON_SALDO = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

class Dev {
    constructor(port, inicio) { this.port = port; this.inicio = inicio; this.id = 0; this.pending = new Map(); }
    async launch() {
        this.dir = fs.mkdtempSync(os.tmpdir() + '/cw-redes-eth-');
        this.proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
            `--remote-debugging-port=${this.port}`, `--user-data-dir=${this.dir}`, '--window-size=420,900', 'about:blank'], { stdio: 'ignore' });
        for (let i = 0; i < 60; i++) {
            await sleep(500);
            try {
                const page = (await (await fetch(`http://127.0.0.1:${this.port}/json/list`)).json()).find(t => t.type === 'page');
                if (page) return this.connect(page.webSocketDebuggerUrl);
            } catch { }
        }
        throw new Error('Chrome no levantó');
    }
    connect(url) {
        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(url);
            this.ws.onopen = async () => {
                await this.rpc('Page.enable'); await this.rpc('Runtime.enable');
                await this.rpc('Page.addScriptToEvaluateOnNewDocument', { source: this.inicio });
                resolve();
            };
            this.ws.onerror = reject;
            this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } };
        });
    }
    rpc(method, params = {}) { const id = ++this.id; return new Promise(res => { this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
    async eval(expr) {
        const r = await this.rpc('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
        return r.result?.result?.value;
    }
    async abrir() {
        await this.rpc('Page.navigate', { url: BASE });
        for (let i = 0; i < 80 && !(await this.eval(`typeof optionsList !== 'undefined' && optionsList.length > 0 && typeof cwSaldoDe === 'function'`).catch(() => false)); i++) await sleep(500);
    }
    kill() { try { this.proc.kill(); } catch { } try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch { } }
}

const clave = ethers.Wallet.createRandom().privateKey;
const base = `localStorage.setItem('xmtp-chat-wallet', '${clave}'); localStorage.setItem('chatwallet-lang', 'es');`;
const filas = `optionsList.map((n, i) => ({ i, nombre: n.TOKEN_CHAIN_NAME, id: String(n.TOKEN_CHAINID), token: n.TOKEN_ADDRESS || '', fav: !!n.isFavorite }))`;

// ── 1. Instalación nueva ──
let dev = new Dev(9415, `try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); ${base} } } catch (e) {}`);
let viejas;
try {
    await dev.launch();
    await dev.abrir();
    const f = await dev.eval(filas);
    const eth = f.find(n => n.nombre === 'Ethereum'), usdc = f.find(n => n.nombre === 'USDC on Ethereum');
    ok(eth && eth.id === '1' && !eth.token, 'instalación nueva: está «Ethereum» (chain 1, nativo)');
    ok(usdc && usdc.id === '1' && usdc.token.toLowerCase() === '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', 'y «USDC on Ethereum» con el USDC de Circle');
    ok(eth && usdc && eth.i === f.length - 2 && usdc.i === f.length - 1, 'van al final: las redes de antes no cambian de lugar', `${eth?.i}, ${usdc?.i} de ${f.length}`);
    viejas = f.filter(n => n.id !== '1').map(n => n.nombre);

    // ── 3. Saldos reales en mainnet ──
    const s = await dev.eval(`(async () => {
        const e = optionsList.find(n => n.TOKEN_CHAIN_NAME === 'Ethereum'), u = optionsList.find(n => n.TOKEN_CHAIN_NAME === 'USDC on Ethereum');
        const [a, b] = await Promise.all([cwSaldoDe(e, '${CON_SALDO}'), cwSaldoDe(u, '${CON_SALDO}')]);
        return { a, b, nodos: e.rpc.length };
    })()`);
    ok(s.a > 0 && s.b > 0, 'lee saldo real de ETH y de USDC en mainnet', `${s.a.toFixed(4)} ETH · ${s.b.toFixed(2)} USDC · ${s.nodos} nodos`);
} catch (e) { ok(false, 'escenario 1', e.message); }
finally { dev.kill(); }

// ── 2. Ya tenía mainnet a mano, y elegida ──
const aMano = { TOKEN_CHAIN_NAME: 'Ethereum Mainnet', TOKEN_CHAINID: '1', EXPLORER: 'https://etherscan.io/', API: 'https://cloudflare-eth.com', NATIVE_SYMBOL: 'ETH', isFavorite: true };
dev = new Dev(9416, `try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); ${base}
    localStorage.setItem('xmtp-chat-networks', JSON.stringify([
        { TOKEN_CHAIN_NAME: 'Sepolia', TOKEN_CHAINID: '11155111', API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: false },
        { TOKEN_CHAIN_NAME: 'Arbitrum Sepolia', TOKEN_CHAINID: '421614', API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: false },
        ${JSON.stringify(aMano)},
        { TOKEN_CHAIN_NAME: 'Arbitrum One', TOKEN_CHAINID: '42161', API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: false }
    ]));
    localStorage.setItem('xmtp-chat-selected-network', '2'); } } catch (e) {}`);
try {
    await dev.launch();
    await dev.abrir();
    const f = await dev.eval(filas);
    const nativosEth = f.filter(n => n.id === '1' && !n.token);
    ok(nativosEth.length === 1, 'no queda duplicada: una sola fila nativa de chain 1', nativosEth.map(n => n.nombre).join(', '));
    ok(f[2] && f[2].nombre === 'Ethereum' && f[2].fav === true, 'la fila a mano se reemplaza en su lugar y sigue favorita', JSON.stringify(f[2]));
    ok(f[3] && f[3].nombre === 'Arbitrum One', 'las de después no se corren', f[3]?.nombre);
    const elegida = await dev.eval(`localStorage.getItem('xmtp-chat-selected-network')`);
    ok(elegida === '2', 'la red elegida sigue siendo la misma posición (ahora «Ethereum»)', elegida);
    ok(f.filter(n => n.nombre === 'USDC on Ethereum').length === 1, '«USDC on Ethereum» se suma una vez');
    ok(f.find(n => n.nombre === 'USDC on Ethereum')?.fav === true, 'y entra con estrella (usa favoritas): si no, el selector no la muestra');
    // recargar no debe cambiar nada (la sincronía es idempotente)
    await dev.abrir();
    const f2 = await dev.eval(filas);
    ok(JSON.stringify(f2) === JSON.stringify(f), 'recargar no cambia la lista');
} catch (e) { ok(false, 'escenario 2', e.message); }
finally { dev.kill(); }

// ── 3. El caso real (5/12): actualizó a la 3.134, «USDC on Ethereum» quedó sin estrella ──
const filaUsdcEth = { TOKEN_CHAIN_NAME: 'USDC on Ethereum', TOKEN_CHAINID: '1', TOKEN_ADDRESS: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', TOKEN_SYMBOL: 'USDC', DECIMALS: 6, API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: false };
const filaEth = { TOKEN_CHAIN_NAME: 'Ethereum', TOKEN_CHAINID: '1', API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: true };
const filaBase = { TOKEN_CHAIN_NAME: 'Base', TOKEN_CHAINID: '8453', API: 'https://x', NATIVE_SYMBOL: 'ETH', isFavorite: true };
dev = new Dev(9416, `try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.clear(); ${base}
    localStorage.setItem('xmtp-chat-networks', JSON.stringify([${JSON.stringify(filaBase)}, ${JSON.stringify(filaEth)}, ${JSON.stringify(filaUsdcEth)}]));
    localStorage.setItem('xmtp-chat-selected-network', '1'); } } catch (e) {}`);
try {
    await dev.launch();
    await dev.abrir();
    let f = await dev.eval(filas);
    ok(f.find(n => n.nombre === 'USDC on Ethereum')?.fav === true, 'la corrección de una vez le pone la estrella a «USDC on Ethereum»');
    const menu = await dev.eval(`(renderTokenMenu(), document.getElementById('tokenSelectorList').textContent)`);
    ok(/USDC on Ethereum/.test(menu), 'y aparece en «Elegí la red»', menu.replace(/\s+/g, ' ').slice(0, 160));
    // Si después le saca la estrella a mano, recargar no se la vuelve a poner.
    await dev.eval(`(() => { const n = optionsList.find(x => x.TOKEN_CHAIN_NAME === 'USDC on Ethereum'); n.isFavorite = false; saveNetworks(); })()`);
    await dev.abrir();
    f = await dev.eval(filas);
    ok(f.find(n => n.nombre === 'USDC on Ethereum')?.fav === false, 'si se la saca a mano, no vuelve a aparecer sola (la corrección es una vez)');
    // Lo que llega por «Pasar a otra red» deja la red visible.
    await dev.eval(`cwCctpAsegurarRed('1')`);
    f = await dev.eval(filas);
    ok(f.find(n => n.nombre === 'USDC on Ethereum')?.fav === true, 'cuando te llega USDC a Ethereum por «Pasar a otra red», vuelve a tener estrella');
} catch (e) { ok(false, 'escenario 3', e.message); }
finally { dev.kill(); }

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
