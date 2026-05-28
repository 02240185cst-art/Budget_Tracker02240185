// SmartSpend — server.js (Express + sql.js)
// Setup: npm install   then   node server.js

const express    = require('express');
const path       = require('path');
const fs         = require('fs');
const initSqlJs  = require('sql.js');

const app     = express();
const PORT    = process.env.PORT || 3002;
const DB_PATH = path.join(__dirname, 'smartspend.db');

app.use(express.json());
app.use(express.static(__dirname));

// ── Database setup ─────────────────────────────────────────────────────────────
let db;

async function initDB() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id       INTEGER PRIMARY KEY,
      title    TEXT    NOT NULL,
      amount   REAL    NOT NULL,
      type     TEXT    NOT NULL,
      category TEXT    NOT NULL DEFAULT 'Other',
      date     TEXT    NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      k TEXT PRIMARY KEY,
      v TEXT NOT NULL
    );
  `);

  db.run(`INSERT OR IGNORE INTO settings (k, v) VALUES ('budget', '0');`);

  saveDB();
}

function saveDB() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function queryAll(sql, params = []) {
  const stmt    = db.prepare(sql);
  const results = [];
  stmt.bind(params);
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  saveDB();
}

// ── GET /api/data — all transactions + budget ──────────────────────────────────
app.get('/api/data', (req, res) => {
  const budgetRow    = queryOne("SELECT v FROM settings WHERE k = 'budget'");
  const transactions = queryAll('SELECT * FROM transactions ORDER BY id DESC');
  res.json({
    budget:       parseFloat(budgetRow?.v ?? 0),
    transactions: transactions.map(t => ({ ...t, amount: parseFloat(t.amount) })),
  });
});

// ── POST /api/transactions — add a transaction ─────────────────────────────────
app.post('/api/transactions', (req, res) => {
  const { title, amount, type, category = 'Other' } = req.body;
  if (!title || !amount || !type) {
    return res.status(400).json({ error: 'title, amount and type are required' });
  }

  const id   = Date.now();
  const date = new Date().toLocaleDateString('en-GB');
  run(
    'INSERT INTO transactions (id, title, amount, type, category, date) VALUES (?,?,?,?,?,?)',
    [id, title, parseFloat(amount), type, category, date]
  );

  res.status(201).json({ id, title, amount: parseFloat(amount), type, category, date });
});

// ── DELETE /api/transactions/:id ───────────────────────────────────────────────
app.delete('/api/transactions/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!queryOne('SELECT id FROM transactions WHERE id = ?', [id])) {
    return res.status(404).json({ error: 'Transaction not found' });
  }
  run('DELETE FROM transactions WHERE id = ?', [id]);
  res.json({ ok: true });
});

// ── PUT /api/budget — update monthly budget ────────────────────────────────────
app.put('/api/budget', (req, res) => {
  const { budget } = req.body;
  if (budget == null) return res.status(400).json({ error: 'budget is required' });
  run("INSERT OR REPLACE INTO settings (k, v) VALUES ('budget', ?)", [String(budget)]);
  res.json({ budget: parseFloat(budget) });
});

// ── Start ──────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => console.log(`SmartSpend running → http://localhost:${PORT}`));
});


