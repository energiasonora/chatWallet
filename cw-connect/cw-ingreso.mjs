// CW Ingreso v1 — entrar a una app con un código, desde ChatWallet en Modo frío.
// Especificación: INGRESO.md (al lado). Sin dependencias: sólo WebCrypto (navegador, Worker, Node ≥ 20).
//
//   1. Vínculo (una vez, con red): la app pide firmar textoVinculo({sitio, cuenta, sal}) con su
//      flujo de siempre (CW Connect `login`). llave = SHA-256(bytes de la firma). La app guarda
//      la llave; la billetera guarda {sitio, sal, cuenta} y la vuelve a calcular cuando la usa.
//   2. Ingreso (sin red en el teléfono): la app muestra el QR `CWI1|sitio|desafío`; la billetera
//      lo escanea y muestra codigo({llave, sitio, desafio}): 8 caracteres que se tipean en la app.
//   3. Firma directa (§11, sin vínculo): con el mismo QR, la billetera firma textoEntrada() y muestra
//      `CWI1F|cuenta|firma`; la cámara de la compu lo lee y el servidor verifica la firma.

export const VERSION = 1;
export const PREFIJO_QR = 'CWI1';
export const ENCABEZADO = 'ChatWallet · ingreso sin red (CWI1)';

const RE_HOST = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const RE_CUENTA = /^0x[0-9a-fA-F]{40}$/;
// Crockford base32: sin I, L, O, U — se lee y se tipea sin confundir.
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RE_B32 = /^[0-9A-HJKMNP-TV-Z]{16,64}$/;

const enc = new TextEncoder();
const sutil = () => globalThis.crypto.subtle;

export function sitioValido(s) { return typeof s === 'string' && RE_HOST.test(s); }
export function valorValido(s) { return typeof s === 'string' && RE_B32.test(s); }   // sal y desafío

/** Bytes al azar en Crockford base32 (5 bits por carácter). 16 caracteres = 80 bits. */
export function aleatorio(caracteres = 16) {
    const b = globalThis.crypto.getRandomValues(new Uint8Array(caracteres));
    let s = '';
    for (const x of b) s += ALFABETO[x & 31];
    return s;
}

// §3 — El texto del vínculo. Las líneas y su orden son fijos: la billetera lo reconoce por su forma
// exacta, y una sola diferencia cambia la firma y por lo tanto la llave.
export function textoVinculo({ sitio, cuenta, sal }) {
    if (!sitioValido(sitio)) throw new Error('sitio inválido');
    if (!RE_CUENTA.test(cuenta || '')) throw new Error('cuenta inválida');
    if (!valorValido(sal)) throw new Error('sal inválida');
    return [
        ENCABEZADO,
        `Sitio: ${sitio}`,
        `Cuenta: ${cuenta.toLowerCase()}`,
        `Sal: ${sal}`,
        `Firmá esto sólo en ${sitio}: le da a ese sitio la llave de tus códigos de ingreso.`,
    ].join('\n');
}

/** → {sitio, cuenta, sal} si el texto es EXACTAMENTE un vínculo bien formado; si no, null. */
export function leerTextoVinculo(texto) {
    if (typeof texto !== 'string' || !texto.startsWith(ENCABEZADO + '\n')) return null;
    const m = texto.match(/^Sitio: (.+)\nCuenta: (0x[0-9a-f]{40})\nSal: ([0-9A-Z]+)\n/m);
    if (!m) return null;
    const [, sitio, cuenta, sal] = m;
    try { return textoVinculo({ sitio, cuenta, sal }) === texto ? { sitio, cuenta, sal } : null; }
    catch (e) { return null; }
}

/** ¿El texto pretende ser un vínculo (bien formado o no)? Para que la billetera no lo firme por la vía común. */
export function pareceVinculo(texto) {
    return typeof texto === 'string' && texto.includes('ingreso sin red (CWI');
}

