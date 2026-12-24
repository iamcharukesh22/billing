import { randomBytes, timingSafeEqual } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(
    rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  const password = process.env.BILLING_PASSWORD;
  const sessions = new Map<string, number>();
  const lifetime = 8 * 60 * 60 * 1000;
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.post('/api/login', rateLimit({
    windowMs: 60_000, limit: 8, skipSuccessfulRequests: true,
  }), (req, res) => {
    if (!password || password.trim().length < 16) {
      res.status(503).json({ error: 'Login setup required' });
      return;
    }
    const expected = Buffer.from(password);
    const supplied = Buffer.from(typeof req.body?.password === 'string' ? req.body.password : '');
    if (req.body?.username !== 'admin' || supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    for (const [key, expiry] of sessions) {
      if (expiry <= Date.now()) sessions.delete(key);
    }
    const token = randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + lifetime);
    res.json({ token, lifetime });
  });

  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' && req.path === '/health') return next();
    const token = req.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!token || (sessions.get(token) ?? 0) <= Date.now()) {
      if (token) sessions.delete(token);
      res.sendStatus(401);
      return;
    }
    if (req.method === 'POST' && req.path === '/logout') {
      sessions.delete(token);
      res.sendStatus(204);
      return;
    }
    next();
  }, apiRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
