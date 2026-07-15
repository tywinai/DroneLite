import 'dotenv/config';
import { startServer } from './server.js';

startServer().catch((error: unknown) => {
  console.error('Unable to start backend:', error);
  process.exitCode = 1;
});
