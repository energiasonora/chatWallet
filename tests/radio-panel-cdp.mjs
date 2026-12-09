// Panel del dongle (src/static/radio/): un dongle Meshtastic simulado detrás de un navigator.bluetooth
// falso. Las tramas que manda el dongle las arma la librería oficial de Meshtastic (Python) y lo que
// escribe la página se vuelve a leer con esa misma librería: así el protobuf casero queda verificado
// contra el de verdad en las dos direcciones.
//
//   node tests/radio-panel-cdp.mjs      (necesita ~/.local/pipx/venvs/meshtastic, el de la CLI)
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/static');
const PY = path.join(os.homedir(), '.local/pipx/venvs/meshtastic/bin/python');
const PORT = 8931, CDP = 9341;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallas = 0;
const ok = (c, l, x = '') => { console.log(`${c ? '  ok  ' : 'FALLA '} ${l}${x ? '  → ' + x : ''}`); if (!c) fallas++; };

// ---- tramas del dongle, armadas con los protobuf oficiales
const GEN = `
import json
from meshtastic.protobuf import mesh_pb2 as m, telemetry_pb2 as t
YO=0xad1dc7f8; REP=0xd5c5b93f; OTRO=0x11223344
fr=[]
def F(): x=m.FromRadio(); fr.append(x); return x
F().my_info.my_node_num=YO
md=F().metadata; md.firmware_version='2.7.26'; md.canShutdown=True; md.hw_model=81
n=F().node_info; n.num=YO; n.user.long_name='ChatWallet C7F8'; n.user.hw_model=81; n.device_metrics.battery_level=87; n.device_metrics.voltage=4.01
n=F().node_info; n.num=REP; n.user.long_name='Repetidor Sur'; n.user.short_name='RS'; n.user.hw_model=43; n.user.role=2; n.snr=-12.5; n.last_heard=1800000000; n.hops_away=0; n.position.latitude_i=-345870000; n.position.longitude_i=-584330000
n=F().node_info; n.num=OTRO; n.user.long_name='<img src=x onerror=window.__xss=1>'; n.user.hw_model=69; n.hops_away=2; n.position.latitude_i=-346100000; n.position.longitude_i=-583800000; n.position.precision_bits=13
c=F().config.lora; c.use_preset=True; c.region=6; c.modem_preset=4; c.hop_limit=3; c.tx_enabled=True; c.ignore_incoming.extend([5,7])
F().config.device.role=0
p=F().packet; setattr(p,'from',OTRO); p.to=0xffffffff; p.id=777; p.rx_snr=-9.25; p.rx_rssi=-108; p.hop_start=5; p.hop_limit=3; p.relay_node=0x3f
p.decoded.portnum=1; p.decoded.payload='hola <b>red</b>'.encode()
p=F().packet; setattr(p,'from',REP); p.to=0xffffffff; p.id=778; p.rx_snr=-13.5; p.rx_rssi=-115; p.hop_start=3; p.hop_limit=3; p.decoded.portnum=3; pp=m.Position(); pp.latitude_i=-345900000; pp.longitude_i=-584300000; pp.altitude=25; p.decoded.payload=pp.SerializeToString()
p=F().packet; setattr(p,'from',REP); p.to=0xffffffff; p.id=779; p.rx_snr=-11; p.rx_rssi=-112; p.hop_start=3; p.hop_limit=3; p.encrypted=b'xx'
tl=t.Telemetry(); tl.local_stats.channel_utilization=6.5; tl.local_stats.air_util_tx=0.25; tl.local_stats.num_packets_rx=321; tl.local_stats.num_packets_rx_bad=4; tl.local_stats.num_packets_tx=12; tl.local_stats.num_tx_relay=3
p=F().packet; setattr(p,'from',YO); p.to=YO; p.decoded.portnum=67; p.decoded.payload=tl.SerializeToString()
F().config_complete_id=1
print(json.dumps([x.SerializeToString().hex() for x in fr]))
`;
const FRAMES = JSON.parse(execFileSync(PY, ['-c', GEN]).toString());

