// TaskFlow - REST API + static frontend in one Express app
const express = require('express');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000; // Render injects PORT

// ---------- Database (SQLite file) ----------
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'tasks.db'));
db.exec(`CREATE TABLE IF NOT EXISTS tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT DEFAULT '',
  priority    TEXT DEFAULT 'medium',
  status      TEXT DEFAULT 'todo',
  due_date    TEXT,
  created_at  TEXT DEFAULT CURRENT_TIMESTAMP
)`);

// Seed demo data the first time so the board is not empty
if (db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n === 0) {
  const ins = db.prepare('INSERT INTO tasks (title, description, priority, status, due_date) VALUES (?,?,?,?,?)');
  ins.run('Read the assignment brief', 'Understand what the professor expects', 'high', 'done', null);
  ins.run('Build the REST API', 'CRUD routes with Express', 'high', 'doing', null);
  ins.run('Deploy on Render', 'Push to GitHub and connect the repo', 'medium', 'todo', null);
}

// ---------- Middleware ----------
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Validation ----------
const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['todo', 'doing', 'done'];

function validate(body, partial = false) {
  const out = {}, errors = [];
  if (!partial || 'title' in body) {
    const t = String(body.title ?? '').trim();
    if (!t || t.length > 100) errors.push('title is required (max 100 characters)');
    out.title = t;
  }
  if ('description' in body) out.description = String(body.description).slice(0, 500);
  if ('priority' in body) {
    if (!PRIORITIES.includes(body.priority)) errors.push('priority must be low, medium or high');
    out.priority = body.priority;
  }
  if ('status' in body) {
    if (!STATUSES.includes(body.status)) errors.push('status must be todo, doing or done');
    out.status = body.status;
  }
  if ('due_date' in body) {
    if (body.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.due_date)) errors.push('due_date must be YYYY-MM-DD');
    out.due_date = body.due_date || null;
  }
  return { out, errors };
}

// ---------- Routes ----------
app.get('/health', (req, res) => res.json({ ok: true }));

// List tasks, optional filters: ?q=text&priority=high&status=todo
app.get('/api/tasks', (req, res) => {
  const { q, priority, status } = req.query;
  let sql = 'SELECT * FROM tasks WHERE 1=1';
  const params = [];
  if (q) { sql += ' AND (title LIKE ? OR description LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  if (priority) { sql += ' AND priority = ?'; params.push(priority); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC';
  res.json(db.prepare(sql).all(...params)); // prepared statements prevent SQL injection
});

app.get('/api/stats', (req, res) => {
  const rows = db.prepare('SELECT status, COUNT(*) AS n FROM tasks GROUP BY status').all();
  const stats = { todo: 0, doing: 0, done: 0 };
  rows.forEach(r => (stats[r.status] = r.n));
  stats.total = stats.todo + stats.doing + stats.done;
  stats.overdue = db.prepare("SELECT COUNT(*) AS n FROM tasks WHERE status != 'done' AND due_date < date('now')").get().n;
  res.json(stats);
});

app.post('/api/tasks', (req, res) => {
  const { out, errors } = validate(req.body);
  if (errors.length) return res.status(400).json({ errors });
  const r = db.prepare('INSERT INTO tasks (title, description, priority, status, due_date) VALUES (?,?,?,?,?)')
    .run(out.title, out.description || '', out.priority || 'medium', out.status || 'todo', out.due_date || null);
  res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(r.lastInsertRowid));
});

app.put('/api/tasks/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ errors: ['task not found'] });
  const { out, errors } = validate(req.body, true);
  if (errors.length) return res.status(400).json({ errors });
  const merged = { ...existing, ...out };
  db.prepare('UPDATE tasks SET title=?, description=?, priority=?, status=?, due_date=? WHERE id=?')
    .run(merged.title, merged.description, merged.priority, merged.status, merged.due_date, existing.id);
  res.json(merged);
});

app.delete('/api/tasks/:id', (req, res) => {
  const r = db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ errors: ['task not found'] });
  res.status(204).end();
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ errors: ['internal server error'] });
});

app.listen(PORT, () => console.log(`TaskFlow running on port http://localhost:${PORT}`));
