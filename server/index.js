import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb, pool } from './db.js';
import { authRouter, requireUser } from './auth.js';

const app = express();
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);

app.get('/api/data', requireUser, async (req, res) => {
  const { rows } = await pool.query('SELECT data, updated_at FROM user_data WHERE user_id = $1', [req.user.id]);
  res.json({ data: rows[0]?.data ?? null, updatedAt: rows[0]?.updated_at ?? null });
});

app.put('/api/data', requireUser, async (req, res) => {
  const data = req.body?.data;
  const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isRecord(data) || !isRecord(data.loans) || !isRecord(data.payments)) {
    return res.status(400).json({ error: 'Invalid data.' });
  }
  const { rows } = await pool.query(
    `INSERT INTO user_data (user_id, data, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
     RETURNING updated_at`,
    [req.user.id, data]
  );
  res.json({ updatedAt: rows[0].updated_at });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use(
  express.static(distDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);
app.get('/{*splat}', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distDir, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const port = Number(process.env.PORT) || 3000;
await initDb();
app.listen(port, () => console.log(`My Loans server listening on port ${port}`));