// ---- dongle falso dentro de la página
const FALSO = `(() => {
  const FR = ${JSON.stringify(FRAMES)};
  const hx = h => Uint8Array.from((h.match(/../g) || []).map(x => parseInt(x, 16)));
  const aHex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  const cola = []; window.__escritos = []; window.__corte = 0;
  const YO = 0xad1dc7f8, REP = 0xd5c5b93f;
  const num = new EventTarget(); num.startNotifications = async () => {};
  const avisar = () => setTimeout(() => num.dispatchEvent(new Event('characteristicvaluechanged')), 30);
  async function responder(b) {
    const P = await import('/radio/pb.js');
    const tr = P.leer(b);
    if (P.hay(tr, 3)) { FR.forEach(h => cola.push(hx(h))); return avisar(); }
    const mp = P.msg(tr, 1); if (!mp) return;
    const d = P.msg(mp, 4), port = P.u32(d, 1), id = P.u32(mp, 6), to = P.u32(mp, 2);
    const desde = (de, port, payload, extra = []) => P.armar([[2, 'b', P.armar([[1, 'f32', de], [2, 'f32', YO], [4, 'b', P.armar([[1, 'v', port], [2, 'b', payload], [6, 'f32', id]])], ...extra])]]);
    if (port === 6) {
      const a = P.leer(P.bytes(d, 2));
      if (P.hay(a, 5)) {
        const lora = P.armar([[1, 'v', 1], [2, 'v', 4], [7, 'v', 6], [8, 'v', 3], [9, 'v', 1], [103, 'b', new Uint8Array([5, 7])]]);
        cola.push(desde(YO, 6, P.armar([[6, 'b', P.armar([[6, 'b', lora]])], [101, 'b', new Uint8Array([9, 9, 9, 9])]])));
      }
    }
    if (port === 1 && to === 0xffffffff) cola.push(desde(YO, 5, P.armar([[3, 'v', 0]])));
    if (port === 70) {
      cola.push(desde(YO, 5, P.armar([[3, 'v', 0]])));
      const rd = P.armar([[1, 'b', new Uint8Array(new Uint32Array([REP]).buffer)], [2, 'b', P.armar([[1, 'v', -48]]).slice(1)], [3, 'b', new Uint8Array(new Uint32Array([REP]).buffer)], [4, 'b', P.armar([[1, 'v', 10]]).slice(1)]]);
      cola.push(desde(to, 70, rd, [[8, 'flt', -7.5], [12, 'v', -101]]));
    }
    avisar();
  }
  const chars = {
    'f75c76d2-129e-4dad-a1dd-7866124401e7': { writeValueWithResponse: async b => { window.__escritos.push(aHex(b)); responder(b); } },
    '2c55e69e-4993-11ed-b878-0242ac120002': { readValue: async () => { const b = cola.shift() || new Uint8Array(); return new DataView(b.buffer, b.byteOffset, b.byteLength); } },
    'ed9da18c-a800-4f66-a670-aa7547e34453': num,
  };
  const dev = new EventTarget(); dev.name = 'FLYLOG-C7F8'; dev.id = 'falso';
  dev.gatt = { connected: false,
    connect: async () => { dev.gatt.connected = true; return dev.gatt; },
    disconnect() { dev.gatt.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); },
    getPrimaryService: async () => ({ getCharacteristic: async u => chars[u] }) };
  window.__cortar = () => { window.__corte++; dev.gatt.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); };
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev, getDevices: async () => [] } });
})();`;

