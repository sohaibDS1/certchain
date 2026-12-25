import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import jsQR from 'jsqr';
import { api } from './api.js';

const views = {
  genuine: ['Genuine certificate', 'border-emerald-500 bg-emerald-50', 'This record is on the blockchain and has not been revoked.'],
  revoked: ['Revoked certificate', 'border-amber-500 bg-amber-50', 'This certificate was issued and later revoked. Do not accept it.'],
  invalid: ['Invalid certificate', 'border-red-500 bg-red-50', 'No matching record is on the blockchain. The file may be altered or was never issued here.'],
};

async function readQr(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: img.width * scale, height: img.height * scale });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const hash = jsQR(data, width, height)?.data.match(/\/verify\/([0-9a-f]{64})/i)?.[1];
  if (!hash) throw new Error('No certificate QR code found in that image');
  return hash;
}

export default function Verify({ compact }) {
  const { hash } = useParams();
  const go = useNavigate();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(task) {
    setBusy(true); setError(''); setResult(null);
    try { setResult(await task()); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  useEffect(() => { if (hash) run(() => api('/verify/' + hash)); else setResult(null); }, [hash]);

  async function pick(file) {
    if (!file) return;
    if (file.type.startsWith('image/')) {
      try { go('/verify/' + (await readQr(file))); } catch (e) { setResult(null); setError(e.message); }
      return;
    }
    const body = new FormData();
    body.append('pdf', file);
    run(() => api('/verify', { body }));
  }

  const view = result && views[result.result];
  const d = result?.details;
  const tx = result?.result === 'revoked' ? d?.revokeTxHash : d?.txHash;

  return (
    <div className="card">
      <h2 className="text-2xl font-semibold">Verify a certificate</h2>
      <label className="mt-4 block cursor-pointer rounded-xl border-2 border-dashed border-teal/50 p-8 text-center hover:bg-teal/5 focus-within:ring-2 focus-within:ring-teal"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
        <input type="file" accept="application/pdf,image/*" className="sr-only" onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
        <span className="font-semibold text-teal">{busy ? 'Checking the blockchain…' : 'Choose or drop a PDF or QR image'}</span>
        {!compact && <span className="mt-1 block text-sm text-slate-500">You can also scan a certificate QR code with your phone camera.</span>}
      </label>
      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {view && (
        <div role="status" className={`rise mt-5 rounded-xl border-2 p-5 ${view[1]}`}>
          <h3 className="text-2xl font-extrabold">{view[0]}</h3>
          <p className="mt-1">{view[2]}</p>
          {d && (
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {[['Student', d.studentName], ['Student ID', d.studentId], ['Course', d.course], ['Grade', d.grade || 'Not given'], ['Issued on', d.issueDate], ['University', d.universityName]].map(([k, v]) => (
                <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
              ))}
            </dl>
          )}
          {hash && result.result === 'genuine' && <p className="mt-3 text-sm">A QR code confirms the record only. To check the document itself, upload its PDF.</p>}
          <p className="mt-3 break-all text-xs text-slate-500">SHA-256: {result.hash}</p>
          {tx && <a className="link text-sm" href={'https://sepolia.etherscan.io/tx/' + tx} target="_blank" rel="noreferrer">View transaction on Etherscan</a>}
        </div>
      )}
    </div>
  );
}
