// Sin red → la app OFRECE el modo frío (no lo prende sola).
// Corta la red con Network.emulateNetworkConditions (dispara 'offline' y navigator.onLine=false)
// y mira la franja #offlineColdBanner: espera, se va sola al volver la red, la ✕ la calla hasta
// el próximo corte, y «Activar» lleva al modal de confirmación. Además el consejo del modo avión:
// en el splash sólo si queda red, y en el toast de las veces siguientes.
const CDP = process.env.CDP || 'http://127.0.0.1:9347';
const BASE = process.env.BASE_URL || 'http://localhost:8835';
const PK = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const T0 = Date.now();
const ok = (c, m, extra = '') => { console.log(`[${((Date.now()-T0)/1000).toFixed(1)}s] ${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; return c; };

// Chrome headless se cae solo a los ~35 s en esta Mac (2/12/2026, también con about:blank),
// así que cada tramo levanta su propio Chrome y no dura más de ~25 s.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PUERTO = Number(new URL(CDP).port);
let ws, chrome, perfil, id = 0;
const pend = new Map();
async function levantar() {
    perfil = mkdtempSync(tmpdir() + '/oferta-frio-');
    chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${perfil}`,
        '--no-first-run', '--window-size=1360,900', 'about:blank'], { stdio: 'ignore' });
    let page;
    for (let i = 0; i < 40 && !page; i++) {
        await sleep(300);
        try { page = (await (await fetch(`${CDP}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) { }
    }
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
    ws.onclose = () => { if (!ws.cerrando) { console.log('✗ se cerró la sesión CDP (¿Chrome se cayó?)'); process.exit(2); } };
    await rpc('Page.enable'); await rpc('Runtime.enable');
}
async function bajar() {
    if (ws) { ws.cerrando = true; ws.close(); }
    chrome?.kill(); await sleep(500);
    try { rmSync(perfil, { recursive: true, force: true }); } catch (e) { }
}
const rpc = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => {
    const r = await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    const ex = r.result?.exceptionDetails;
    if (ex) throw new Error('EXCEPCIÓN: ' + (ex.exception?.description || ex.text).slice(0, 400));
    return r.result?.result?.value;
};
const red = on => ev(`(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => ${on} });
    window.dispatchEvent(new Event(${on} ? 'online' : 'offline')); return true; })()`);
const visible = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)});
    return !!e && !e.classList.contains('hidden') && e.getClientRects().length > 0; })()`);
const abrir = async (extra = '') => {
    await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(1200);
    await ev(`navigator.serviceWorker?.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
              localStorage.setItem('xmtp-chat-wallet', ${JSON.stringify(PK)});
              localStorage.setItem('chatwallet-lang', 'es'); ${extra} true`);
    await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(1500);
    for (let i = 0; i < 40 && !(await ev(`!!window.currentWallet && typeof window.cwActualizarOfertaFrio === 'function'`)); i++) await sleep(500);
};

console.log('── corte de red ──');
await levantar();
await abrir(`localStorage.removeItem('cw:frioVisto');`);
ok(!(await visible('#offlineColdBanner')), 'con red no hay franja');
await red(false);
await sleep(1500);
ok(await ev(`navigator.onLine === false`), 'el navegador se cree sin red');
ok(!(await visible('#offlineColdBanner')), 'un microcorte (1,5 s) no la muestra');
await sleep(5000);
ok(await visible('#offlineColdBanner'), 'pasados 5 s sin red, aparece la franja');
const texto = await ev(`document.getElementById('offlineColdBanner').innerText.replace(/\\s+/g,' ').trim()`);
ok(/modo frío/i.test(texto), 'ofrece el modo frío', texto);
ok(await ev(`!document.body.classList.contains('cold-mode')`), 'y NO lo prendió sola');

await red(true); await sleep(400);
ok(!(await visible('#offlineColdBanner')), 'vuelve la red: la franja se va sola');

await bajar();
console.log('── la ✕ ──');
await levantar();
await abrir();
await red(false); await sleep(6500);
ok(await visible('#offlineColdBanner'), 'otro corte: vuelve a ofrecer');
await ev(`document.getElementById('offlineColdDismiss').click(); true`);
await sleep(300);
ok(!(await visible('#offlineColdBanner')), 'la ✕ la cierra');
await sleep(6000);
ok(!(await visible('#offlineColdBanner')), 'y no reaparece durante el mismo corte');
await red(true); await sleep(300); await red(false); await sleep(6500);
ok(await visible('#offlineColdBanner'), 'en el corte siguiente vuelve a ofrecer');

await bajar();
console.log('── Activar ──');
await levantar();
await abrir(`localStorage.removeItem('cw:frioVisto');`);
await red(false); await sleep(6500);
await ev(`document.getElementById('offlineColdCta').click(); true`);
await sleep(500);
ok(await visible('#offlineModeModal'), 'la primera vez abre el modal de confirmación');
await ev(`document.getElementById('confirmOfflineModeBtn').click(); true`);
await sleep(1200);
ok(await ev(`document.body.classList.contains('cold-mode')`), 'confirmado: modo frío');
ok(await visible('#coldModeSplash'), 'sale el splash');
ok(!(await visible('#coldSplashAvion')), 'sin red, el splash no pide modo avión (ya no hay red)');
ok(!(await visible('#offlineColdBanner')), 'en frío no hay franja');
await sleep(6000);
ok(!(await visible('#offlineColdBanner')), 'ni aparece después');
await red(true);

await bajar();
console.log('── consejo del modo avión (con red) ──');
await levantar();
await abrir(`localStorage.removeItem('cw:frioVisto');`);
await ev(`document.getElementById('coldModeSwitch').click(); true`); await sleep(500);
await ev(`document.getElementById('confirmOfflineModeBtn').click(); true`); await sleep(1200);
ok(await visible('#coldSplashAvion'), 'con red, el splash aconseja el modo avión');
ok(/modo avión/i.test(await ev(`document.getElementById('coldSplashAvion').innerText`)), 'y lo dice');

await abrir(`localStorage.setItem('cw:frioVisto', '1');`);
await ev(`document.getElementById('coldModeSwitch').click(); true`); await sleep(800);
const cuerpo = await ev(`document.body.innerText`);
ok(/Poné el teléfono en modo avión/.test(cuerpo), 'las veces siguientes, el toast también lo aconseja');

console.log('── i18n ──');
for (const [lang, re] of [['en', /cold mode/i], ['fr', /hors ligne/i]]) {
    await ev(`setLanguage(${JSON.stringify(lang)}); true`); await sleep(200);
    const t = await ev(`document.getElementById('offlineColdBanner').innerText + ' | ' + document.getElementById('coldSplashAvion').innerText`);
    ok(re.test(t) && !/Sin conexión|Consejo/.test(t), `franja y consejo en ${lang}`, t.replace(/\s+/g, ' ').slice(0, 100));
}

await bajar();
console.log(`\n${fails === 0 ? '✅ todo en orden' : `❌ ${fails} fallo(s)`}`);
process.exit(fails === 0 ? 0 : 1);