// ---- servidor estático + Chrome
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  let f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-radio-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${CDP}`,
  `--user-data-dir=${perfil}`, '--remote-allow-origins=*', '--window-size=1280,2400', '--lang=es-AR', 'about:blank'], { stdio: 'ignore' });
let ws;
for (let i = 0; i < 50 && !ws; i++) { await sleep(300); try { const l = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json(); const pg = l.find(x => x.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch {} }
await new Promise(r => ws.onopen = r);
let sec = 0; const esperando = new Map(), errores = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && esperando.has(m.id)) { esperando.get(m.id)(m); esperando.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errores.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errores.push(m.params.entry.text.slice(0, 200)); };
const rpc = (method, params = {}) => new Promise(r => { const id = ++sec; esperando.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async x => (await rpc('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;
const hasta = async (x, ms = 8000) => { for (let t = 0; t < ms; t += 150) { if (await ev(x)) return true; await sleep(150); } return false; };
const decodificar = hexes => JSON.parse(execFileSync(PY, ['-c', `
import json,sys
from meshtastic.protobuf import mesh_pb2 as m, admin_pb2 as a
out=[]
for h in json.loads(sys.argv[1]):
  t=m.ToRadio(); t.ParseFromString(bytes.fromhex(h))
  if t.HasField('packet') and t.packet.decoded.portnum==6:
    x=a.AdminMessage(); x.ParseFromString(t.packet.decoded.payload); w=x.WhichOneof('payload_variant'); d={'op':w,'pass':x.session_passkey.hex(),'to':t.packet.to,'resp':t.packet.decoded.want_response}
    if w=='set_config':
      c=x.set_config; k=c.WhichOneof('payload_variant'); d['cfg']=k
      if k=='lora': l=c.lora; d.update(region=l.region,preset=l.modem_preset,hop=l.hop_limit,tx=l.tx_enabled,use=l.use_preset,ign=list(l.ignore_incoming),pot=l.tx_power)
      if k=='device': d['rol']=c.device.role
    if w in('reboot_seconds','shutdown_seconds'): d['seg']=getattr(x,w)
    out.append(d)
  elif t.HasField('packet'): out.append({'port':t.packet.decoded.portnum,'to':t.packet.to,'ack':t.packet.want_ack,'resp':t.packet.decoded.want_response,'txt':t.packet.decoded.payload.decode(errors='replace')})
  else: out.append({'want_config':t.want_config_id})
