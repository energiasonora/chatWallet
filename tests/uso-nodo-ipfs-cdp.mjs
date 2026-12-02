// Panel de uso (uso/panel.html): el resumen del nodo IPFS al tocar su tarjeta con datos simulados que pasan por la función
// real caja() del servidor. No toca la caja. Correr: node tests/uso-nodo-ipfs-cdp.mjs
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; };
const SHOTS = process.env.SHOTS;

// Un directorio de monitor falso: 24 h de muestras con el nodo sincronizando.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-uso-ipfs-'));
process.env.USO_MONITOR_DIR = dir;
const ahora = Math.floor(Date.now() / 1000);
const muestras = [];
for (let k = 288; k >= 0; k--) {
    const t = ahora - k * 300, horas = (288 - k) / 12;
    muestras.push({ t, temp: 46, carga: 1.1, ram: 1400, disco: 60, corriente: true, ok: 27, total: 27,
        ipfs_mb: Math.round(500 + horas * 2), ipfs_pares: 30 + (k % 7), ipfs_pines: 1180 });
}
fs.writeFileSync(path.join(dir, 'muestras.jsonl'), muestras.map(m => JSON.stringify(m)).join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'incidentes.jsonl'), '');
const escenario = (repo, extra = []) => {
    fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify({
        timestamp: new Date().toISOString(), all_ok: true,
        sistema: { temp_c: 46, carga: [1.1, 1, 1], nucleos: 2, ram_total_mb: 3798, ram_libre_mb: 1400, disco_pct: 60, disco_libre_gb: 28, discos: [], arriba_seg: 500000, corriente: true, bateria_pct: 0 },
        services: [{ id: 'internet', name: 'Internet', status: 'ok', info: {}, grupo: 'afuera' },
                   { id: 'ipfs', name: 'IPFS (nodo)', status: 'ok', info: { pid: '1141', port_ok: true }, grupo: 'servicios' },
                   { id: 'upload_server', name: 'Respaldos (upload-server)', status: 'ok', info: { pid: '1200', port_ok: true }, grupo: 'servicios' },
                   { id: 'relayer', name: 'Relayer ERC-3009', status: 'ok', info: { pid: '1300', port_ok: true }, grupo: 'servicios' },
                   { id: 'tunel_gateway', name: 'Túnel del gateway', status: 'ok', info: { pid: '1144' }, grupo: 'servicios' },
                   { id: 'web_gateway', name: 'gateway.chatwallet.org', status: 'ok', info: { url: 'https://gateway.chatwallet.org/ipfs/bafkqaaa' }, grupo: 'afuera' },
                   { id: 'ipfs_repo', name: 'Repo IPFS', status: repo.repo_pct >= 85 ? 'degraded' : 'ok', info: repo, grupo: 'maquina' },
                   { id: 'pin_probe', name: 'Persistencia de pins', status: 'ok', info: { cid: 'bafk…' }, grupo: 'almacenamiento' },
                   { id: 'copia', name: 'Copia de respaldos (Samsung)', status: 'ok', info: { ultimo_ok: ahora - 7200, resultado: 'ok', cids: 1184, mb: 134 }, grupo: 'almacenamiento' },
                   ...extra],
        abiertos: [], arranque_monitor: ahora - 3600 }));
};
const { caja } = await import('../uso/uso-server.mjs');
const datos = () => JSON.stringify({ generado: new Date().toISOString(), caja: caja(Date.now()), roadmap: { items: [] },
    respaldos: { error: 'x' }, subidas: { error: 'x' }, avisos: { error: 'x' }, relayer: { error: 'x' }, descargas: { error: 'x' }, visitas: { error: 'x' }, blog: { error: 'x' }, historial: [] });

// Servidor de prueba: el panel tal cual y la API simulada.
const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/api/uso/')) { res.setHeader('content-type', 'application/json'); return res.end(datos()); }
    res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(fs.readFileSync('uso/panel.html'));
}).listen(8854, '127.0.0.1');

const udir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-uso-chrome-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-first-run',
    '--remote-debugging-port=9466', `--user-data-dir=${udir}`, 'about:blank'], { stdio: 'ignore' });
