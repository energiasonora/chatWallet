// Chat con alguien que todavía no tiene cuenta de chat: aviso llano + se abre solo.
// Correr:  ./tests/run-peer-sin-chat.sh

import { spawn } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import { Wallet } from 'ethers';

const CHROME = process.env.CHROME || `${os.homedir()}/.cache/puppeteer/chrome-headless-shell/mac_arm-156.0.8078.47/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const BASE = process.env.BASE || 'http://127.0.0.1:8861/dapp.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fails++; return c; };

async function chrome(port) {
    const dir = fs.mkdtempSync(os.tmpdir() + '/cw-peer-');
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

// Arranca una identidad con su PK y espera a XMTP.
async function identidad(C, pk) {
    await C.rpc('Page.navigate', { url: BASE });
    await C.listo(`typeof renderContacts === 'function'`);
    await C.ev(`localStorage.setItem('xmtp-chat-wallet', '${pk}'); true`);
    await C.rpc('Page.navigate', { url: BASE });
    return C.listo(`!!(window.chatwalletxmtp && chatwalletxmtp.inboxId) && currentWallet.address`, 120);
}

// Abre (o crea) el chat con `addr` y espera el hilo cargado.
async function abrirChat(C, addr, conTexto = null) {
    await C.ev(`(async () => {
        let c = contacts.find(x => (x.address || '').toLowerCase() === '${addr.toLowerCase()}');
        if (!c) { c = { name: 'Otro', address: '${addr}', unreadCount: 0, status: 'offline' }; contacts.push(c); await saveContacts(); }
        showView && showView('chatView');
        await startChatWithContact(c);
        return true;
    })()`);
    await C.listo(`!!currentConversation && !/Sincronizando|Iniciando/.test(messagesContainer.innerText)`, 90);
    if (conTexto) {
        // Hasta que el mensaje del otro esté en el hilo (puede tardar un sync).
        for (let i = 0; i < 12; i++) {
            if (await C.ev(`messagesContainer.innerText.includes(${JSON.stringify(conTexto)})`)) return true;
            await C.ev(`reloadCurrentChat().then(() => true)`);
            await sleep(2500);
        }
        return false;
    }
    return true;
}


async function captura(C, nombre) {
    if (!process.env.SHOTS) return;
    const r = await C.rpc('Page.captureScreenshot');
    fs.writeFileSync(process.env.SHOTS + '/' + nombre + '.png', Buffer.from(r.result.data, 'base64'));
}

// B abre un chat con una dirección que todavía no tiene cuenta de chat (C, recién creada).
// Tiene que ver «Todavía no tiene chat» con la ruedita, sin hablar de mudanzas; y cuando C
// arranca su ChatWallet (se registra en XMTP), el chat de B se abre solo.
const wb = Wallet.createRandom(), wc = Wallet.createRandom();
const B = await chrome(9433);
let C = null;
try {
    console.log('\n── B arranca ──');
    const b = (await identidad(B, wb.privateKey)) || (await identidad(B, wb.privateKey));
    if (!b) throw new Error('XMTP no arrancó en B');
    ok(!!b, 'B conectada');
    await B.ev(`window.cwEsperaPeerMs = 3000; true`);
    await B.ev(`(async () => { contacts.push({ name: 'Viejo', address: '${Wallet.createRandom().address}', unreadCount: 0, status: 'offline', lastMessage: 'hola', lastMessageTimestamp: Date.now() - 86400000 }); await saveContacts(); return true; })()`);
    // Como en la vida real: escanea la 0x suelta y elige «Chatear».
    await B.ev(`void window.cwAlEscanear('${wc.address}'); true`);
    const modal = await B.listo(`(() => { const m = document.getElementById('scanAddrChoiceModal'); return m && !m.classList.contains('hidden'); })()`, 20);
    ok(!!modal, 'escanear la dirección pregunta Enviarle / Chatear');
    await B.ev(`document.getElementById('scanAddrChoiceChat').click(); true`);
    const pantalla = await B.listo(`(() => { const p = document.getElementById('peerSinChat'); return p ? p.innerText : null; })()`, 60);
    await captura(B, 'peer-1-esperando');
    ok(pantalla && /Todavía no tiene chat/.test(pantalla) && /Esperando/.test(pantalla), 'B ve «Todavía no tiene chat» y que espera', JSON.stringify(pantalla));
    ok(pantalla && !/mudó|cambió de red|actualizar/i.test(pantalla), 'ya no habla de mudanza ni de actualizar la app');

    console.log('\n── queda en la lista aunque no haya chat ──');
    const enLista = await B.ev(`!!contacts.find(c => c.address.toLowerCase() === '${wc.address.toLowerCase()}')`);
    ok(enLista, 'la dirección quedó en los contactos');
    await B.rpc('Page.reload');
    await B.listo(`!!(window.chatwalletxmtp && chatwalletxmtp.inboxId) && currentWallet.address`, 120);
    await sleep(4000);
    const trasRecargar = await B.ev(`({ mem: !!contacts.find(c => c.address.toLowerCase() === '${wc.address.toLowerCase()}'),
        barra: document.getElementById('contactsListSidebar')?.innerText.toLowerCase().includes('${wc.address.slice(0, 6).toLowerCase()}') })`);
    ok(trasRecargar.mem && trasRecargar.barra, 'después de recargar sigue en la barra lateral', JSON.stringify(trasRecargar));
    // Que no quede escondida al fondo: B ya tiene otros chats con mensajes viejos.
    const primero = await B.ev(`(document.querySelector('#contactsListSidebar [data-address]')?.dataset.address || contacts[0]?.address || '').toLowerCase()`);
    ok(primero === wc.address.toLowerCase(), 'y aparece arriba de todo, no al fondo de la lista', primero);
    await B.ev(`window.cwEsperaPeerMs = 3000; (async () => { const c = contacts.find(c => c.address.toLowerCase() === '${wc.address.toLowerCase()}'); if (c) { showView && showView('chatView'); startChatWithContact(c); } return !!c; })()`);
    await B.listo(`!!document.getElementById('peerSinChat')`, 60);

    console.log('\n── C instala y se conecta ──');
    C = await chrome(9434);
    const c = (await identidad(C, wc.privateKey)) || (await identidad(C, wc.privateKey));
    ok(!!c, 'C conectada (recién ahora existe en la red)');
    const abierto = await B.listo(`!document.getElementById('peerSinChat') && !!currentConversation`, 90);
    ok(!!abierto, 'el chat de B se abrió solo, sin tocar nada');
    await B.ev(`messageInput.value = 'hola nuevo'; sendMessageForm.requestSubmit(); true`);
    const llego = await B.listo(`messagesContainer.innerText.includes('hola nuevo')`, 30);
    ok(!!llego, 'B ya le puede escribir');
    await captura(B, 'peer-2-abierto');

    const errs = [...B.errores, ...(C ? C.errores : [])].filter(e => !/favicon|ERR_|Failed to fetch|NetworkError|elliptic|reading 'replace'/i.test(e));
    ok(!errs.length, 'ninguna excepción sin atrapar', errs.join(' | ').slice(0, 400));
} catch (e) {
    ok(false, 'la prueba se cortó', e.message);
} finally {
    B.close(); C && C.close();
}
console.log(fails ? `\n${fails} fallaron` : '\ntodo bien');
process.exit(fails ? 1 : 0);
