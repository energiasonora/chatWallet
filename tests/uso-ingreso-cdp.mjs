// Panel de uso: entrar sin red con ChatWallet (CW Ingreso §11). El servidor es el real (uso-server.mjs),
// la billetera firma como ChatWallet (cw-ingreso.mjs) y la cámara es simulada: BarcodeDetector devuelve
// lo que la prueba pone «delante». Correr: node tests/uso-ingreso-cdp.mjs
import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { ethers } from 'ethers';
import * as CWI from '../cw-connect/cw-ingreso.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; };
const SHOTS = process.env.SHOTS;

const admin = ethers.Wallet.createRandom(), intruso = ethers.Wallet.createRandom();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-uso-ingreso-'));
fs.mkdirSync(path.join(tmp, 'monitor'));
fs.writeFileSync(path.join(tmp, 'monitor', 'status.json'), JSON.stringify({ timestamp: new Date().toISOString(), all_ok: true,
    sistema: { temp_c: 44, carga: [0.4, 0.3, 0.2], nucleos: 2 }, services: [], abiertos: [] }));
const nada = 'http://127.0.0.1:9/';
Object.assign(process.env, {
    USO_ADMINS: admin.address, USO_MONITOR_DIR: path.join(tmp, 'monitor'), USO_ROADMAP: path.join(tmp, 'roadmap.json'),
    USO_POINTERS: path.join(tmp, 'p.json'), USO_RELAY_LEDGER: path.join(tmp, 'l.jsonl'), USO_HISTORIAL: path.join(tmp, 'h.jsonl'),
    USO_UPLOAD_METRICS: nada, USO_NTFY_STATS: nada, USO_AVISOS_API: nada, CF_API_TOKEN: '',
});
const { app } = await import('../uso/uso-server.mjs');
const srv = app.listen(8855, '127.0.0.1');
const BASE = 'http://127.0.0.1:8855';

// ChatWallet: lee CWI1|sitio|desafío, firma textoEntrada y arma CWI1F|cuenta|firma.
const firmarComoChatWallet = async (qr, billetera = admin, sitio) => {
    const q = CWI.leerQrIngreso(qr);
    const firma = await billetera.signMessage(CWI.textoEntrada({ sitio: sitio || q.sitio, desafio: q.desafio }));
    return CWI.armarQrFirma({ cuenta: billetera.address, firma });
};

const udir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-uso-chrome-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-first-run',
    '--remote-debugging-port=9467', `--user-data-dir=${udir}`, 'about:blank'], { stdio: 'ignore' });
let ws;
for (let i = 0; i < 40 && !ws; i++) { await sleep(500); try { const l = await (await fetch('http://127.0.0.1:9467/json/list')).json(); const pg = l.find(t => t.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch { } }
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const errores = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const rpc = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
    setTimeout(() => { if (pend.delete(i)) rej(new Error('CDP sin respuesta: ' + method)); }, 20000); });
