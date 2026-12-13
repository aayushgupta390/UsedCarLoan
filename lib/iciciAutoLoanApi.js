// Thin HTTP client for ICICI Bank's Auto Loan sandbox APIs.
//
// Covers the 3 APIs documented in Auto-loan.pdf: File Generator (sanction letter /
// delivery order), Auto Mail (email a generated document) and Loan Disbursal.
// These are DSA/back-office APIs used *after* a loan has already been sanctioned
// through ICICI's own process (they require an ApplicationFormNo issued by ICICI).
//
// SECURITY NOTE: The sandbox doc lists error 8000 "Invalid Encrypted Request",
// which implies ICICI expects an encrypted request body (scheme not specified in
// the doc we have). Until that's confirmed from ICICI's Security guide, requests
// are sent as plain JSON with an API key header - calls will likely fail with 8000
// against the real sandbox until encryption is added here.

const BASE_URL = process.env.ICICI_AUTOLOAN_BASE_URL || 'https://apibankingonesandbox.icicibank.com';
const API_KEY = process.env.ICICI_API_KEY || '';
const API_KEY_HEADER = process.env.ICICI_API_KEY_HEADER || 'apikey';
const TIMEOUT_MS = Number(process.env.ICICI_API_TIMEOUT_MS) || 15000;

class IciciApiError extends Error {
  constructor(message, status, response) {
    super(message);
    this.name = 'IciciApiError';
    this.status = status;
    this.response = response;
  }
}

async function postJson(path, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new IciciApiError('Request payload must be a JSON object', 400, null);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(API_KEY ? { [API_KEY_HEADER]: API_KEY } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new IciciApiError('ICICI API request timed out', 504, null);
    }
    throw new IciciApiError(`ICICI API request failed: ${err.message}`, 502, null);
  } finally {
    clearTimeout(timer);
  }

  const raw = await res.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw };
  }

  if (!res.ok) {
    throw new IciciApiError(`ICICI API returned ${res.status}`, res.status, data);
  }
  return data;
}

// Disburses an already-sanctioned loan. Requires ApplicationFormNo + OTP among ~57 fields.
function loanDisbursal(payload) {
  return postJson('/api/v1/autoloan/loandisbursal', payload);
}

// Generates a document (e.g. filetype: "Sanction") and returns it as a base64 PDF.
function fileGenerator(payload) {
  return postJson('/api/v1/autoloan/file-generator', payload);
}

// Emails a previously generated base64 PDF document to the customer/dealer.
function autoMail(payload) {
  return postJson('/api/v1/autoloan/GetAutomail', payload);
}

module.exports = { loanDisbursal, fileGenerator, autoMail, IciciApiError };
