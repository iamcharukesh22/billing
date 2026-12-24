import { createApp } from './app.js';
import { env, validateRuntimeEnv } from './config/env.js';
import { prisma } from './config/prisma.js';

validateRuntimeEnv();

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`Office Billing API listening on http://localhost:${env.port}`);
});

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
