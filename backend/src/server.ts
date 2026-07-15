import app from './app.js';
import { env } from './config/env.js';
import { database } from './config/database.js';

export async function startServer(): Promise<void> {
  await database.initialize();

  const server = app.listen(env.port, () => {
    console.log(`DroneLite backend listening on http://localhost:${env.port}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await database.disconnect();
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
