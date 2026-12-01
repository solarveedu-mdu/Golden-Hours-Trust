import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';
import { startReconciler } from './services/donation.service.js';
import { warmOrganizationName } from './services/organization.service.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info(`🌟 Website API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, Razorpay ${env.RAZORPAY_MODE.toUpperCase()} mode)`);
  void warmOrganizationName();
  startReconciler();
});

async function shutdown(signal: string) {
  console.info(`${signal} received — shutting down gracefully…`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
