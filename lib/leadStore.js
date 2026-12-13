// Simple JSON-file based lead store with a write queue to avoid concurrent write corruption.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'leads.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

function readAll() {
  ensureStore();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

// Serializes writes so concurrent submissions can't clobber each other.
let writeChain = Promise.resolve();
function writeAll(leads) {
  writeChain = writeChain.then(
    () => fs.promises.writeFile(DATA_FILE, JSON.stringify(leads, null, 2), 'utf8')
  );
  return writeChain;
}

async function addLead(lead) {
  ensureStore();
  const leads = readAll();
  const record = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    submittedAt: new Date().toISOString(),
    ...lead,
  };
  leads.push(record);
  await writeAll(leads);
  return record;
}

function getAllLeads() {
  return readAll().sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
}

function getLeadById(id) {
  return readAll().find((lead) => lead.id === id) || null;
}

// Shallow-merges `patch` into the lead record matching `id`. Used to attach
// ICICI API results (e.g. sanction letter, disbursal status) to a lead.
async function updateLead(id, patch) {
  const leads = readAll();
  const index = leads.findIndex((lead) => lead.id === id);
  if (index === -1) return null;
  leads[index] = { ...leads[index], ...patch, updatedAt: new Date().toISOString() };
  await writeAll(leads);
  return leads[index];
}

module.exports = { addLead, getAllLeads, getLeadById, updateLead };
