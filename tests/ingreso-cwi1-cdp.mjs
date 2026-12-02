// CW Ingreso (cw-connect/INGRESO.md), lado billetera: escanear el QR CWI1 da el código de los
// vectores, en Modo frío y sin red; sin vínculo lo dice y no muestra código; otra cuenta no sirve.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const CDP = process.env.CDP || 'http://127.0.0.1:9347';
const BASE = process.env.BASE_URL || 'http://localhost:8835';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const V = JSON.parse(fs.readFileSync(new URL('../cw-connect/vectores-ingreso.json', import.meta.url), 'utf8')).casos[0];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; return c; };

const perfil = mkdtempSync(tmpdir() + '/ingreso-');
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${new URL(CDP).port}`, `--user-data-dir=${perfil}`, '--no-first-run', '--window-size=420,860', 'about:blank'], { stdio: 'ignore' });
let page;
for (let i = 0; i < 40 && !page; i++) { await sleep(300); try { page = (await (await fetch(`${CDP}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) { } }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
ws.onclose = () => { if (!ws.fin) { console.log('✗ se cayó Chrome'); process.exit(2); } };
const rpc = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => {
    const r = await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error((r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text).slice(0, 300));
    return r.result?.result?.value;
};
await rpc('Page.enable'); await rpc('Runtime.enable');
await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(1000);
await ev(`localStorage.setItem('xmtp-chat-wallet', ${JSON.stringify(V.clave)}); localStorage.setItem('chatwallet-lang','es');
          localStorage.setItem('cw:frioVisto','1'); window.alert = () => {}; true`);
await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(1200);
for (let i = 0; i < 40 && !(await ev(`!!window.currentWallet && !!window.CwIngreso`)); i++) await sleep(400);
await ev(`window.alert = (m) => { window.__alerta = m; }; true`);

const modal = () => ev(`(() => { const m = document.getElementById('cwIngresoModal'); if (!m) return null;
    const x = k => m.querySelector('[data-x="'+k+'"]'); return { sitio: x('sitio').textContent, codigo: x('codigo').style.display === 'none' ? null : x('codigo').textContent, texto: x('texto').textContent }; })()`);
const escanear = async q => { await ev(`document.getElementById('cwIngresoModal')?.remove(); handleScannedData(${JSON.stringify(q)})`); await sleep(500); return modal(); };

// Modo frío y "sin red": todo lo que sigue tiene que andar igual.
await ev(`document.getElementById('coldModeSwitch').click(); true`); await sleep(800);
ok(await ev(`document.body.classList.contains('cold-mode')`), 'en Modo frío');
await ev(`Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); window.dispatchEvent(new Event('offline')); true`);

const x0 = V.ingresos[0];
let m = await escanear(x0.qr);
ok(m && m.codigo === null, 'sin vínculo: no hay código');
ok(m && m.sitio === V.vinculo.sitio && /no está vinculado/.test(m.texto), 'y lo dice, con el sitio', m?.texto.slice(0, 60));
ok(/cámara/.test(m?.texto || ''), 'y ofrece entrar con la cámara de la compu');
// Firma directa (§11): recién al tocar el botón; el QR es el de los vectores (firma determinista).
ok(!(await ev(`document.querySelector('#cwIngresoModal [data-x="qr"]').dataset.dato || ''`)), 'no firma hasta que se toca el botón');
await ev(`document.querySelector('#cwIngresoModal [data-x="camara"]').click(); true`); await sleep(600);
const dato = await ev(`document.querySelector('#cwIngresoModal [data-x="qr"]').dataset.dato || ''`);
ok(dato === x0.qrFirma, 'el QR de la firma es el de los vectores', dato.slice(0, 40));
ok(await ev(`!!document.querySelector('#cwIngresoModal [data-x="qr"] canvas, #cwIngresoModal [data-x="qr"] svg')`), 'y se dibuja');

// Otra cuenta vinculada en el mismo sitio no sirve.
await ev(`localStorage.setItem('cw:ingreso-vinculos', JSON.stringify([{ sitio: ${JSON.stringify(V.vinculo.sitio)}, cuenta: '0x0000000000000000000000000000000000000001', sal: ${JSON.stringify(V.vinculo.sal)} }])); true`);
m = await escanear(x0.qr);
ok(m && m.codigo === null, 'el vínculo de otra cuenta no da código');

await ev(`localStorage.setItem('cw:ingreso-vinculos', JSON.stringify([${JSON.stringify({ ...V.vinculo, at: 1 })}])); true`);
for (const x of V.ingresos) {
    m = await escanear(x.qr);
    ok(m && m.codigo === x.codigo.slice(0, 4) + ' ' + x.codigo.slice(4), `código de los vectores ${x.codigo}`, m?.codigo);
}
ok(/Tipealo sólo en mail\.energiasonora\.org/.test(m?.texto || ''), 'pide tipearlo sólo en ese sitio');
ok(await ev(`navigator.onLine === false && document.body.classList.contains('cold-mode')`), 'todo sin red y en frío');

// Un sitio con HTML en el QR no pasa (leerQrIngreso exige host) → cae en el resto del escáner.
m = await escanear('CWI1|<img src=x onerror=alert(1)>.org|4Y8N2KQZ7MBT1XWC');
ok(m === null, 'un QR con un sitio inválido no abre el modal');

// El QR de CW Connect (vincular con red) escaneado en frío: dice que use «Entrar con código».
await ev(`window.__alerta = ''; document.getElementById('cwIngresoModal')?.remove(); true`);
await ev(`handleScannedData('chatwallet://wc?v=2&inbox=0x8ba1f109551bd432803012645ac136ddd64dba72&chain=1&app=mail.energiasonora.org&name=Soberano%20Mail&kind=once')`);
const alerta = await ev(`window.__alerta || ''`);
ok(/Entrar con código/.test(alerta) && !/todavía no está listo/.test(alerta), 'el QR de CW Connect en frío manda a «Entrar con código»', alerta.slice(0, 70));

// i18n
await ev(`setLanguage('en'); true`);
m = await escanear(x0.qr);
ok(/Type it only on/.test(m?.texto || ''), 'en inglés', m?.texto);
await ev(`setLanguage('fr'); true`);
m = await escanear('CWI1|otro.sitio.org|4Y8N2KQZ7MBT1XWC');
ok(m && m.codigo === null && /n’est pas lié/.test(m.texto), 'en francés, sitio sin vínculo', m?.texto.slice(0, 50));

ws.fin = true; ws.close(); chrome.kill(); await sleep(300); rmSync(perfil, { recursive: true, force: true });
console.log(`\n${fails === 0 ? '✅ todo en orden' : `❌ ${fails} fallo(s)`}`);
process.exit(fails === 0 ? 0 : 1);