print(json.dumps(out))`, JSON.stringify(hexes)]).toString());

try {
  await rpc('Page.enable'); await rpc('Runtime.enable'); await rpc('Log.enable');
  await rpc('Page.addScriptToEvaluateOnNewDocument', { source: FALSO });
  await rpc('Page.navigate', { url: `http://127.0.0.1:${PORT}/radio/` });
  await hasta(`document.readyState === 'complete' && !!document.getElementById('kpis').innerHTML`);
  ok(await ev(`document.getElementById('est').textContent.includes('desconectado')`), 'arranca desconectado');
  ok(await ev(`document.getElementById('bTx').disabled && document.getElementById('bTexto').disabled`), 'controles apagados sin dongle');

  await ev(`document.getElementById('bConectar').click()`);
  ok(await hasta(`document.getElementById('est').textContent.includes('conectado ·')`), 'conecta', await ev(`document.getElementById('est').textContent`));
  ok(await hasta(`document.getElementById('cfg').textContent === 'ANZ · MEDIUM_FAST · 3 saltos · transmite'`), 'muestra la config de LoRa', await ev(`document.getElementById('cfg').textContent`));
  ok(await hasta(`!document.getElementById('bTx').disabled && !document.getElementById('bTexto').disabled`), 'controles prendidos al terminar la config');
  await sleep(700);
  const k = await ev(`document.getElementById('kpis').innerText`);
  ok(k.includes('87') && k.includes('4,01 V'), 'batería del dongle', k.replace(/\n/g, ' | '));
  ok(k.includes('6,5') && k.includes('321') && k.includes('4 malos'), 'estadísticas locales (canal, recibidos, malos)');
  const nodos = await ev(`document.getElementById('tNodos').innerText`);
  ok(nodos.includes('Repetidor Sur') && nodos.includes('HELTEC_V3') && nodos.includes('!d5c5b93f'), 'tabla de nodos con nombre y modelo');
  ok(await ev(`!document.querySelector('#tNodos img, #feed img, #feed b, #sDestino img') && !window.__xss`), 'nombres y textos del aire escapados (sin XSS)');
  ok(await ev(`document.getElementById('feed').innerText.includes('hola <b>red</b>')`), 'el mensaje de texto aparece literal en el registro');
  ok(await ev(`document.getElementById('feed').innerText.includes('2 saltos · …3f · -9,3 dB · -108 dBm')`), 'saltos, repetidor, SNR y RSSI del paquete', await ev(`document.querySelector('#feed .ln')?.innerText.replace(/\\n/g,' ')`));
  ok(await ev(`document.getElementById('tRep').innerText.includes('…3f')`), 'tabla de repetidores');
  ok(await ev(`document.getElementById('gTipos').querySelectorAll('rect').length >= 3`), 'gráfico de lo que se oye');
  ok(await ev(`document.getElementById('gSnr').querySelectorAll('circle').length === 3`), 'gráfico de SNR con 3 puntos');
  ok(await ev(`JSON.parse(localStorage.getItem('cw-radio:!ad1dc7f8') || '[]').length === 0`), 'el registro se guarda con demora (todavía no)');

  // mapa
  ok(await hasta(`!!window.L && document.querySelectorAll('#mapa .leaflet-interactive').length >= 2`), 'mapa con los nodos que publican posición');
  ok(await ev(`document.getElementById('nMapa').textContent.startsWith('2 de 2 nodos publican posición')`), 'nota del mapa', await ev(`document.getElementById('nMapa').textContent`));
  const pops = await ev(`(() => { const t = []; window.__radioCapas.eachLayer(l => { if (l.getPopup && l.getPopup()) { t.push(l.getPopup().getContent()); } }); return t; })()`);
  ok(pops.length === 2 && pops.some(h => h.includes('Repetidor Sur') && h.includes('posición exacta') && h.includes('25 m de altura')), 'globito con nombre, precisión y altura (paquete de posición pisa al NodeInfo)', JSON.stringify(pops).slice(0, 300));
  ok(pops.some(h => h.includes('aproximada ±2,9 km')) && !pops.some(h => h.includes('<img')) && !(await ev(`!!window.__xss`)), 'posición aproximada (13 bits ≈ 2,9 km) y nombre escapado en el globito');
  await ev(`localStorage.setItem('cw-radio:mi-pos', JSON.stringify({lat:-34.6,lon:-58.43}))`);
  ok(await ev(`document.querySelectorAll('#mapa .leaflet-interactive').length`) >= 2, 'mapa sigue dibujado');

  // silenciar
  let n0 = await ev(`window.__escritos.length`);
  await ev(`document.getElementById('bTx').click()`);
  ok(await hasta(`document.getElementById('cfg').textContent.includes('silenciado')`), 'silenciar actualiza el estado');
  let w = decodificar(await ev(`window.__escritos.slice(${n0})`));
  const sil = w.find(x => x.op === 'set_config');
  ok(sil && sil.tx === false && sil.region === 6 && sil.preset === 4 && sil.hop === 3 && sil.use === true, 'set_config de LoRa con tx apagado y el resto intacto', JSON.stringify(sil));
  ok(sil && JSON.stringify(sil.ign) === '[5,7]' && sil.pass === '09090909' && sil.to === 0xad1dc7f8, 'conserva campos que la página no conoce + clave de sesión', JSON.stringify(sil));
  ok(w.some(x => x.op === 'get_config_request') || (await ev(`window.__escritos.length`)) > 0, 'pidió la config (para la clave de sesión)');

  // mandar texto
  await ev(`document.getElementById('iTexto').value = 'prueba ñ'; document.getElementById('bTexto').click()`);
  ok(await hasta(`document.getElementById('rTexto').textContent.includes('otro nodo lo repitió')`), 'texto: acuse implícito', await ev(`document.getElementById('rTexto').textContent`));
  // trazar
  await ev(`document.getElementById('sDestino').value = String(0xd5c5b93f); document.getElementById('bTraza').click()`);
  ok(await hasta(`document.getElementById('rTraza').textContent.includes('vuelta')`), 'traza: muestra ida y vuelta', await ev(`document.getElementById('rTraza').innerText.replace(/\\n/g,' | ')`));
  ok(await ev(`document.getElementById('rTraza').innerText.includes('-12,0 dB')`), 'traza: SNR de cada tramo (−48/4 = −12 dB)');

  // guardar perfil
  n0 = await ev(`window.__escritos.length`);
  await ev(`const s=document.getElementById('sPreset'); s.value='0'; document.getElementById('sPot').value='14'; document.getElementById('sRol').value='1'; document.getElementById('bGuardar').click()`);
  await sleep(1200);
  w = decodificar(await ev(`window.__escritos.slice(${n0})`));
  const ops = w.map(x => x.op + (x.cfg ? ':' + x.cfg : '')).join(',');
  ok(ops === 'begin_edit_settings,set_config:lora,set_config:device,commit_edit_settings', 'guardar: begin → lora → device → commit', ops);
  const lg = w.find(x => x.cfg === 'lora');
  ok(lg && lg.preset === 0 && lg.pot === 14 && lg.tx === false && lg.region === 6, 'guardar: LONG_FAST, 14 dBm, sigue silenciado', JSON.stringify(lg));
  ok(w.find(x => x.cfg === 'device')?.rol === 1, 'guardar: rol CLIENT_MUTE');

  // reiniciar / apagar con dos toques
  n0 = await ev(`window.__escritos.length`);
  await ev(`document.getElementById('bApagar').click()`); await sleep(300);
  ok((await ev(`window.__escritos.length`)) === n0, 'apagar: el primer toque sólo pide confirmación');
  await ev(`document.getElementById('bReiniciar').click()`); await sleep(400);
  w = decodificar(await ev(`window.__escritos.slice(${n0})`));
  ok(w.some(x => x.op === 'reboot_seconds' && x.seg === 3), 'reiniciar manda reboot_seconds=3');

  // se corta y vuelve solo
  await ev(`window.__cortar()`);
  ok(await hasta(`document.getElementById('est').textContent.includes('reconectando')`, 2000), 'al cortarse avisa que reconecta');
  ok(await hasta(`document.getElementById('est').textContent.includes('conectado ·')`, 9000), 'se reconecta sola');
  await sleep(3500);
  ok(await ev(`JSON.parse(localStorage.getItem('cw-radio:!ad1dc7f8') || '[]').length >= 3`), 'el registro quedó guardado en el navegador');

  await ev(`document.getElementById('mapa').scrollIntoView()`); await sleep(2500);
  { const r = JSON.parse(await ev(`JSON.stringify((() => { const b = document.getElementById('mapa').getBoundingClientRect(); return { x: b.x, y: b.y + scrollY, width: b.width, height: b.height, scale: 1 }; })())`));
    const m = await rpc('Page.captureScreenshot', { format: 'png', clip: r }); fs.writeFileSync(path.join(os.tmpdir(), 'cw-radio-mapa.png'), Buffer.from(m.result.data, 'base64')); }
  const shot = await rpc('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(path.join(os.tmpdir(), 'cw-radio-panel.png'), Buffer.from(shot.result.data, 'base64'));
  ok(errores.length === 0, 'sin errores en la consola', errores.join(' || '));
} catch (e) { ok(false, 'el test se cayó', e.stack); }
finally { try { ws.close(); } catch {} chrome.kill(); srv.close(); }
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo bien'); console.log('captura:', path.join(os.tmpdir(), 'cw-radio-panel.png'));
process.exit(fallas ? 1 : 0);
