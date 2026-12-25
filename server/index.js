require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const chain = require('./chain');

for (const k of ['MONGODB_URI', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'RPC_URL', 'PRIVATE_KEY', 'CONTRACT_ADDRESS'])
  if (!process.env[k]) { console.error('Missing env variable: ' + k); process.exit(1); }

const User = mongoose.model('User', new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  password: String,
  role: { type: String, default: 'university' },
  approved: { type: Boolean, default: false },
}));
const Cert = mongoose.model('Cert', new mongoose.Schema({
  hash: { type: String, unique: true },
  studentName: String, studentId: String, course: String, grade: String, issueDate: String,
  university: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  universityName: String,
  pdf: Buffer,
  status: { type: String, default: 'pending' }, // pending | issued | failed | revoked
  txHash: String, revokeTxHash: String,
}, { timestamps: true }));

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: process.env.CLIENT_URL?.replace(/\/$/, '') || true }));
app.use(express.json());

const upload = multer({ limits: { fileSize: 5 * 1024 * 1024 } }).single('pdf');
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const isPdf = (f) => f && f.buffer.subarray(0, 5).toString() === '%PDF-';

const guard = async (req, res, next) => {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').slice(7), process.env.JWT_SECRET);
    req.user = await User.findById(id);
    if (!req.user) throw new Error();
    next();
  } catch { next(fail(401, 'Please log in again')); }
};
const adminOnly = (req, res, next) => (req.user.role === 'admin' ? next() : next(fail(403, 'Admin only')));
const session = (u) => ({
  token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: { name: u.name, role: u.role, approved: u.approved },
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });

app.post('/api/register', limiter, wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (![name, email, password].every((v) => typeof v === 'string' && v.trim()) || password.length < 8)
    throw fail(400, 'Enter a name, email and a password of 8+ characters');
  const mail = email.trim().toLowerCase();
  if (await User.exists({ email: mail })) throw fail(409, 'Email already registered');
  res.json(session(await User.create({ name: name.trim(), email: mail, password: await bcrypt.hash(password, 10) })));
}));
app.post('/api/login', limiter, wrap(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() });
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password))) throw fail(401, 'Wrong email or password');
  res.json(session(u));
}));
app.get('/api/me', guard, (req, res) => res.json(session(req.user).user));

app.get('/api/universities', guard, adminOnly, wrap(async (req, res) =>
  res.json(await User.find({ role: 'university' }).select('name email approved'))));
app.patch('/api/universities/:id', guard, adminOnly, wrap(async (req, res) => {
  await User.updateOne({ _id: req.params.id, role: 'university' }, { approved: req.body.approved === true });
  res.json({ ok: true });
}));

const scope = (u) => (u.role === 'admin' ? {} : { university: u._id });
app.get('/api/certificates', guard, wrap(async (req, res) =>
  res.json(await Cert.find(scope(req.user)).select('-pdf').sort('-createdAt'))));

app.post('/api/certificates', guard, upload, wrap(async (req, res) => {
  if (req.user.role === 'university' && !req.user.approved) throw fail(403, 'Your university is awaiting admin approval');
  if (!isPdf(req.file)) throw fail(400, 'Upload a PDF file (max 5 MB)');
  const { studentName, studentId, course, grade, issueDate } = req.body;
  if (!studentName || !studentId || !course || !issueDate) throw fail(400, 'Fill in all required fields');
  const hash = sha256(req.file.buffer);

  let cert = await Cert.findOne({ hash });
  if (cert && (cert.status === 'issued' || cert.status === 'revoked' || String(cert.university) !== String(req.user._id)))
    throw fail(409, 'This PDF has already been submitted');
  const onChain = await chain.read(hash);
  if (onChain.issuedAt && !cert) throw fail(409, 'This PDF is already recorded on the blockchain');

  cert = cert || new Cert({ hash, university: req.user._id, universityName: req.user.name });
  if (!onChain.issuedAt) Object.assign(cert, { studentName, studentId, course, grade, issueDate, pdf: req.file.buffer, status: 'pending' });
  await cert.save();
  if (!onChain.issuedAt) {
    try {
      await chain.send('issue', hash, (tx) => { cert.txHash = tx; });
    } catch (e) {
      // The transaction may still have been mined, so ask the chain before marking it failed
      const now = await chain.read(hash).catch(() => ({}));
      if (!now.issuedAt) {
        cert.status = 'failed';
        await cert.save();
        throw fail(502, 'Blockchain transaction not confirmed: ' + e.message + '. You can submit the same PDF again.');
      }
    }
  }
  cert.status = 'issued';
  await cert.save();
  const data = cert.toObject();
  delete data.pdf;
  res.json(data);
}));

const own = async (req) => {
  const c = await Cert.findOne({ _id: req.params.id, ...scope(req.user) });
  if (!c) throw fail(404, 'Certificate not found');
  return c;
};
app.get('/api/certificates/:id/pdf', guard, wrap(async (req, res) => {
  const c = await own(req);
  res.type('pdf').attachment(c.studentId.replace(/[^\w-]/g, '_') + '.pdf').send(c.pdf);
}));
app.post('/api/certificates/:id/revoke', guard, wrap(async (req, res) => {
  const c = await own(req);
  if (!(await chain.read(c.hash)).revoked) await chain.send('revoke', c.hash, (tx) => { c.revokeTxHash = tx; });
  c.status = 'revoked';
  await c.save();
  res.json({ ok: true });
}));

// The blockchain alone decides the result; the database only supplies details
async function verify(hash) {
  let record;
  try { record = await chain.read(hash); }
  catch { throw fail(503, 'Cannot reach the blockchain, so nothing was verified. Try again shortly.'); }
  if (!record.issuedAt) return { result: 'invalid', hash };
  const details = await Cert.findOne({ hash })
    .select('-_id studentName studentId course grade issueDate universityName txHash revokeTxHash');
  return { result: record.revoked ? 'revoked' : 'genuine', hash, recordedAt: record.issuedAt * 1000, details };
}
app.get('/api/verify/:hash', wrap(async (req, res) => {
  const hash = req.params.hash.toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) throw fail(400, 'That is not a valid certificate code');
  res.json(await verify(hash));
}));
app.post('/api/verify', upload, wrap(async (req, res) => {
  if (!isPdf(req.file)) throw fail(400, 'Upload a PDF file (max 5 MB)');
  res.json(await verify(sha256(req.file.buffer)));
}));

app.use((err, req, res, next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  await User.updateOne({ email }, {
    name: 'Administrator', role: 'admin', approved: true,
    password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
  }, { upsert: true });
  app.listen(process.env.PORT || 5000, () => console.log('API running'));
})().catch((e) => { console.error(e.message); process.exit(1); });
