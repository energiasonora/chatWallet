// direccionLocal() (JS puro) contra wallet2 (monero-ts): claves al azar × varios índices.
// Una diferencia acá es plata perdida. Correr:  cd monero && node ../tests/monero-subdir.mjs
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const req = createRequire(process.cwd() + '/x.js');
const moneroTs = (await import(pathToFileURL(req.resolve('monero-ts')).href)).default;
const M = await import(pathToFileURL(process.cwd() + '/cw-monero.mjs').href);
let mal = 0, n = 0;
for (let k = 0; k < 12; k++) {
    const priv = '0x' + randomBytes(32).toString('hex');
    const w = await moneroTs.createWalletFull({ networkType: moneroTs.MoneroNetworkType.MAINNET, password: 'x', privateSpendKey: M.llaveDeGasto(priv), proxyToWorker: false });
    for (const i of [0, 1, 2, 3, 7, 50, 199, 200, 255, 256, 1000, 65536, 1 + Math.floor(Math.random() * 1e6)]) {
        n++; if (await w.getAddress(0, i) !== M.direccionLocal(priv, i)) { mal++; console.log('❌ distinta: índice', i); }
    }
    await w.close();
}
console.log(mal ? `❌ ${mal} de ${n} distintas` : `✅ ${n} direcciones iguales a las de wallet2`);
process.exit(mal ? 1 : 0);
