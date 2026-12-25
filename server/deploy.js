require('dotenv').config();
const fs = require('fs');
const path = require('path');
const solc = require('solc');
const { Web3 } = require('web3');

(async () => {
  const source = fs.readFileSync(path.join(__dirname, 'contracts/CertificateRegistry.sol'), 'utf8');
  const out = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity',
    sources: { c: { content: source } },
    settings: { evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  })));
  const c = out.contracts?.c?.CertificateRegistry;
  if (!c) throw new Error(JSON.stringify(out.errors));
  const web3 = new Web3(process.env.RPC_URL);
  const key = process.env.PRIVATE_KEY;
  const acct = web3.eth.accounts.wallet.add(key.startsWith('0x') ? key : '0x' + key)[0];
  const tx = new web3.eth.Contract(c.abi).deploy({ data: '0x' + c.evm.bytecode.object });
  const gas = await tx.estimateGas({ from: acct.address });
  const deployed = await tx.send({ from: acct.address, gas: String((gas * 12n) / 10n) });
  console.log('CONTRACT_ADDRESS=' + deployed.options.address);
})().catch((e) => { console.error(e.message); process.exit(1); });
