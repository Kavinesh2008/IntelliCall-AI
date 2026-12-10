import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import {
  startDevJobScheduler,
  stopDevJobScheduler,
} from './jobs/jobRunner.js';

let server;

const shutdown = async (signal, exitCode = 0) => {
  console.info(`[SERVER] ${signal} received. Closing gracefully...`);

  try {
    stopDevJobScheduler();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
    console.info('[SERVER] Shutdown complete.');
    process.exit(exitCode);
  } catch (error) {
    console.error('[SERVER] Error during shutdown:', error);
    process.exit(1);
  }
};

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    startDevJobScheduler();

    server = app.listen(env.port, () => {
      console.info(
        `[SERVER] IntelliCall AI backend listening on port ${env.port} (${env.nodeEnv})`
      );
    });
  } catch (error) {
    console.error('[SERVER] Failed to start:', error.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('[SERVER] Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('[SERVER] Uncaught Exception:', error);
  shutdown('uncaughtException', 1);
});

startServer();
