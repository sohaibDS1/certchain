require('dotenv').config();
const { Web3 } = require('web3');

const abi = [
  { type: 'function', name: 'issue', stateMutability: 'nonpayable', inputs: [{ name: 'hash', type: 'bytes32' }], outputs: [] },
  { type: 'function', name: 'revoke', stateMutability: 'nonpayable', inputs: [{ name: 'hash', type: 'bytes32' }], outputs: [] },
  { type: 'function', name: 'certs', stateMutability: 'view', inputs: [{ name: '', type: 'bytes32' }],
    outputs: [{ name: 'issuedAt', type: 'uint64' }, { name: 'revoked', type: 'bool' }] },
];

const web3 = new Web3(process.env.RPC_URL);
const key = process.env.PRIVATE_KEY || '';
const account = web3.eth.accounts.wallet.add(key.startsWith('0x') ? key : '0x' + key)[0];
const contract = new web3.eth.Contract(abi, process.env.CONTRACT_ADDRESS);

async function read(hash) {
  // A wrong address must raise an error, never report a certificate as fake
  if ((await web3.eth.getCode(process.env.CONTRACT_ADDRESS)) === '0x') throw new Error('No contract at CONTRACT_ADDRESS');
  const c = await contract.methods.certs('0x' + hash).call();
  return { issuedAt: Number(c.issuedAt), revoked: c.revoked };
}

// One transaction at a time so wallet nonces never collide
let queue = Promise.resolve();
function send(method, hash, onTx) {
  const run = queue.then(async () => {
    const tx = contract.methods[method]('0x' + hash);
    const gas = await tx.estimateGas({ from: account.address });
    return tx.send({ from: account.address, gas: String((gas * 12n) / 10n) }).on('transactionHash', onTx);
  });
  queue = run.catch(() => {});
  return run;
}

module.exports = { read, send };