const ev = async (expr) => (await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const esperar = async (expr, seg = 10) => { for (let i = 0; i < seg * 4; i++) { if (await ev(expr)) return true; await sleep(250); } return false; };
const foto = async (n) => { if (!SHOTS) return; const r = await rpc('Page.captureScreenshot', {}); fs.writeFileSync(`${SHOTS}/uso-ingreso-${n}.png`, Buffer.from(r.result.data, 'base64')); };
await rpc('Page.enable'); await rpc('Runtime.enable');
await rpc('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

const CAMARA_FALSA = `
    window.__camaraPedida = 0;
    navigator.mediaDevices.getUserMedia = async () => { window.__camaraPedida++; const c = document.createElement('canvas'); c.width = 64; c.height = 48;
        c.getContext('2d').fillRect(0, 0, 64, 48); return c.captureStream(5); };
    window.BarcodeDetector = class { async detect() { return window.__qr ? [{ rawValue: window.__qr }] : []; } };`;
const abrir = async (conCamara = true) => {
    const { result } = await rpc('Page.addScriptToEvaluateOnNewDocument', { source: conCamara ? CAMARA_FALSA : 'delete window.BarcodeDetector;' });
    await ev(`try { sessionStorage.clear(); } catch {} true`);   // la sesión sobrevive a la navegación en la misma pestaña
    await rpc('Page.navigate', { url: BASE + '/' });
    await esperar(`!!document.getElementById('sinRedBtn') && !document.getElementById('puerta').hidden`);
    await rpc('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier });
};
const qrActual = () => ev(`document.getElementById('sinRedQr').dataset.qr || ''`);
const estado = () => ev(`document.getElementById('sinRedEstado').textContent`);
const mostrarDelante = (txt) => ev(`window.__qr = ${JSON.stringify(txt)}; true`);

try {
    console.log('── entra el admin ──');
    await abrir();
    ok(await ev(`document.getElementById('sinRedBtn').textContent.includes('sin red')`), 'la puerta ofrece «Entrar sin red»');
    await ev(`document.getElementById('sinRedBtn').click(); true`);
    ok(await esperar(`!!document.querySelector('#sinRedQr svg')`), 'muestra el QR del desafío');
    const qr = await qrActual();
    ok(/^CWI1\|uso\.chatwallet\.org\|[0-9A-HJKMNP-TV-Z]{16}$/.test(qr), 'QR CWI1 con el sitio del panel', qr);
    ok(await ev(`document.getElementById('sinRedSitio').textContent`) === 'uso.chatwallet.org', 'nombra el sitio que hay que confirmar en ChatWallet');
    ok(/Vence en [45]:\d\d/.test(await ev(`document.getElementById('sinRedVence').textContent`)), 'cuenta regresiva de 5 min');
    ok(await esperar(`window.__camaraPedida === 1 && !document.getElementById('sinRedVideo').hidden`), 'abre la cámara sola');
    ok(await ev(`document.documentElement.scrollWidth`) <= 390, 'entra a lo ancho en el celu');
    await foto('1-qr');
    await mostrarDelante(await firmarComoChatWallet(qr));
    ok(await esperar(`!document.getElementById('panel').hidden && !!sessionStorage.getItem('cw-uso-sesion')`), 'lee la firma con la cámara y entra al panel');
    const token = await ev(`sessionStorage.getItem('cw-uso-sesion')`);
    ok((await fetch(BASE + '/api/uso/caja', { headers: { authorization: 'Bearer ' + token } })).status === 200, 'la sesión vale en la API');
    ok(await ev(`!document.querySelector('video')?.srcObject?.active`), 'la cámara queda apagada');
    await foto('2-adentro');

    console.log('── la misma firma no sirve dos veces ──');
    const firmaVieja = await ev(`window.__qr`);
    const p = CWI.leerQrFirma(firmaVieja), d = CWI.leerQrIngreso(qr).desafio;
    const r2 = await fetch(BASE + '/api/uso/ingreso/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ desafio: d, ...p }) });
    ok(r2.status === 401 && (await r2.json()).vencido, 'repetir la firma: el desafío ya no existe');

    console.log('── otra wallet ──');
    await abrir();
    await ev(`document.getElementById('sinRedBtn').click(); true`);
    await esperar(`!!document.getElementById('sinRedQr').dataset.qr`);
    await mostrarDelante(await firmarComoChatWallet(await qrActual(), intruso));
    ok(await esperar(`document.getElementById('sinRedEstado').textContent.includes('no tiene acceso')`), 'una wallet sin permiso no entra', await estado());
    await sleep(1500);   // la cámara la sigue viendo: no tiene que reenviarla ni gastar el QR
    ok(/no tiene acceso.*Mostrá otra firma/.test(await estado()), 'la firma rechazada no se reenvía mientras sigue delante', await estado());
    ok(await ev(`document.getElementById('panel').hidden && !sessionStorage.getItem('cw-uso-sesion')`), 'y no queda sesión');
    await mostrarDelante('');
    await sleep(300);
    await mostrarDelante(await firmarComoChatWallet(await qrActual()));
    ok(await esperar(`!document.getElementById('panel').hidden`), 'después la del admin, con el mismo QR, sí entra');

    console.log('── firma para otro sitio ──');
    await abrir();
    await ev(`document.getElementById('sinRedBtn').click(); true`);
    await esperar(`!!document.getElementById('sinRedQr').dataset.qr`);
    await mostrarDelante(await firmarComoChatWallet(await qrActual(), admin, 'mail.energiasonora.org'));
    ok(await esperar(`/no es de esa cuenta/.test(document.getElementById('sinRedEstado').textContent)`), 'una firma hecha para otro sitio no entra', await estado());
    await mostrarDelante('cualquier cosa');
    await ev(`window.cwUsoFirmaLeida('CWI1F|nada'); true`);
    ok(/no es una firma de ChatWallet/.test(await estado()), 'un QR que no es una firma: lo dice');

    console.log('── 5 intentos y muere ──');
    const dz = await (await fetch(BASE + '/api/uso/ingreso/desafio', { method: 'POST' })).json();
    const mala = CWI.leerQrFirma(await firmarComoChatWallet(dz.qr, intruso));
    for (let k = 0; k < 5; k++) await fetch(BASE + '/api/uso/ingreso/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ desafio: dz.desafio, ...mala }) });
    const buena = CWI.leerQrFirma(await firmarComoChatWallet(dz.qr));
    const r5 = await fetch(BASE + '/api/uso/ingreso/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ desafio: dz.desafio, ...buena }) });
    ok(r5.status === 401, 'tras 5 intentos fallidos ni la firma buena entra con ese desafío');
    const rx = await fetch(BASE + '/api/uso/ingreso/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ desafio: 'NOEXISTE00000000', ...buena }) });
    ok(rx.status === 401, 'un desafío inventado no entra');

    console.log('── «Otro QR» y «Volver» ──');
    await abrir();
    await ev(`document.getElementById('sinRedBtn').click(); true`);
    await esperar(`!!document.getElementById('sinRedQr').dataset.qr`);
    const q1 = await qrActual();
    await ev(`document.getElementById('sinRedOtro').click(); true`);
    ok(await esperar(`document.getElementById('sinRedQr').dataset.qr !== ${JSON.stringify(q1)}`), '«Otro QR» trae un desafío nuevo');
    await ev(`document.getElementById('sinRedVolver').click(); true`);
    ok(await ev(`document.getElementById('sinRedPaso').hidden && !document.getElementById('sinRedBtn').hidden && !document.getElementById('cwBtn').hidden`), '«Volver» deja la puerta como estaba');

    console.log('── navegador sin lector de QR ──');
    await abrir(false);
    await ev(`document.getElementById('sinRedBtn').click(); true`);
    ok(await esperar(`/abrí el panel en Chrome/.test(document.getElementById('sinRedEstado').textContent)`), 'lo dice en vez de quedarse mudo');

    ok(!errores.length, 'sin excepciones', errores.join(' | ').slice(0, 300));
} catch (e) { ok(false, 'la prueba se cortó', e.stack || e.message); }
finally { try { ws.close(); } catch { } proc.kill('SIGKILL'); srv.close(); try { fs.rmSync(tmp, { recursive: true }); fs.rmSync(udir, { recursive: true, force: true }); } catch { } }
console.log(fails ? `\n${fails} fallaron` : '\ntodo bien');
process.exit(fails ? 1 : 0);
