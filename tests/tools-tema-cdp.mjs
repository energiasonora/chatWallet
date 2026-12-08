// Tema claro/oscuro de /tools en Chrome real: sigue al sistema, el botón lo cambia y lo
// guarda para las cuatro páginas, y en los dos temas todo texto visible llega a 4,5:1.
//   node tests/tools-tema-cdp.mjs [carpeta de capturas]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WEB = 8833, CDP = 9463, OUT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0, ok = 0;
const check = (c, m) => { c ? ok++ : bad++; console.log((c ? '✔ ' : '✘ ') + m); };
const kids = [spawn('python3', ['-m', 'http.server', String(WEB)], { cwd: path.join(ROOT, 'src/static'), stdio: 'ignore' }),
  spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${CDP}`,
    `--user-data-dir=${path.join(os.tmpdir(), 'cw-tema-' + Date.now())}`, 'about:blank'], { stdio: 'ignore' })];
process.on('exit', () => kids.forEach(k => k.kill()));
let target;
for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(), errores = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const cdp = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async e => { const r = (await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result; return r.exceptionDetails ? 'ERR ' + r.exceptionDetails.exception?.description : r.result.value; };
const sistema = v => cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: v }] });
const ancho = w => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false });
const ir = async p => { await cdp('Page.navigate', { url: `http://127.0.0.1:${WEB}/tools/${p}.html` }); await sleep(1500); };
const foto = async n => { if (!OUT) return; const r = await cdp('Page.captureScreenshot', { captureBeyondViewport: true, format: 'png' }); fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(r.result.data, 'base64')); };
const tema = () => ev('document.documentElement.dataset.theme');
// Contraste de cada elemento con texto propio; se prenden los avisos escondidos para medirlos.
const CONTRASTE = `(() => {
  const ocultos = [...document.querySelectorAll('.box,.verdict')]; ocultos.forEach(e => e.classList.add('show'));
  document.querySelectorAll('details').forEach(d => d.open = true);
  const rgb = s => { const m = s.match(/[\\d.]+/g).map(Number); return m; };
  const lum = c => { const [r,g,b] = c.map(v => { v/=255; return v<=.03928? v/12.92 : ((v+.055)/1.055)**2.4; }); return .2126*r+.7152*g+.0722*b; };
  const fondo = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] === 1) return c.slice(0,3); } return [255,255,255]; };
  const mal = [];
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg,script,style') || !e.getClientRects().length || e.disabled) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !/INPUT|SELECT/.test(e.tagName)) continue;
    const a = lum(rgb(getComputedStyle(e).color).slice(0,3)), b = lum(fondo(e));
    const k = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    if (k < 4.5) mal.push(k.toFixed(2)+' '+e.tagName+'.'+e.className+' '+e.textContent.trim().slice(0,30));
  }
  return mal; })()`;
await cdp('Runtime.enable'); await cdp('Page.enable'); await ancho(900);
await sistema('dark'); await ir('index'); check(await tema() === 'dark', 'sin elección, sistema oscuro → oscuro');
await sistema('light'); await sleep(300); check(await tema() === 'light', 'el sistema pasa a claro → claro, sin recargar');
await ev(`document.querySelector('[data-lang=es]').click(); document.querySelector('button.tema').click()`);
check(await tema() === 'dark', 'el botón pasa a oscuro');
check(await ev(`document.querySelector('button.tema').title`) === 'Pasar a tema claro', 'rótulo en español');
check(await ev(`document.querySelector('[data-lang=fr]').click(); new Promise(r => setTimeout(() => r(document.querySelector('button.tema').title), 100))`) === 'Passer au thème clair', 'rótulo sigue al idioma');
check(await ev(`document.querySelector('[data-lang=fr].active') !== null && document.querySelector('h1').textContent`) === 'Outils', 'el botón no rompe el idioma');
for (const p of ['index', 'sign', 'bip39', 'token', 'ens']) for (const t of ['dark', 'light']) {
  await ev(`localStorage.setItem('cw-tools-tema', '${t}')`); await ancho(900); await ir(p);
  check(await tema() === t, `${p}: conserva ${t} con el sistema en claro`);
  await foto(`${p}-${t}`);
  const mal = await ev(CONTRASTE);
  check(Array.isArray(mal) && !mal.length, `${p} ${t}: contraste ≥ 4,5` + (mal.length ? '\n    ' + [].concat(mal).slice(0, 12).join('\n    ') : ''));
  if (p === 'token' && t === 'dark') {
    await ir(p); await ancho(1300); await sleep(300);
    if (OUT) { const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, 'token-guia-ancha.png'), Buffer.from(r.result.data, 'base64')); }
    const a = await ev(`(() => { scrollTo(0, 2500); const g = document.getElementById('guia').getBoundingClientRect(), w = document.querySelector('.wrap').getBoundingClientRect(); return g.top >= 0 && g.bottom <= innerHeight && g.left >= w.right && g.right <= innerWidth; })()`);
    check(a === true, 'guía ancha: queda a la vista al bajar y no pisa la página');
    await ancho(360); await sleep(200);
    const b = await ev(`(() => { const g = document.getElementById('guia'); scrollTo(0, 1e6); const f = document.querySelector('footer').getBoundingClientRect(); const c = g.getBoundingClientRect(); const tapa = f.bottom > c.top; document.getElementById('gTirador').click(); const d = g.getBoundingClientRect(); return JSON.stringify({ cerrada: Math.round(c.height), abierta: Math.round(d.height), tapa, sale: d.top < 0 }); })()`);
    check(/"tapa":false,"sale":false/.test(b), 'guía en 360px: barra abajo, no tapa el pie, se despliega ' + b);
    await (async () => { if (!OUT) return; const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, 'token-guia-360.png'), Buffer.from(r.result.data, 'base64')); })();
  }
  for (const w of [360, 900]) { await ancho(w); await ev(`document.querySelectorAll('.langs button').forEach(b => b)`);
    const pisa = await ev(`(() => { const l = document.querySelector('.langs').getBoundingClientRect();
      return [...document.querySelectorAll('header h1, header .back, header .marca')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].some(b => b.right > l.left && b.left < l.right && b.bottom > l.top && b.top < l.bottom); }).length + (document.documentElement.scrollWidth > innerWidth ? ' +desborde' : ''); })()`);
    if (t === 'dark') check(pisa === '0', `${p} a ${w}px: los botones no pisan el título` + (pisa === '0' ? '' : ' → ' + pisa)); }
}
for (const p of ['sign', 'bip39', 'token', 'ens']) {
  await ancho(900); await ir(p);
  const r = await ev(`(async () => { const b = document.querySelector('header .back'); if (!b) return 'falta';
    const out = [new URL(b.href).pathname];
    document.querySelector('[data-lang=es]').click(); await new Promise(r => setTimeout(r, 100)); out.push(b.textContent.trim());
    document.querySelector('[data-lang=en]').click(); await new Promise(r => setTimeout(r, 100));
    out.push(b.textContent.trim(), !!b.querySelector('img')); document.querySelector('[data-lang=es]').click();
    return JSON.stringify(out); })()`);
  check(r === '["/tools/","← Herramientas","← Tools",true]', `${p}: enlace para volver a /tools (con gato tras cambiar de idioma) ${r}`);
}
check(!errores.length, 'sin excepciones' + (errores.length ? ': ' + errores.join(' | ') : ''));
console.log(`${ok} ✔  ${bad} ✘`); process.exit(bad ? 1 : 0);
