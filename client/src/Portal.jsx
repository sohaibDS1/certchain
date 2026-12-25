import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from './api.js';

export function Login() {
  const go = useNavigate();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const { token } = await api(register ? '/register' : '/login', { body: Object.fromEntries(new FormData(e.target)) });
      localStorage.setItem('token', token);
      go('/dashboard');
    } catch (err) { setError(err.message); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card rise mx-auto mt-12 w-[92%] max-w-md space-y-4">
      <h1 className="text-2xl font-extrabold">{register ? 'Register your university' : 'Log in'}</h1>
      {register && <input name="name" className="input" placeholder="University name" required />}
      <input name="email" type="email" className="input" placeholder="Email" required />
      <input name="password" type="password" className="input" placeholder="Password" minLength={register ? 8 : 1} required />
      {error && <p role="alert" className="text-red-600">{error}</p>}
      <button className="btn w-full" disabled={busy}>{register ? 'Register' : 'Log in'}</button>
      <button type="button" className="link" onClick={() => setRegister(!register)}>{register ? 'I already have an account' : 'Register a university'}</button>
    </form>
  );
}

const save = (href, name) => Object.assign(document.createElement('a'), { href, download: name }).click();

export function Dashboard() {
  const go = useNavigate();
  const [user, setUser] = useState(null);
  const [certs, setCerts] = useState([]);
  const [unis, setUnis] = useState([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(null);
  const token = localStorage.getItem('token');
  const logout = () => { localStorage.removeItem('token'); go('/login'); };

  async function load() {
    try {
      const me = await api('/me');
      setUser(me);
      setCerts(await api('/certificates'));
      if (me.role === 'admin') setUnis(await api('/universities'));
    } catch (e) {
      if (e.message === 'Please log in again') logout(); else setMsg(e.message);
    }
  }
  useEffect(() => { if (token) load(); }, []);
  if (!token) return <Navigate to="/login" />;
  if (!user) return <p className="p-10 text-center">{msg || 'Loading…'}</p>;

  async function act(task, done) {
    setBusy(true); setMsg('');
    try { await task(); setMsg(done); } catch (e) { setMsg(e.message); }
    await load(); setBusy(false);
  }
  function issue(e) {
    e.preventDefault();
    const form = e.target;
    act(async () => { await api('/certificates', { body: new FormData(form) }); form.reset(); }, 'Certificate issued');
  }
  const showQr = async (c) => setQr({ c, url: await QRCode.toDataURL(`${location.origin}/verify/${c.hash}`, { width: 512 }) });
  const download = (c) => act(async () => {
    const url = URL.createObjectURL(await api(`/certificates/${c._id}/pdf`, { raw: true }));
    save(url, c.studentId + '.pdf');
  }, '');

  const shown = certs.filter((c) => [c.studentName, c.studentId, c.course, c.universityName].join(' ').toLowerCase().includes(search.toLowerCase()));
  const stats = [
    ['Certificates', certs.length],
    ['Active on-chain', certs.filter((c) => c.status === 'issued').length],
    ['Revoked', certs.filter((c) => c.status === 'revoked').length],
    user.role === 'admin' ? ['Awaiting approval', unis.filter((u) => !u.approved).length] : ['Pending or failed', certs.filter((c) => ['pending', 'failed'].includes(c.status)).length],
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{user.role === 'admin' ? 'Admin dashboard' : user.name}</h1>
        <button className="link" onClick={logout}>Log out</button>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rise rounded-2xl border-l-4 border-teal bg-navy p-5 text-white">
            <p className="font-display text-4xl font-extrabold">{v}</p><p className="text-slate-300">{k}</p>
          </div>
        ))}
      </div>
      {msg && <p role="status" className="card font-semibold">{msg}</p>}
      {user.role === 'admin' && (
        <section className="card">
          <h2 className="mb-3 text-xl font-semibold">Universities</h2>
          {!unis.length && <p className="text-slate-500">No universities have registered yet.</p>}
          {unis.map((u) => (
            <div key={u._id} className="flex items-center justify-between gap-3 border-t py-3">
              <div className="min-w-0"><p className="font-semibold">{u.name}</p><p className="truncate text-sm text-slate-500">{u.email}</p></div>
              <button className="btn" disabled={busy} onClick={() => act(() => api('/universities/' + u._id, { method: 'PATCH', body: { approved: !u.approved } }), 'University updated')}>
                {u.approved ? 'Suspend' : 'Approve'}
              </button>
            </div>
          ))}
        </section>
      )}
      {user.approved ? (
        <form onSubmit={issue} className="card grid gap-3 sm:grid-cols-2">
          <h2 className="text-xl font-semibold sm:col-span-2">Issue a certificate</h2>
          <input name="studentName" className="input" placeholder="Student name" required />
          <input name="studentId" className="input" placeholder="Student ID" required />
          <input name="course" className="input" placeholder="Degree or course" required />
          <input name="grade" className="input" placeholder="Grade (optional)" />
          <label className="text-sm">Issue date<input name="issueDate" type="date" className="input" required /></label>
          <label className="text-sm">Certificate PDF, up to 5 MB<input name="pdf" type="file" accept="application/pdf" className="input" required /></label>
          <button className="btn sm:col-span-2" disabled={busy}>{busy ? 'Waiting for Sepolia…' : 'Issue certificate'}</button>
        </form>
      ) : <p className="card">Your account is awaiting admin approval. You can issue certificates once approved, then refresh this page.</p>}
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Certificates</h2>
          <input className="input sm:max-w-xs" placeholder="Search certificates" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="text-slate-500"><tr>{['Student', 'Course', 'University', 'Status', 'Actions'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c._id} className="border-t">
                  <td className="p-2"><b>{c.studentName}</b><br />{c.studentId}</td>
                  <td className="p-2">{c.course}</td>
                  <td className="p-2">{c.universityName}</td>
                  <td className="p-2 capitalize">{c.status}</td>
                  <td className="space-x-3 p-2">
                    <button className="link" onClick={() => download(c)}>PDF</button>
                    {c.status === 'issued' && <>
                      <button className="link" onClick={() => showQr(c)}>QR code</button>
                      <button className="font-semibold text-red-600" disabled={busy} onClick={() => confirm('Revoke this certificate permanently?') && act(() => api(`/certificates/${c._id}/revoke`, { method: 'POST' }), 'Certificate revoked')}>Revoke</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="p-4 text-slate-500">No certificates to show.</p>}
        </div>
      </section>
      {qr && (
        <div className="fixed inset-0 grid place-items-center bg-navy/70 p-4" onClick={() => setQr(null)}>
          <div className="card rise max-w-xs text-center" onClick={(e) => e.stopPropagation()}>
            <img src={qr.url} alt="Verification QR code" />
            <p className="mb-3 font-semibold">{qr.c.studentName}</p>
            <button className="btn" onClick={() => save(qr.url, qr.c.studentId + '-qr.png')}>Download QR</button>
            <button className="link ml-4" onClick={() => setQr(null)}>Close</button>
          </div>
        </div>
      )}
    </main>
  );
}
