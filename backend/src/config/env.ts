import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 1000),
};

export function validateRuntimeEnv(): void {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  if (
    env.nodeEnv === 'production' &&
    (env.databaseUrl.includes('localhost') || env.databaseUrl.includes('127.0.0.1'))
  ) {
    throw new Error(
      'DATABASE_URL points to localhost in production. Configure your Render PostgreSQL URL.'
    );
  }
}
