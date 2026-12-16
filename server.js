import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined });
const PgStore = connectPgSimple(session);
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(session({ store: new PgStore({ pool, createTableIfMissing: true }), secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false, cookie: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 1000 * 60 * 60 * 12 } }));

await pool.query(`CREATE TABLE IF NOT EXISTS app_users (id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS app_data (user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE, tasks JSONB NOT NULL DEFAULT '[]', updated_at TIMESTAMPTZ DEFAULT now());`);
if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET || !process.env.DATABASE_URL) {
  console.error('Missing required environment variables. Copy .env.example to .env and fill it in.'); process.exit(1);
}
const username = process.env.ADMIN_USERNAME;
const existing = await pool.query('SELECT id FROM app_users WHERE username=$1', [username]);
if (!existing.rowCount) {
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  const user = await pool.query('INSERT INTO app_users(username,password_hash) VALUES($1,$2) RETURNING id', [username, hash]);
  await pool.query('INSERT INTO app_data(user_id,tasks) VALUES($1,$2)', [user.rows[0].id, JSON.stringify([])]);
}
const requireAuth = (req,res,next) => req.session.userId ? next() : res.status(401).json({ error: 'Login required' });
app.get('/api/session', (req,res) => res.json({ authenticated: !!req.session.userId, username: req.session.username || null }));
app.post('/api/login', async (req,res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') return res.status(400).json({error:'Enter username and password'});
  const result = await pool.query('SELECT id,username,password_hash FROM app_users WHERE username=$1', [username.trim()]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({error:'Incorrect username or password'});
  req.session.regenerate(err => { if (err) return res.status(500).json({error:'Could not start secure session'}); req.session.userId=user.id; req.session.username=user.username; req.session.save(e => e ? res.status(500).json({error:'Could not save session'}) : res.json({ok:true,username:user.username})); });
});
app.post('/api/logout', (req,res) => req.session.destroy(() => { res.clearCookie('connect.sid'); res.json({ok:true}); }));
app.get('/api/tasks', requireAuth, async (req,res) => { const r=await pool.query('SELECT tasks FROM app_data WHERE user_id=$1',[req.session.userId]); res.json({tasks:r.rows[0]?.tasks || []}); });
app.put('/api/tasks', requireAuth, async (req,res) => { if (!Array.isArray(req.body?.tasks)) return res.status(400).json({error:'Tasks must be an array'}); await pool.query('INSERT INTO app_data(user_id,tasks) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET tasks=EXCLUDED.tasks,updated_at=now()', [req.session.userId, JSON.stringify(req.body.tasks)]); res.json({ok:true}); });
app.use(express.static(path.join(__dirname,'public')));
app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
const port=process.env.PORT || 3000;
app.listen(port,()=>console.log(`Assignment Reminder running on port ${port}`));
