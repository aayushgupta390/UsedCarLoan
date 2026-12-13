# Used Car Loans — Lead Website

A simple website for collecting car loan enquiries (ICICI Bank Channel Partner) with a password-protected
admin dashboard to view and export leads.

## Setup

```powershell
npm install
```

Edit `.env` and set:
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` — your admin login (change from the default `admin`/`admin`!)
- `SESSION_SECRET` — any long random string
- `BUSINESS_PHONE` / `BUSINESS_EMAIL` — shown on the site (update in `public/index.html` too)

## Run

```powershell
npm start
```

Then open:
- Public site: http://localhost:3000
- Admin login: http://localhost:3000/admin/login.html

## Data

Leads are stored in `data/leads.json` (created automatically). This file is git-ignored since it
contains personal customer data — back it up separately and keep it off any public repo.

## Deploying

To go live, host this on any Node-capable server (Render, Railway, a VPS, Azure App Service, etc.)
behind HTTPS, and set `NODE_ENV=production` plus strong values for `ADMIN_PASSWORD` and
`SESSION_SECRET`. Since customer PII (phone, income, etc.) is collected, always serve over HTTPS.

## Notes on compliance

The footer includes a disclaimer that this is an independent Channel Partner site, not ICICI Bank itself —
keep this wording, as Channel Partners generally cannot present themselves as the bank. The form intentionally
does **not** collect PAN/Aadhaar or other sensitive KYC documents online; collect those later via a
secure, verified channel as part of your normal KYC process.
