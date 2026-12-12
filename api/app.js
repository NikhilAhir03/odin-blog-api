import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRouter from './routes/authRouter.js';
import postRouter from './routes/postRouter.js';
import meRouter from './routes/meRouter.js';
import { disconnect } from './db/queries.js';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
}

// The sites that may call the API from a browser
const allowedOrigins = (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const app = express();
app.disable('x-powered-by');

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '100kb' }));

app.get('/api', (req, res) => {
  res.json({
    name: 'Blog API',
    endpoints: ['/api/posts', '/api/posts/:postId', '/api/posts/:postId/comments', '/api/auth/login', '/api/me/posts'],
  });
});

app.use('/api/auth', authRouter);
app.use('/api/posts', postRouter);
app.use('/api/me', meRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request body is too large.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong.' });
});

// Closes the database connection
export function shutdown() {
  return disconnect();
}

export default app;
