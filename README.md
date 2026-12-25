# CertChain: blockchain certificate verifier

React + Tailwind (`client/`), Express + MongoDB + Web3.js (`server/`), Solidity (`server/contracts/`).

## 1. Get your keys
1. **MongoDB Atlas** (mongodb.com/atlas): create a free cluster and database user. Under Network Access allow `0.0.0.0/0`. Copy the connection string.
2. **RPC URL**: create a free Sepolia endpoint at infura.io or alchemy.com.
3. **Wallet**: in MetaMask create a NEW account used only for this project. Get free Sepolia ETH from a faucet (for example cloud.google.com/application/web3/faucet/ethereum/sepolia). Copy its private key. Never commit it.

## 2. Run locally (Node 18+)
```bash
cd server
npm install
cp .env.example .env          # fill it in
npm run deploy:contract       # paste the printed CONTRACT_ADDRESS into .env
npm start
```
In a second terminal:
```bash
cd client
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173
```
No Node for deploying the contract? Open remix.ethereum.org, paste `CertificateRegistry.sol`, compile, choose your browser wallet (MetaMask on Sepolia, the SAME account as PRIVATE_KEY), Deploy, and copy the address.

## 3. Go live
1. Upload this folder to a GitHub repository (check that no `.env` file is included).
2. **Render** > New > Web Service > your repo. Root Directory `server`, Build `npm install`, Start `npm start`. Add every variable from `server/.env.example` except PORT.
3. **Vercel** > New Project > your repo. Root Directory `client` (Vite is detected). Add `VITE_API_URL` = your Render URL. Deploy.
4. In Render set `CLIENT_URL` to your Vercel URL (no trailing slash) and redeploy.

## 4. Use it
1. A university registers at `/login`.
2. You log in with ADMIN_EMAIL and approve it.
3. The university issues a certificate (takes about 15 to 60 seconds on Sepolia).
4. Download the QR code, and verify with the QR or the original PDF.

## Things to know
- Only the PDF's SHA-256 hash and its revoked state are on-chain. Student details are stored in MongoDB.
- A QR code shows the record it points to. Only uploading the PDF proves the file is unchanged. Adding a QR to the PDF after issuing changes its hash.
- Public verification shows student details to anyone holding the PDF or QR link.
- Changing CONTRACT_ADDRESS makes earlier certificates show as invalid.
- Render's free plan sleeps when idle, so the first request can take about a minute.
Deployment update
## Troubleshooting
- `Missing env variable`: add it in `.env` or Render.
- `insufficient funds`: get more Sepolia ETH.
- `Not owner`: the contract was deployed from a different wallet than PRIVATE_KEY.
- Browser cannot reach server: check `VITE_API_URL` and `CLIENT_URL`, then redeploy.
