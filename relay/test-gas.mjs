// Venta de gas (costo + comisión chica) (POST /api/relay/gas) contra un fork de Base con USDC real.
// Quien tiene USDC y 0 ETH firma UNA autorización ERC-3009 (sin gas) y recibe ETH en la misma
// transacción. Se prueba que entrega, que cobra el precio del oráculo y que no se deja usar.
//
//   relay/run-test-gas.sh   (levanta anvil con el fork y corre esto)
import { ethers } from 'ethers';
import os from 'node:os';
import fs from 'node:fs';

const RPC = process.env.RPC_8453 || 'http://127.0.0.1:8549';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const CHAIN = 8453;
const llave = () => ethers.hexlify(ethers.randomBytes(32));   // frescas: las de anvil tienen código 7702 en Base
const PK_RELAY = llave();
const LIBRO = fs.mkdtempSync(os.tmpdir() + '/cw-gas-') + '/libro.jsonl';
process.env.RELAYER_PRIVATE_KEY = PK_RELAY;
process.env.RPC_8453 = RPC;
process.env.RELAY_LEDGER = LIBRO;
process.env.RELAY_CONFIG = LIBRO.replace('libro.jsonl', 'config.json');
process.env.RELAY_ADMIN_TOKEN = 'token-de-prueba';
process.env.NODE_ENV = 'test';
const { app, cotizarGas, validarPedidoGas } = await import('./relay-server.mjs');

let fails = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra !== '' ? ' — ' + extra : ''}`); if (!c) fails++; return c; };

const prov = new ethers.JsonRpcProvider(RPC);
const relayer = new ethers.Wallet(PK_RELAY, prov);
const compra = new ethers.Wallet(llave(), prov);
const pobre = new ethers.Wallet(llave(), prov);
const usdc = new ethers.Contract(USDC, ['function balanceOf(address) view returns (uint256)', 'function name() view returns (string)',
    'function version() view returns (string)', 'function approve(address,uint256) returns (bool)'], prov);

{   // Fork: ETH para el relayer, USDC (acuñado) para quien compra. Quien compra NO recibe ETH.
    const mm = await new ethers.Contract(USDC, ['function masterMinter() view returns (address)'], prov).masterMinter();
    await prov.send('anvil_setBalance', [relayer.address, '0xde0b6b3a7640000']);
    await prov.send('anvil_setBalance', [mm, '0xde0b6b3a7640000']);
    await prov.send('anvil_impersonateAccount', [mm]);
    const t = new ethers.Contract(USDC, ['function configureMinter(address,uint256) returns (bool)', 'function mint(address,uint256) returns (bool)'], await prov.getSigner(mm));
    await (await t.configureMinter(mm, 10n ** 12n)).wait();
    await (await t.mint(compra.address, 50_000000n)).wait();
    await (await t.mint(pobre.address, 10000n)).wait();   // 0,01 USDC: no le alcanza
    await prov.send('anvil_stopImpersonatingAccount', [mm]);
}

async function firmar(w, to, value) {
    const dominio = { name: await usdc.name(), version: await usdc.version(), chainId: CHAIN, verifyingContract: USDC };
    const tipos = { TransferWithAuthorization: [
        { name: 'from', type: 'address' }, { name: 'to', type: 'address' }, { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' }, { name: 'validBefore', type: 'uint256' }, { name: 'nonce', type: 'bytes32' }] };
    const msg = { from: w.address, to, value: value.toString(), validAfter: 0, validBefore: Math.floor(Date.now() / 1000) + 3600, nonce: llave() };
    const sig = ethers.Signature.from(await w.signTypedData(dominio, tipos, msg));
    return { ...msg, v: sig.v, r: sig.r, s: sig.s };
}

const srv = app.listen(0);
const URL_ = `http://127.0.0.1:${srv.address().port}/api/relay/gas`;
const post = async (pago) => { const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chainId: CHAIN, pago }) }); return { status: r.status, j: await r.json() }; };

