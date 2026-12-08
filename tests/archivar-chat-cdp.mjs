// Verifica en el build real, por CDP:
//  1. «Archivar chat» (menú + del chat): saca el chat de la lista sin borrar nada, la fila
//     «Archivados (n)» al pie lo muestra, «Desarchivar» lo devuelve.
//  2. Vuelve solo si te escriben (no leídos + mensaje posterior); lo que escribís vos desde
//     otro dispositivo no lo desarchiva.
//  3. Sobrevive a recargar y viaja en el respaldo soberano.
//  4. Salir de un grupo: si removeMembers([yo]) no te sacó (no-admin en el SDK 6: no tira
//     error y no hace nada), se pide la baja con requestRemoval().
//
// Uso:  tests/run-archivar.sh
const CDP = process.env.CDP || 'http://127.0.0.1:9357';
const BASE = process.env.BASE_URL || 'http://localhost:8841';
const PK = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const targets = await (await fetch(CDP + '/json/list')).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
let id = 0; const waiters = new Map();
const rpc = (method, params = {}) => new Promise(r => { const i = ++id; waiters.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await new Promise(r => ws.onopen = r);
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m.result); waiters.delete(m.id); } };
await rpc('Page.enable'); await rpc('Runtime.enable');
const ev = async expr =>
    (await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
const esperar = async (expr, segundos = 30) => {
    for (let i = 0; i < segundos * 2; i++) { if (await ev(expr)) return true; await sleep(500); }
    return false;
};

const cargar = async () => {
    await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(2500);
    await ev(`localStorage.setItem('xmtp-chat-wallet', ${JSON.stringify(PK)})`);
    await rpc('Page.navigate', { url: BASE + '/dapp.html' }); await sleep(1000);
    return esperar(`typeof renderContacts === 'function' && !!currentWallet`);
};
ok(await cargar(), 'la app cargó');

const ANA = '0x2233445566778899aabbccddeeff001122334455';
const BETO = '0x77aa0011223344556677889900aabbccddee91cd';
const GRUPO = 'group:conv-pi-sesion';
const t0 = Date.now() - 60_000;

const filas = () => ev(`JSON.stringify([...document.querySelectorAll('#contactsListSidebar .contact-item')].map(e => e.dataset.address))`).then(JSON.parse);
const texto = sel => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent?.trim() ?? null`);
const abrirMenuEn = async address => {
    await ev(`(() => { currentChatContact = contacts.find(c => c.address === ${JSON.stringify(address)}); document.getElementById('chatActionsToggle').click(); })()`);
    await sleep(100);
};
const tocarArchivar = async () => { await ev(`document.getElementById('archiveChatMenuBtn').click()`); await sleep(400); };

await ev(`(() => {
    contacts = [
      { name: 'Ana', address: '${ANA}', lastMessage: 'hola', lastMessageTimestamp: ${t0}, unreadCount: 0 },
      { name: 'Beto', address: '${BETO}', lastMessage: 'chau', lastMessageTimestamp: ${t0 - 1000}, unreadCount: 0 },
      { name: 'pi · login uso', address: '${GRUPO}', isGroup: true, groupId: 'conv-pi-sesion',
        lastMessage: 'listo', lastMessageTimestamp: ${t0 - 2000}, unreadCount: 0 },
    ];
    renderContacts();
})()`);

// ────────────── 1. archivar y desarchivar ──────────────
console.log('\n── archivar ──');
ok((await filas()).length === 3, 'arranca con los tres chats en la lista');
ok(await ev(`!document.getElementById('archivadosRow')`), 'sin archivados no aparece la fila «Archivados»');

await abrirMenuEn(GRUPO);
ok(await ev(`!document.getElementById('archiveChatMenuBtn').classList.contains('hidden')`), 'el menú + del chat ofrece archivar');
ok(await texto('#archiveChatMenuLabel') === 'Archivar chat', 'dice «Archivar chat»');
await tocarArchivar();
ok(await ev(`!!contacts.find(c => c.address === '${GRUPO}').archivedAt`), 'el grupo queda archivado');
ok(!(await filas()).includes(GRUPO) && (await filas()).length === 2, 'y sale de la lista');
ok(await ev(`!!contacts.find(c => c.address === '${GRUPO}')`), 'sin borrarse de la agenda');
ok(await texto('#archivadosRow') === '📦Archivados (1)›', `aparece la fila al pie (${await texto('#archivadosRow')})`);
ok(await ev(`document.getElementById('chatActionsContainer').classList.contains('hidden')`), 'el menú se cierra');

await ev(`document.getElementById('archivadosRow').click()`); await sleep(200);
ok(JSON.stringify(await filas()) === JSON.stringify([GRUPO]), 'tocar «Archivados» muestra sólo los archivados');
ok(await ev(`!!document.getElementById('archivadosVolver')`), 'con un «← Archivados» para volver');

await abrirMenuEn(GRUPO);
ok(await texto('#archiveChatMenuLabel') === 'Desarchivar', 'dentro de un archivado el menú dice «Desarchivar»');
await tocarArchivar();
ok(await ev(`!contacts.find(c => c.address === '${GRUPO}').archivedAt`), '«Desarchivar» lo devuelve');
ok((await filas()).length === 3 && await ev(`!document.getElementById('archivadosVolver')`), 'y la lista vuelve a la normal, con los tres');

await ev(`document.getElementById('archivadosVolver')?.click()`);
await abrirMenuEn(BETO); await tocarArchivar();
await ev(`document.getElementById('archivadosRow').click()`); await sleep(200);
await ev(`document.getElementById('archivadosVolver').click()`); await sleep(200);
ok((await filas()).length === 2 && !(await filas()).includes(BETO), '«←» vuelve de Archivados a la lista');

// ────────────── 2. vuelve solo si te escriben ──────────────
console.log('\n── vuelve solo ──');
await ev(`(() => { const c = contacts.find(c => c.address === '${BETO}'); c.lastMessage = 'yo, desde la compu'; c.lastMessageTimestamp = Date.now() + 1000; renderContacts(); })()`);
ok(await ev(`!!contacts.find(c => c.address === '${BETO}').archivedAt`), 'un mensaje TUYO (otro dispositivo, sin no leídos) no lo desarchiva');
await ev(`(() => { const c = contacts.find(c => c.address === '${BETO}'); c.lastMessage = '¿estás?'; c.lastMessageTimestamp = Date.now() + 2000; c.unreadCount = 1; renderContacts(); })()`);
ok(await ev(`!contacts.find(c => c.address === '${BETO}').archivedAt`), 'un mensaje nuevo de Beto lo desarchiva');
ok((await filas())[0] === BETO, 'y vuelve arriba de la lista, con su no leído');
ok(await ev(`!document.getElementById('archivadosRow')`), 'sin archivados, la fila «Archivados» se va');

// Todos archivados: aviso en vez de «No tienes contactos».
await ev(`(() => { contacts.forEach(c => { c.archivedAt = Date.now() + 5000; c.unreadCount = 0; }); renderContacts(); })()`);
ok((await ev(`document.getElementById('contactsListSidebar').textContent`)).includes('Todos tus chats están archivados.'), 'con todo archivado la lista lo dice');
ok(await texto('#archivadosRow') === '📦Archivados (3)›', 'y la fila cuenta los tres');

// ────────────── 3. recargar y respaldo ──────────────
console.log('\n── persistencia ──');
await ev(`(() => { contacts.forEach(c => { delete c.archivedAt; }); contacts.find(c => c.address === '${ANA}').archivedAt = Date.now() + 5000; return saveContacts(); })()`);
await sleep(500);
const slim = JSON.parse(await ev(`JSON.stringify(slimContactsForBackup(contacts))`));
ok(slim.find(c => c.address === ANA)?.archivedAt > 0 && !slim.find(c => c.address === BETO)?.archivedAt, 'el respaldo soberano lleva quién está archivado');
ok(await cargar(), 'recarga');
ok(await esperar(`contacts.some(c => c.address === '${ANA}')`, 20), 'la agenda vuelve a cargar');
ok(await ev(`!!contacts.find(c => c.address === '${ANA}')?.archivedAt`), 'Ana sigue archivada después de recargar');
ok(!(await filas()).includes(ANA), 'y fuera de la lista');

// Restaurar en otro dispositivo: el archivado viene en el respaldo.
await ev(`(async () => {
    contacts = contacts.filter(c => c.address !== '${ANA}');
    await chatBackupMerge({ messages: [], contacts: [{ name: 'Ana', address: '${ANA}', lastMessage: 'hola',
        lastMessageTimestamp: ${t0}, archivedAt: ${t0 + 10} }] });
})()`);
ok(await ev(`!!contacts.find(c => c.address === '${ANA}')?.archivedAt`), 'restaurar desde el respaldo la deja archivada');

// ────────────── 4. salir de un grupo de verdad ──────────────
console.log('\n── salir de un grupo ──');
const salir = async ({ adminDeVerdad }) => JSON.parse(await ev(`(async () => {
    const yo = 'inbox-yo';
    const pasos = [];
    let miembros = [yo, 'inbox-pi'];
    const conv = {
        removeMembers: async ids => { pasos.push('removeMembers'); if (${adminDeVerdad}) miembros = miembros.filter(m => !ids.includes(m)); },
        sync: async () => {},
        members: async () => miembros.map(inboxId => ({ inboxId })),
        requestRemoval: async () => { pasos.push('requestRemoval'); },
    };
    const antes = chatwalletxmtp;
    chatwalletxmtp = { inboxId: yo, conversations: { getConversationById: async () => conv } };
    contacts.push({ name: 'pi · x', address: 'group:conv-x', isGroup: true, groupId: 'conv-x', lastMessageTimestamp: 1 });
    try { await leaveGroupChat(contacts.find(c => c.address === 'group:conv-x')); }
    finally { chatwalletxmtp = antes; }
    return JSON.stringify({ pasos, sigue: contacts.some(c => c.address === 'group:conv-x') });
})()`));
const noAdmin = await salir({ adminDeVerdad: false });
ok(noAdmin.pasos.join(',') === 'removeMembers,requestRemoval', `sin ser admin, pide la baja (${noAdmin.pasos.join(' → ')})`);
ok(!noAdmin.sigue, 'y el grupo sale de la agenda');
const admin = await salir({ adminDeVerdad: true });
ok(admin.pasos.join(',') === 'removeMembers', `siendo admin, sale directo y no pide nada más (${admin.pasos.join(' → ')})`);

console.log(`\n${fails === 0 ? '✅ todo en orden' : `❌ ${fails} fallo(s)`}`);
ws.close();
process.exit(fails === 0 ? 0 : 1);
