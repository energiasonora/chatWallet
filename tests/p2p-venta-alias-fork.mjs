// Mandar pesos a un ALIAS por P2P.me (orden SELL), de punta a punta contra el Diamond REAL
// en un fork de Base. Es la pregunta del 6/12/2026: «¿se puede ingresar un alias a mano?».
// El pago por QR (PAY) exige un QR válido en la app oficial; la venta (SELL) lleva un alias o
// CBU/CVU y es lo que usa la app oficial para «Vender». Acá se prueba que:
//   - una wallet nueva, sin verificar, puede colocar una venta en ARS;
//   - el alias viaja cifrado en el mismo sobre que el QR y el comerciante lo lee tal cual;
//   - quien cierra es el comerciante (completeOrder): el que vende no confirma nada;
//   - de la wallet sale exactamente lo que dice la orden (+ comisión fija si es chica).
// Lo único simulado es el comerciante (suplantado en anvil, como en p2p-pago-fork.mjs).
//
//   tests/run-p2p-venta-alias-fork.sh

import fs from 'node:fs';
import * as ethers from 'ethers';
import { decryptPaymentAddress, createRelayIdentity } from '@p2pdotme/sdk/orders';

const RPC = process.env.RPC || 'http://127.0.0.1:8549';
const DIAMOND = '0x4cad6eC90e65baBec9335cAd728DDC610c316368';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';

const src = fs.readFileSync(new URL('../src/dapp.html', import.meta.url), 'utf8');
const i = src.indexOf('// ── Motor de pago P2P.me (orden PAY) ─');
const f = src.indexOf('// ── fin del motor de pago P2P.me ──', i);
const M = new Function('ethers', 'fetch', 'crypto', 'CW_P2P_DIAMOND', 'CW_P2P_USDC', 'window', 'console',
    src.slice(i, f) + '\nreturn { cwP2pCifrar, cwP2pDescifrar, cwP2pSobreDestino, cwP2pElegirCircle, CW_P2P_PAGO_ABI };')(
    ethers, fetch, globalThis.crypto, DIAMOND, USDC, {}, { ...console, warn: () => { } });

let fallas = 0;
const ok = (c, m, x = '') => { console.log(`${c ? '✅' : '❌'} ${m}${x !== '' ? ' — ' + x : ''}`); if (!c) fallas++; };
const u = v => ethers.formatUnits(v, 6);

const p = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true, cacheTimeout: -1 });
try { await p.getBlockNumber(); } catch { console.log('✗ no hay fork en ' + RPC); process.exit(2); }
await p.send('anvil_autoImpersonateAccount', [true]);
const d = new ethers.Contract(DIAMOND, [...M.CW_P2P_PAGO_ABI,
    'function getSmallOrderFixedFeeSell(bytes32 currency) view returns (uint256)',
    'function acceptOrder(uint256 _orderId,string _userEncUpi,string _pubKey)',
    'function completeOrder(uint256 _orderId,string merchantUpi)'], p);
const usdc = new ethers.Contract(USDC, ['function balanceOf(address) view returns (uint256)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)'], p);
const ARS = ethers.encodeBytes32String('ARS');

async function walletNueva(usdc6) {
    const w = ethers.Wallet.createRandom().connect(p);
    await p.send('anvil_setBalance', [w.address, ethers.toQuantity(ethers.parseEther('0.02'))]);
    const slot = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [w.address, 9]));
    await p.send('anvil_setStorageAt', [USDC, slot, ethers.toBeHex(usdc6, 32)]);
    return w;
}
async function comoComerciante(m, fn, args) {
    const data = d.interface.encodeFunctionData(fn, args);
    await p.call({ from: m, to: DIAMOND, data });
    await p.send('anvil_setBalance', [m, ethers.toQuantity(ethers.parseEther('0.01'))]);
    const h = await p.send('eth_sendTransaction', [{ from: m, to: DIAMOND, data, gas: '0x300000' }]);
    return (await p.waitForTransaction(h)).status === 1;
}
const esperar = async (id, estado, tope = 30) => {
    for (let k = 0; k < tope; k++) { const o = await d.getOrdersById(id); if (Number(o.status) === estado) return o; await new Promise(r => setTimeout(r, 300)); }
    return d.getOrdersById(id);
};

