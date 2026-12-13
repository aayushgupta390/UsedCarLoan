require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { addLead, getAllLeads, getLeadById, updateLead } = require('./lib/leadStore');
const { validateLead } = require('./lib/validateLead');
const { loanDisbursal, fileGenerator, autoMail, IciciApiError } = require('./lib/iciciAutoLoanApi');

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(helmet());
// 2mb (not 10kb) because ICICI's Auto Mail/File Generator payloads carry base64 PDFs.
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));

app.use(
  session({
    name: 'sid',
    secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      maxAge: 1000 * 60 * 60 * 4, // 4 hours
    },
  })
);

// ---- Public static site ----
app.use(express.static(path.join(__dirname, 'public')));

// ---- Public lead submission API ----
const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/leads', submitLimiter, async (req, res) => {
  const { valid, errors, data } = validateLead(req.body || {});
  if (!valid) {
    return res.status(400).json({ ok: false, errors });
  }
  await addLead(data);
  res.json({ ok: true });
});

// ---- Admin auth ----
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ ok: false, error: 'Not authenticated' });
}

function requireAuthPage(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.redirect('/admin/login.html');
}

app.post('/admin/api/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  const validUser = timingSafeEqual(username || '', process.env.ADMIN_USERNAME || '');
  const validPass = timingSafeEqual(password || '', process.env.ADMIN_PASSWORD || '');
  if (validUser && validPass) {
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ ok: false, error: 'Session error' });
      req.session.isAdmin = true;
      res.json({ ok: true });
    });
    return;
  }
  res.status(401).json({ ok: false, error: 'Invalid username or password' });
});

app.post('/admin/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/admin/api/leads', requireAuth, (req, res) => {
  res.json({ ok: true, leads: getAllLeads() });
});

// ---- ICICI Auto Loan APIs (DSA back-office actions, admin-only) ----
const iciciLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

async function callIcici(res, lead, resultField, fn, payload) {
  try {
    const data = await fn(payload);
    if (lead) await updateLead(lead.id, { [resultField]: data });
    res.json({ ok: true, data });
  } catch (err) {
    const status = err instanceof IciciApiError ? err.status : 502;
    res.status(status).json({ ok: false, error: err.message, details: err.response || null });
  }
}

app.post('/admin/api/leads/:id/icici/file-generator', requireAuth, iciciLimiter, async (req, res) => {
  const lead = getLeadById(req.params.id);
  if (!lead) return res.status(404).json({ ok: false, error: 'Lead not found' });
  await callIcici(res, lead, 'iciciSanctionDoc', fileGenerator, req.body || {});
});

app.post('/admin/api/leads/:id/icici/auto-mail', requireAuth, iciciLimiter, async (req, res) => {
  const lead = getLeadById(req.params.id);
  if (!lead) return res.status(404).json({ ok: false, error: 'Lead not found' });
  await callIcici(res, lead, 'iciciAutoMail', autoMail, req.body || {});
});

app.post('/admin/api/leads/:id/icici/loan-disbursal', requireAuth, iciciLimiter, async (req, res) => {
  const lead = getLeadById(req.params.id);
  if (!lead) return res.status(404).json({ ok: false, error: 'Lead not found' });
  await callIcici(res, lead, 'iciciDisbursal', loanDisbursal, req.body || {});
});

app.get('/admin/api/leads.csv', requireAuth, (req, res) => {
  const leads = getAllLeads();
  const columns = [
    'submittedAt', 'fullName', 'phone', 'email', 'city', 'carType',
    'carMakeModel', 'loanAmount', 'downPayment', 'employmentType',
    'employer', 'monthlyIncome', 'message',
  ];
  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [columns.join(',')];
  for (const lead of leads) {
    rows.push(columns.map((c) => escapeCsv(lead[c])).join(','));
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
  res.send(rows.join('\n'));
});

// Protect the admin dashboard HTML page itself
app.get('/admin.html', requireAuthPage, (req, res) => {
  res.sendFile(path.join(__dirname, 'private', 'admin.html'));
});

app.get('/admin', (req, res) => res.redirect('/admin.html'));
app.get('/admin/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'private', 'login.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