function hexABytes(hex) {
    const h = String(hex).replace(/^0x/, '');
    if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2) throw new Error('hex inválido');
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
}
const bytesAHex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');

/** §4 — llave = SHA-256(firma EIP-191 de 65 bytes). Devuelve hex sin 0x (64 caracteres). */
export async function llaveDesdeFirma(firma) {
    const b = hexABytes(firma);
    if (b.length !== 65) throw new Error('la firma tiene que ser de 65 bytes');
    return bytesAHex(new Uint8Array(await sutil().digest('SHA-256', b)));
}

// §5 — El QR del ingreso.
export function armarQrIngreso({ sitio, desafio }) {
    if (!sitioValido(sitio) || !valorValido(desafio)) throw new Error('QR de ingreso inválido');
    return `${PREFIJO_QR}|${sitio}|${desafio}`;
}
export function leerQrIngreso(texto) {
    if (typeof texto !== 'string') return null;
    const p = texto.trim().split('|');
    if (p.length !== 3 || p[0] !== PREFIJO_QR) return null;
    const sitio = p[1].toLowerCase();
    return sitioValido(sitio) && valorValido(p[2]) ? { sitio, desafio: p[2] } : null;
}

/** §6 — código = primeros 40 bits de HMAC-SHA256(llave, "CWI1|sitio|desafío"), en 8 caracteres Crockford. */
export async function codigo({ llave, sitio, desafio }) {
    const k = await sutil().importKey('raw', hexABytes(llave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = new Uint8Array(await sutil().sign('HMAC', k, enc.encode(`${PREFIJO_QR}|${sitio}|${desafio}`)));
    let n = 0n;
    for (let i = 0; i < 5; i++) n = (n << 8n) | BigInt(mac[i]);
    let s = '';
    for (let i = 7; i >= 0; i--) s += ALFABETO[Number((n >> BigInt(i * 5)) & 31n)];
    return s;
}

/** Lo que tipeó la persona → 8 caracteres canónicos, o '' si no puede ser un código. */
export function normalizarCodigo(entrada) {
    const s = String(entrada || '').toUpperCase().replace(/[\s\-_.·]/g, '')
        .replace(/O/g, '0').replace(/[IL]/g, '1');
    return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(s) ? s : '';
}

/** Para mostrar: "K7M2 9QXA". */
export const mostrarCodigo = c => c.slice(0, 4) + ' ' + c.slice(4);

/** Comparación en tiempo constante (lado servidor). */
export function codigosIguales(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}

// §11 — Firma directa: entrar sin vínculo previo, devolviendo la firma por un QR que lee la cámara.
export const ENCABEZADO_ENTRADA = 'ChatWallet · entrar sin red (CWI1)';
export const PREFIJO_QR_FIRMA = 'CWI1F';

export function textoEntrada({ sitio, desafio }) {
    if (!sitioValido(sitio) || !valorValido(desafio)) throw new Error('entrada inválida');
    return [
        ENCABEZADO_ENTRADA,
        `Sitio: ${sitio}`,
        `Desafío: ${desafio}`,
        `Firmá esto sólo para entrar a ${sitio}.`,
    ].join('\n');
}

export function armarQrFirma({ cuenta, firma }) {
    if (!RE_CUENTA.test(cuenta || '') || !/^0x[0-9a-fA-F]{130}$/.test(firma || '')) throw new Error('QR de firma inválido');
    return `${PREFIJO_QR_FIRMA}|${cuenta.toLowerCase()}|${firma.slice(2).toLowerCase()}`;
}
export function leerQrFirma(texto) {
    if (typeof texto !== 'string') return null;
    const p = texto.trim().split('|');
    if (p.length !== 3 || p[0] !== PREFIJO_QR_FIRMA) return null;
    if (!/^0x[0-9a-f]{40}$/.test(p[1]) || !/^[0-9a-f]{130}$/.test(p[2])) return null;
    return { cuenta: p[1], firma: '0x' + p[2] };
}
