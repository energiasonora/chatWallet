// Regenera vectores-ingreso.json (usa ethers sólo acá, para firmar).   node cw-connect/test/regenerar-vectores-ingreso.mjs
import fs from 'node:fs';
import { Wallet } from 'ethers';
import { textoVinculo, llaveDesdeFirma, armarQrIngreso, codigo, textoEntrada, armarQrFirma } from '../cw-ingreso.mjs';

// Claves públicas de prueba de hardhat: NO usar con fondos.
const CLAVES = [
    '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
    '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a',
];
const casos = [];
for (const [i, pk] of CLAVES.entries()) {
    const w = new Wallet(pk);
    const vinculo = { sitio: i ? 'panel.chatwallet.org' : 'mail.energiasonora.org', cuenta: w.address.toLowerCase(), sal: i ? '0000000000000000ZZZZ' : '7QK3M9XA2BZD0F4H' };
    const texto = textoVinculo(vinculo);
    const firma = await w.signMessage(texto);
    if (firma !== await w.signMessage(texto)) throw new Error('la firma no es determinista');
    const llave = await llaveDesdeFirma(firma);
    const ingresos = [];
    for (const desafio of ['4Y8N2KQZ7MBT1XWC', 'AAAAAAAAAAAAAAAA']) {
        const entrada = textoEntrada({ sitio: vinculo.sitio, desafio });
        const firmaEntrada = await w.signMessage(entrada);
        ingresos.push({ desafio, qr: armarQrIngreso({ sitio: vinculo.sitio, desafio }), codigo: await codigo({ llave, sitio: vinculo.sitio, desafio }),
            entrada, qrFirma: armarQrFirma({ cuenta: w.address, firma: firmaEntrada }) });
    }
    casos.push({ clave: pk, vinculo, texto, firma, llave, ingresos });
}
fs.writeFileSync(new URL('../vectores-ingreso.json', import.meta.url), JSON.stringify({ spec: 'CW Ingreso v1', casos }, null, 2) + '\n');
console.log('ok', casos.map(c => c.ingresos.map(x => x.codigo).join(',')).join(' · '));