let ws;
for (let i = 0; i < 40 && !ws; i++) { await sleep(500); try { const l = await (await fetch('http://127.0.0.1:9466/json/list')).json(); const pg = l.find(t => t.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch { } }
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const errores = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const rpc = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const esperar = async (expr, seg = 15) => { for (let i = 0; i < seg * 4; i++) { if (await ev(expr)) return true; await sleep(250); } return false; };
const foto = async (n) => { if (!SHOTS) return; const r = await rpc('Page.captureScreenshot', { captureBeyondViewport: true }); fs.writeFileSync(`${SHOTS}/uso-${n}.png`, Buffer.from(r.result.data, 'base64')); };
await rpc('Page.enable'); await rpc('Runtime.enable');
await rpc('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

const entrar = async () => {
    await rpc('Page.navigate', { url: 'http://127.0.0.1:8854/' });
    await sleep(800);
    await ev(`sessionStorage.setItem('cw-uso-sesion', 'prueba'); localStorage.setItem('cw-panel-vista', 'caja'); true`);
    await rpc('Page.navigate', { url: 'http://127.0.0.1:8854/' });
};
const REPO = { repo_pct: 3.6, repo: '548 MB de 15.0 GB', mb: 548, tope_mb: 15000, pines: 1185, pares: 39, version: '0.42.0',
    trafico: { TotalIn: '29 MB', TotalOut: '28 MB', RateIn: '953 B/s', RateOut: '3.8 kB/s' } };
const abrirTarjeta = async (nombre) => { await ev(`[...document.querySelectorAll('.servicio')].find(s => s.querySelector('b')?.textContent === ${JSON.stringify(nombre)})?.click(); true`); await sleep(200); };
const dialogo = () => ev(`(() => { const d = document.getElementById('dlgIpfs'); return { abierto: d.open, txt: d.textContent.replace(/\\s+/g, ' '),
    graf: [...d.querySelectorAll('.grafico .cab .tenue')].map(e => e.textContent), svgs: d.querySelectorAll('.grafico svg path').length,
    partes: [...d.querySelectorAll('.servicio b')].map(b => b.textContent), ancho: d.scrollWidth <= d.clientWidth + 1 }; })()`);
try {
    console.log('── todo bien ──');
    escenario(REPO);
    await entrar();
    ok(await esperar(`[...document.querySelectorAll('.servicio b')].some(b => b.textContent === 'IPFS (nodo)')`), 'aparece la tarjeta del nodo IPFS');
    ok(await ev(`[...document.querySelectorAll('.servicio')].find(s => s.querySelector('b').textContent === 'IPFS (nodo)').textContent.includes('Ver todo el resumen')`), 'la tarjeta invita a ver el resumen');
    ok(!(await ev(`[...document.querySelectorAll('.servicio')].find(s => s.querySelector('b').textContent === 'Relayer ERC-3009').classList.contains('abre')`)), 'el relayer no abre el resumen');
    await abrirTarjeta('IPFS (nodo)');
    let d = await dialogo();
    ok(d.abierto, 'tocar «IPFS (nodo)» abre el resumen');
    ok(/Todo en orden/.test(d.txt) && /Kubo 0\.42\.0/.test(d.txt) && /PID 1141/.test(d.txt), 'estado, versión y PID', d.txt.slice(0, 100));
    ok(/548 MB de 15\.0 GB/.test(d.txt) && /3,6 %/.test(d.txt), 'el repo contra su tope');
    ok(/1\.185/.test(d.txt) && /respaldos fijados/.test(d.txt) && /39/.test(d.txt) && /pares conectados/.test(d.txt), 'pines y pares');
    ok(/29 MB/.test(d.txt) && /ahora 3\.8 kB\/s/.test(d.txt), 'tráfico');
    ok(/1\.184/.test(d.txt) && /copiados a la Samsung/.test(d.txt), 'la copia a la Samsung');
    ok(/crece 48 MB\/día/.test(d.txt), 'cuánto crece el repo por día', (d.txt.match(/crece [^ ]+ MB\/día|ritmo[^E]*/) || [''])[0]);
    const esperadas = ['IPFS (nodo)', 'Repo IPFS', 'Persistencia de pins', 'Túnel del gateway', 'gateway.chatwallet.org', 'Respaldos (upload-server)', 'Copia de respaldos (Samsung)'];
    ok(esperadas.every(p => d.partes.includes(p)) && !d.partes.includes('Relayer ERC-3009'), 'todas las partes y nada más', d.partes.join(' · '));
    ok(d.graf.includes('Tamaño del repo') && d.graf.includes('Pares conectados') && d.svgs >= 4, 'los dos gráficos');
    ok(d.ancho && await ev(`document.documentElement.scrollWidth`) <= 390, 'entra a lo ancho en el celu');
    await foto('ipfs-1-resumen');
    await ev(`document.getElementById('ipfsCerrar').click(); true`);
    ok(!(await dialogo()).abierto, 'Cerrar lo cierra');
    await abrirTarjeta('Repo IPFS');
    ok((await dialogo()).abierto, 'tocar «Repo IPFS» también lo abre');
    await ev(`document.getElementById('dlgIpfs').close(); true`);
    await ev(`(() => { const t = [...document.querySelectorAll('.servicio')].find(s => s.querySelector('b').textContent === 'IPFS (nodo)'); t.focus(); t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
    ok((await dialogo()).abierto, 'con el teclado (Enter) también');

    console.log('── 7 días ──');
    await ev(`document.getElementById('dlgIpfs').close(); document.querySelector('.segmentos button[data-r="7d"]').click(); true`);
    await sleep(300);
    await abrirTarjeta('IPFS (nodo)');
    d = await dialogo();
    ok(/7 días/.test(d.txt) && d.svgs >= 4, 'gráficos en 7 días (promedio por hora)');
    await ev(`document.getElementById('dlgIpfs').close(); document.querySelector('.segmentos button[data-r="24h"]').click(); true`);

    console.log('── con problemas ──');
    escenario({ ...REPO, repo_pct: 88, repo: '13200 MB de 15.0 GB', mb: 13200, pares: 0 },
        [{ id: 'web_backup', name: 'backup.chatwallet.org', status: 'down', info: { url: 'https://backup.chatwallet.org/health', error: 'HTTP 530' }, grupo: 'afuera' }]);
    await entrar();
    await esperar(`!!document.querySelector('.servicio')`);
    await abrirTarjeta('backup.chatwallet.org');
    d = await dialogo();
    ok(d.abierto && /Con problemas: .*Repo IPFS.*backup\.chatwallet\.org|Con problemas: .*backup\.chatwallet\.org/.test(d.txt), 'dice qué parte anda mal', (d.txt.match(/Con problemas:[^K]*/) || [''])[0]);
    ok(await ev(`document.querySelector('#dlgIpfs .pildora').classList.contains('mal') && document.querySelector('#dlgIpfs .progreso').classList.contains('aviso')`), 'píldora roja y repo en amarillo');
    ok(await ev(`[...document.querySelectorAll('#dlgIpfs .dato')].find(x => x.textContent.includes('pares conectados')).classList.contains('aviso')`), 'sin pares, en amarillo');
    await foto('ipfs-2-problemas');

    console.log('── refresco con el resumen abierto ──');
    escenario({ ...REPO, pines: 1999 });
    await ev(`document.getElementById('recargar').click(); true`);
    ok(await esperar(`document.getElementById('dlgIpfs').open && document.getElementById('dlgIpfs').textContent.includes('1.999')`, 8), 'el resumen abierto se actualiza solo');

    console.log('── monitor viejo (sin los datos nuevos) ──');
    escenario({ repo_pct: 3.6, repo: '542 MB de 15.0 GB' });
    await entrar();
    await esperar(`!!document.querySelector('.servicio')`);
    await abrirTarjeta('IPFS (nodo)');
    d = await dialogo();
    ok(d.abierto && /542 MB de 15\.0 GB/.test(d.txt) && /—/.test(d.txt), 'con el monitor de antes muestra lo que hay y «—» en lo que falta');

    ok(!errores.length, 'sin excepciones', errores.join(' | ').slice(0, 300));
} catch (e) { ok(false, 'la prueba se cortó', e.message); }
finally { try { ws.close(); } catch { } proc.kill('SIGKILL'); srv.close(); try { fs.rmSync(dir, { recursive: true }); fs.rmSync(udir, { recursive: true, force: true }); } catch { } }
console.log(fails ? `\n${fails} fallaron` : '\ntodo bien');
process.exit(fails ? 1 : 0);