try {
    console.log('── cotización ──');
    const cot = await (await fetch(`${URL_}?chainId=${CHAIN}&para=${compra.address}`)).json();
    console.log(`   0,0001 ETH cuesta ${cot.usdcLegible} USDC  (ETH US$ ${cot.precioEthUsd})`);
    ok(cot.precioEthUsd > 500 && cot.precioEthUsd < 50000, 'el precio del ETH sale del oráculo de Chainlink', cot.precioEthUsd);
    // Costo = (ETH vendido + gas de la transacción) × oráculo; encima, 10 % con mínimo 0,02 USDC.
    const p8 = BigInt(Math.round(cot.precioEthUsd * 1e8));
    const cuenta = ((BigInt(cot.eth) + BigInt(cot.gasRelayerWei)) * p8 + 10n ** 20n - 1n) / 10n ** 20n;
    const d = BigInt(cot.costo) - cuenta;
    ok(d >= -1n && d <= 1n, 'costo: (ETH + gas de la transacción) × precio del oráculo', `${cot.costo} vs ${cuenta}`);
    const com = BigInt(cot.comision), diez = (BigInt(cot.costo) * 1000n + 9999n) / 10000n;
    ok(com === (diez > 20000n ? diez : 20000n) && BigInt(cot.usdc) === BigInt(cot.costo) + com, 'comisión: 10 % del costo, mínimo 0,02 USDC, y el total es costo + comisión', `${cot.costoLegible} + ${cot.comisionLegible} = ${cot.usdcLegible}`);
    ok(cot.fondeado === true && cot.leCorresponde === true, 'relayer fondeado y al comprador (0 ETH) le corresponde');
    ok((await fetch(`${URL_}?chainId=1`)).status === 400, 'sólo en Base');

    console.log('── defensas sin tocar la cadena ──');
    const base = await firmar(compra, cot.relayer, cot.usdc);
    const rechaza = (cuerpo, c, txt, m) => { try { validarPedidoGas(cuerpo, c); ok(false, m, 'NO rechazó'); } catch (e) { ok(e.message.includes(txt), m, e.message); } };
    rechaza({ pago: { ...base, to: compra.address } }, cot, 'dirección del relayer', 'el USDC tiene que ir al relayer');
    rechaza({ pago: { ...base, value: String(BigInt(cot.usdc) - 1n) } }, cot, 'no alcanza', 'un micro-USDC de menos no alcanza');
    rechaza({ pago: { ...base, value: String(BigInt(cot.usdc) * 3n) } }, cot, 'mucho mayor', 'tampoco se acepta pagar de más');
    rechaza({ pago: base }, { ...cot, leCorresponde: false }, 'ya tenés ETH', 'a quien ya tiene ETH no se le vende');

    console.log('── compra ──');
    const [eth0, u0, ur0, er0] = await Promise.all([prov.getBalance(compra.address), usdc.balanceOf(compra.address), usdc.balanceOf(relayer.address), prov.getBalance(relayer.address)]);
    const r = await post(base);
    ok(r.status === 200 && r.j.ok, 'la compra sale', JSON.stringify(r.j).slice(0, 90));
    const [eth1, u1, ur1, er1] = await Promise.all([prov.getBalance(compra.address), usdc.balanceOf(compra.address), usdc.balanceOf(relayer.address), prov.getBalance(relayer.address)]);
    ok(eth1 - eth0 === 10n ** 14n, 'recibió exactamente 0,0001 ETH sin haber tenido ETH', ethers.formatEther(eth1));
    ok(u0 - u1 === BigInt(cot.usdc) && ur1 - ur0 === BigInt(cot.usdc), 'y pagó exactamente lo cotizado en USDC, que entró al relayer');
    const gasReal = er0 - er1 - 10n ** 14n;
    ok(gasReal > 0n && gasReal <= BigInt(cot.gasRelayerWei), 'el gas cobrado cubre el gas que de verdad gastó el relayer', `${ethers.formatEther(gasReal)} ≤ ${ethers.formatEther(cot.gasRelayerWei)}`);

    console.log('── abuso ──');
    const otra = await post(await firmar(compra, cot.relayer, cot.usdc));
    ok(otra.status === 400 && /ya tenés ETH/.test(otra.j.error), 'repetir la compra con ETH en la wallet: no', otra.j.error);

    const tx = await (await usdc.connect(compra).approve(relayer.address, 1n)).wait();
    ok(tx.status === 1, 'con ese ETH ya puede mandar sus propias transacciones (approve)');
    const er2 = await prov.getBalance(relayer.address);
    const cotP = await cotizarGas(CHAIN, pobre.address);
    const sinPlata = await post(await firmar(pobre, cotP.relayer, cotP.usdc));
    ok(sinPlata.status === 400 && /simulación/.test(sinPlata.j.error), 'sin USDC suficiente: falla en la simulación', sinPlata.j.error);
    ok(await prov.getBalance(relayer.address) === er2, '…y el relayer no gastó nada');
    await prov.send('anvil_setBalance', [relayer.address, '0x' + (10n ** 13n).toString(16)]);
    const seco = await post(await firmar(pobre, cotP.relayer, cotP.usdc));
    ok(seco.status === 503, 'relayer sin ETH para vender: lo dice antes de tocar nada', seco.j.error);

    console.log('── configuración desde el panel ──');
    const CFG = URL_.replace('/gas', '/config');
    const conf = (cuerpo, token = 'token-de-prueba') => fetch(CFG, { method: 'POST', headers: { 'content-type': 'application/json', 'x-relay-token': token }, body: JSON.stringify(cuerpo) });
    ok((await conf({ comisionBps: 0 }, 'otro')).status === 401 && (await fetch(CFG)).status === 401, 'sin el token de admin no se lee ni se cambia');
    for (const [c, m] of [[{ comisionBps: 9000 }, 'comisión de 90 %'], [{ gasVentaWei: '1' + '0'.repeat(18) }, 'vender 1 ETH'], [{ comisionMin: '5000000' }, 'mínimo de 5 USDC'], [{ ventaGas: 'no' }, 'ventaGas que no es sí/no']])
        ok((await conf(c)).status === 400, `rechaza un disparate: ${m}`);
    await prov.send('anvil_setBalance', [relayer.address, '0xde0b6b3a7640000']);
    let r2 = await conf({ comisionBps: 500, comisionMin: '0', gasVentaWei: '50000000000000' });
    const c2 = await cotizarGas(CHAIN, pobre.address);
    const diez2 = (BigInt(c2.costo) * 500n + 9999n) / 10000n;
    ok(r2.status === 200 && c2.eth === '50000000000000' && BigInt(c2.comision) === diez2, 'cambiar comisión y ETH por venta se aplica al instante, sin reiniciar', `${c2.ethLegible} ETH · ${c2.comisionLegible} de servicio`);
    await conf({ ventaGas: false });
    ok((await fetch(`${URL_}?chainId=${CHAIN}`)).status === 503, 'pausada: no cotiza ni vende');
    ok((await (await fetch(CFG, { headers: { 'x-relay-token': 'token-de-prueba' } })).json()).ventaGas === false, 'y el panel lo lee como pausada');
    await conf({ ventaGas: true, comisionBps: 1000, comisionMin: '20000', gasVentaWei: '100000000000000' });

    console.log('── libro ──');
    const libro = fs.readFileSync(LIBRO, 'utf8');
    ok(/"tipo":"gas"/.test(libro) && /"ethVendidoWei":"100000000000000"/.test(libro) && libro.includes(`"comision":"${cot.comision}"`), 'cada venta queda en el libro, con la comisión ganada');
    ok(!libro.toLowerCase().includes(compra.address.slice(2).toLowerCase()) && !libro.includes(r.j.tx), 'sin direcciones ni hashes');
} catch (e) { ok(false, 'el test se cortó', e.stack); }
srv.close();
console.log(fails ? `\n${fails} fallas` : '\nTodo verde');
process.exit(fails ? 1 : 0);
