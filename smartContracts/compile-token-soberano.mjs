// Compila TokenSoberano.sol y escribe src/static/tools/token-soberano-contract.js,
// que carga la herramienta chatwallet.org/tools/token. El código fuente que muestra
// la página es EXACTAMENTE el que se compiló (va en el mismo archivo).
//
// evmVersion "paris" a propósito: sin PUSH0 (Shanghai) el bytecode corre en cualquier
// cadena EVM, incluidas las que todavía no lo soportan.
//
//   node smartContracts/compile-token-soberano.mjs
import solc from 'solc';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(dir, 'TokenSoberano.sol'), 'utf8');
const settings = { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris',
  outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } };
const out = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity',
  sources: { 'TokenSoberano.sol': { content: source } }, settings })));
const errs = (out.errors || []).filter(e => e.severity === 'error');
if (errs.length) { console.error(errs.map(e => e.formattedMessage).join('\n')); process.exit(1); }
const c = out.contracts['TokenSoberano.sol'].TokenSoberano;
const data = {
  compiler: 'solc ' + solc.version(),
  settings: { optimizer: settings.optimizer, evmVersion: settings.evmVersion },
  source,
  abi: c.abi,
  bytecode: '0x' + c.evm.bytecode.object,
  deployedBytecode: '0x' + c.evm.deployedBytecode.object,
};
const dest = path.join(dir, '..', 'src', 'static', 'tools', 'token-soberano-contract.js');
fs.writeFileSync(dest, '// GENERADO por smartContracts/compile-token-soberano.mjs — no editar a mano.\n'
  + 'window.TOKEN_SOBERANO = ' + JSON.stringify(data, null, 1) + ';\n');
console.log('ok', data.compiler, 'init', (data.bytecode.length - 2) / 2, 'B, runtime', (data.deployedBytecode.length - 2) / 2, 'B →', dest);
