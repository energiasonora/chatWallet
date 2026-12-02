// Verifica cw-ingreso.mjs contra los vectores.   node cw-connect/test/verificar-ingreso.mjs
import fs from 'node:fs';
import * as I from '../cw-ingreso.mjs';

const V = JSON.parse(fs.readFileSync(new URL('../vectores-ingreso.json', import.meta.url), 'utf8'));
let fallas = 0;
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fallas++; };

for (const c of V.casos) {
    ok(I.textoVinculo(c.vinculo) === c.texto, `texto del vínculo (${c.vinculo.sitio})`);
    ok(JSON.stringify(I.leerTextoVinculo(c.texto)) === JSON.stringify(c.vinculo), 'leer el vínculo');
    ok(await I.llaveDesdeFirma(c.firma) === c.llave, 'llave = SHA-256(firma)');
    for (const x of c.ingresos) {
        ok(I.armarQrIngreso({ sitio: c.vinculo.sitio, desafio: x.desafio }) === x.qr, `armar ${x.qr}`);
        ok(JSON.stringify(I.leerQrIngreso(x.qr)) === JSON.stringify({ sitio: c.vinculo.sitio, desafio: x.desafio }), 'leer el QR');
        ok(await I.codigo({ llave: c.llave, sitio: c.vinculo.sitio, desafio: x.desafio }) === x.codigo, `código ${x.codigo}`);
        ok(I.textoEntrada({ sitio: c.vinculo.sitio, desafio: x.desafio }) === x.entrada, 'texto de la firma directa');
        const lf = I.leerQrFirma(x.qrFirma);
        ok(lf && lf.cuenta === c.vinculo.cuenta && I.armarQrFirma(lf) === x.qrFirma && x.qrFirma.length < 200, `QR de firma (${x.qrFirma.length} caracteres)`);
        ok(!I.pareceVinculo(x.entrada), 'la firma directa no se confunde con un vínculo');
        const tipeado = x.codigo.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l');
        ok(I.normalizarCodigo(tipeado.slice(0, 4) + ' - ' + tipeado.slice(4)) === x.codigo, `tipeado a mano «${tipeado}» se normaliza`);
    }
}
const t = V.casos[0].texto;
// Cualquier cambio deja de ser un vínculo: la forma es exacta.
for (const [m, x] of [['espacio final', t + ' '], ['\\n final', t + '\n'], ['sitio en mayúsculas', t.replace('Sitio: mail', 'Sitio: MAIL')],
    ['sal corta', t.replace(/Sal: \w+/, 'Sal: ABC')], ['línea de más', t.replace('\nFirmá', '\nOtra cosa\nFirmá')],
    ['sitio distinto en la última línea', t.replace(/sólo en [^:]+:/, 'sólo en otro.org:')]])
    ok(I.leerTextoVinculo(x) === null, `no es vínculo: ${m}`);
ok(I.pareceVinculo(t) && I.pareceVinculo(t + ' ') && !I.pareceVinculo('Soberano Mail Login\nNonce: x'), 'pareceVinculo atrapa variantes, no logins comunes');
for (const q of ['CWI1|mail.energiasonora.org', 'CWI2|mail.energiasonora.org|4Y8N2KQZ7MBT1XWC', 'CWI1|localhost:5511|4Y8N2KQZ7MBT1XWC', 'CWI1|mail.energiasonora.org|corto', 'CWI1|mail.energiasonora.org|4Y8N2KQZ7MBT1XWU'])
    ok(I.leerQrIngreso(q) === null, `QR inválido: ${q}`);
for (const q of ['CWI1F|0xabc|00', 'CWI1F|' + '0x' + 'a'.repeat(40) + '|' + 'b'.repeat(128), 'CWI1|' + '0x' + 'a'.repeat(40) + '|' + 'b'.repeat(130)])
    ok(I.leerQrFirma(q) === null, `QR de firma inválido: ${q.slice(0, 30)}…`);
for (const x of ['', '1234567', '123456789', 'K7M2 9QXU']) ok(I.normalizarCodigo(x) === '', `código inválido: «${x}»`);
ok(I.codigosIguales('K7M29QXA', 'K7M29QXA') && !I.codigosIguales('K7M29QXA', 'K7M29QXB'), 'comparación');
ok(/^[0-9A-HJKMNP-TV-Z]{16}$/.test(I.aleatorio()), 'aleatorio() da 16 Crockford');

console.log(fallas ? `\n${fallas} fallas` : '\nTodo verde');
process.exit(fallas ? 1 : 0);