async function vender(alias, usdc6) {
    const w = await walletNueva(usdc6 + 10_000_000n);
    const antes = await usdc.balanceOf(w.address);
    const dw = d.connect(w), uw = usdc.connect(w);
    const [limCompra, limVenta] = await d.userTxLimit(w.address, ARS);
    const precio = (await d.getPriceConfig(ARS)).sellPrice;
    const fiat6 = usdc6 * precio / 1_000_000n;
    // Circle: el mismo selector que el pago, con la cotización armada a mano para la venta.
    const circle = await M.cwP2pElegirCircle(p, { usdc: usdc6, moneda: ARS, venta: precio }, fiat6, w.address);
    const llaveOrden = createRelayIdentity();
    const rc = await (await dw.placeOrder('', usdc6, w.address, 1, '', llaveOrden.publicKey.slice(4), ARS, 0n, circle, 0n)).wait();
    const ev = rc.logs.map(l => { try { return d.interface.parseLog(l); } catch { return null; } }).find(x => x?.name === 'OrderPlaced');
    const id = ev.args.orderId;
    const x0 = await d.getAdditionalOrderDetails(id);
    await (await uw.approve(DIAMOND, x0.actualUsdtAmount)).wait();
    // El comerciante acepta con una llave nuestra (para poder leer lo que le llega).
    const o0 = await d.getOrdersById(id);
    const llaveCom = createRelayIdentity();
    const cand = await d.getAssignableMerchantsFromCircle(o0.circleId, 30n, ARS, w.address, o0.amount, o0.fiatAmount, 1n, 0n);
    let m = null;
    for (const c of cand) { try { if (await comoComerciante(c, 'acceptOrder', [id, '', llaveCom.publicKey])) { m = c; break; } } catch { } }
    const oA = await esperar(id, 1);
    // Se manda el alias en el mismo sobre que el QR.
    const sobre = await M.cwP2pCifrar(oA.pubkey, M.cwP2pSobreDestino(llaveOrden.privateKey, alias));
    await (await dw.setSellOrderUpiWithFiat(id, sobre, 0n)).wait();
    const oP = await esperar(id, 2);
    const leido = await decryptPaymentAddress({ encrypted: oP.encUpi, recipientIdentity: llaveCom });
    const sale = antes - await usdc.balanceOf(w.address);
    const cerro = m ? await comoComerciante(m, 'completeOrder', [id, '']) : false;
    const oF = await d.getOrdersById(id), xF = await d.getAdditionalOrderDetails(id);
    return { w, id, limCompra, limVenta, precio, fiat6, circle, m, leido, estadoPagada: Number(oP.status), sale, cerro, oF, xF, cand: cand.length };
}

// ── 1. Venta normal: 20 USDC → alias ──
{
    const r = await vender('juan.perez.mp', 20_000_000n);
    ok(r.limCompra === 0n && r.limVenta > 0n, 'una wallet nueva sin verificar NO puede comprar, pero SÍ vender', `compra ${u(r.limCompra)} · venta ${u(r.limVenta)} USDC`);
    ok(r.cand > 0 && r.m, 'hay comerciantes asignables para una VENTA en ARS y uno aceptó', `${r.cand} candidatos · circle ${r.circle}`);
    ok(r.estadoPagada === 2, 'al mandar el alias la orden pasa a PAID (el USDC queda en garantía)');
    ok(r.leido.isOk() && r.leido.value === 'juan.perez.mp', 'el comerciante descifra el alias exacto con el SDK oficial', r.leido.isOk() ? r.leido.value : r.leido.error.message);
    ok(r.sale === r.xF.actualUsdtAmount, 'de la wallet sale exactamente lo que dice la orden', `${u(r.sale)} USDC por $ ${u(r.xF.actualFiatAmount)} (precio ${u(r.precio)})`);
    ok(r.cerro && Number(r.oF.status) === 3, 'la cierra el COMERCIANTE (completeOrder): quien vende no confirma nada', `orden ${r.id}`);
}

// ── 2. Venta chica: 3 USDC → CVU de 22 dígitos, paga comisión fija ──
{
    const fee = await d.getSmallOrderFixedFeeSell(ARS), umbral = await d.getSmallOrderThreshold(ARS);
    const r = await vender('0000003100012345678900', 3_000_000n);
    ok(r.leido.isOk() && r.leido.value === '0000003100012345678900', 'un CVU también viaja tal cual');
    ok(r.cerro && Number(r.oF.status) === 3 && r.xF.fixedFeePaid === fee && r.sale === 3_000_000n + fee,
        'orden chica: se completa y cobra la comisión fija de venta', `fee ${u(fee)} USDC (umbral ${u(umbral)})`);
}

console.log(fallas ? `\n✗ ${fallas} fallas` : '\n✓ todo bien');
process.exit(fallas ? 1 : 0);
