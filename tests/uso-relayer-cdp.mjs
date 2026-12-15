// Relayer falso + panel real: estadísticas y guardar configuración de la venta de gas.
import express from 'express';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
const D = process.env.TMPD || fs.mkdtempSync('/tmp/uso-relayer-');
fs.writeFileSync(D + '/libro.jsonl', [
  { ts: Date.now() - 86400000 * 3, tipo: 'erc3009', chainId: 8453, simbolo: 'USDC', ok: true, monto: '5000000', comision: '25000', gasWei: '900000000000' },
  { ts: Date.now() - 86400000, tipo: 'gas', chainId: 8453, simbolo: 'USDC', ok: true, monto: '406181', comision: '36926', ethVendidoWei: '100000000000000', gasWei: '500000000000' },
  { ts: Date.now() - 3600000, tipo: 'gas', chainId: 8453, simbolo: 'USDC', ok: true, monto: '406000', comision: '36900', ethVendidoWei: '100000000000000', gasWei: '500000000000' },
  { ts: Date.now() - 600000, tipo: 'gas', ok: false, motivo: 'ya tiene ETH' },
].map(f => JSON.stringify(f)).join('\n') + '\n');
fs.writeFileSync(D + '/relay.env', 'RELAY_ADMIN_TOKEN=tok-relay\n');
let cfg = { ventaGas: true, gasVentaWei: '100000000000000', comisionBps: 1000, comisionMin: '20000' };
const r = express(); r.use(express.json());
const adm = (q, s, n) => q.get('x-relay-token') === 'tok-relay' ? n() : s.status(401).json({ error: 'token' });
r.get('/api/relay/config', adm, (q, s) => s.json(cfg));
r.post('/api/relay/config', adm, (q, s) => { if (q.body.comisionBps > 5000) return s.status(400).json({ error: 'comisión: entre 0 % y 50 %' }); cfg = { ...cfg, ...Object.fromEntries(Object.entries(q.body).filter(([, v]) => v !== undefined)) }; s.json(cfg); });
r.get('/api/relay/salud', (q, s) => s.json({ ok: true, saldoPorRed: { 8453: '0.00148', 42161: '0.0009' } }));
r.get('/api/relay/gas', (q, s) => {
  if (!cfg.ventaGas) return s.status(503).json({ error: 'la venta de gas está pausada' });
  const costo = 0.369255 * Number(cfg.gasVentaWei) / 1e14, com = Math.max(costo * cfg.comisionBps / 10000, cfg.comisionMin / 1e6);
  s.json({ eth: cfg.gasVentaWei, ethLegible: String(Number(cfg.gasVentaWei) / 1e18), costoLegible: costo.toFixed(6), comisionLegible: com.toFixed(6), usdcLegible: (costo + com).toFixed(6), precioEthUsd: 3240.5 });
});
const srv = r.listen(3392);
process.env.USO_RELAY_URL = 'http://127.0.0.1:3392';
process.env.USO_RELAY_ENV = D + '/relay.env';
process.env.USO_RELAY_LEDGER = D + '/libro.jsonl';
process.env.USO_SECRET = 'secreto';
process.env.USO_HISTORIAL = D + '/hist.jsonl';
process.env.USO_MONITOR_DIR = D;
process.env.USO_POINTERS = D + '/nada.json';
const { app } = await import('../uso/uso-server.mjs');
const uso = app.listen(3391);
const adminAddr = '0xe14f241b23ac40487faedf68fff2a6c693780f82';
const cuerpo = `${adminAddr}.${Date.now() + 3600000}`;
const tok = `${cuerpo}.${crypto.createHmac('sha256', 'secreto').update(cuerpo).digest('hex')}`;
let fallas = 0; const ok = (c, m, x = '') => { console.log((c ? '✅ ' : '❌ ') + m + (x ? ' — ' + x : '')); if (!c) fallas++; };
const H = { authorization: 'Bearer ' + tok, 'content-type': 'application/json' };
// API
ok((await fetch('http://127.0.0.1:3391/api/uso/relayer')).status === 401, 'sin sesión no se ven los datos del relayer');
const j = await (await fetch('http://127.0.0.1:3391/api/uso/relayer', { headers: H })).json();
ok(j.total.ventasGas === 2 && j.total.transmisiones === 1 && Math.abs(j.total.gasComisionUsdc - 0.0738) < 1e-6, 'el libro separa ventas de gas y pagos transmitidos', JSON.stringify({ v: j.total.ventasGas, c: j.total.gasComisionUsdc, mov: j.total.movidoUsdc }));
ok(j.total.motivos['ya tiene ETH'] === 1, 'rechazos por motivo');
ok(j.vivo.config.comisionBps === 1000 && j.vivo.salud.saldoPorRed['8453'] === '0.00148', 'trae config y saldo en vivo del relayer');
ok(!JSON.stringify(j).includes('tok-relay'), 'el token del relayer no sale al navegador');
const mal = await fetch('http://127.0.0.1:3391/api/uso/relayer/config', { method: 'POST', headers: H, body: JSON.stringify({ comisionBps: 9000 }) });
ok(mal.status === 400 && /50 %/.test((await mal.json()).error), 'el error del relayer llega tal cual al panel');
// Navegador
const CHROME = process.env.CHROME;
const ch = spawn(CHROME, ['--headless', '--remote-debugging-port=9391', '--user-data-dir=' + D + '/perfil', '--window-size=900,1400', 'about:blank'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));
const tabs = await (await fetch('http://127.0.0.1:9391/json')).json();
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = {};
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend[d.id]) { pend[d.id](d.result); delete pend[d.id]; } };
const cdp = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
await cdp('Page.navigate', { url: 'http://127.0.0.1:3391/' });
await new Promise(r => setTimeout(r, 1200));
const LLAVE = await ev(`(document.documentElement.innerHTML.match(/const LLAVE\\s*=\\s*'([^']+)'/)||[])[1]`);
await ev(`sessionStorage.setItem(${JSON.stringify(LLAVE)}, ${JSON.stringify(tok)})`);
await cdp('Page.reload'); await new Promise(r => setTimeout(r, 2500));
await ev(`document.querySelector('nav.pestanas button[data-v="uso"]')?.click()`);
for (let i = 0; i < 40 && !(await ev(`!!document.getElementById('relCfg')`)); i++) await new Promise(r => setTimeout(r, 300));
const txt = await ev(`document.getElementById('relayerSec')?.innerText || ''`);
ok(/0,00148 ETH|0.00148 ETH/.test(txt) && /cargas de gas vendidas/.test(txt) && /servicio/.test(txt), 'la sección muestra saldo, carga de hoy y ventas', txt.split('\n').slice(0, 6).join(' | '));
await ev(`document.getElementById('relayerSec').scrollIntoView()`);
const shot = async (n) => { const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(D + '/' + n, Buffer.from(s.data, 'base64')); };
await shot('panel-relayer.png');
await ev(`document.getElementById('rcPct').value='15'; document.getElementById('rcMin').value='0.03'; document.getElementById('relCfg').requestSubmit()`);
await new Promise(r => setTimeout(r, 1200));
ok(cfg.comisionBps === 1500 && cfg.comisionMin === '30000' && cfg.ventaGas === true, 'Guardar cambia la configuración del relayer', JSON.stringify(cfg));
ok(await ev(`document.getElementById('rcMsg')?.textContent`) === 'Guardado.' && await ev(`document.getElementById('rcPct').value`) === '15', 'y el panel muestra lo nuevo');
await ev(`document.getElementById('rcPct').value='90'; document.getElementById('relCfg').requestSubmit()`);
await new Promise(r => setTimeout(r, 800));
ok(cfg.comisionBps === 1500 && await ev(`!document.getElementById('rcPct').checkValidity()`), 'un disparate (90 %) lo frena el formulario: no llega al relayer');
await ev(`document.getElementById('rcActiva').checked=false; document.getElementById('rcPct').value='15'; document.getElementById('relCfg').requestSubmit()`);
await new Promise(r => setTimeout(r, 1200));
ok(cfg.ventaGas === false && /pausada/.test(await ev(`document.getElementById('relayerSec').innerText`)), 'pausar la venta desde el panel');
await ev(`document.getElementById('relayerSec').scrollIntoView()`);
await shot('panel-relayer-pausada.png');
ch.kill(); srv.close(); uso.close();
console.log(fallas ? `${fallas} fallas` : 'Todo verde'); process.exit(fallas ? 1 : 0);
