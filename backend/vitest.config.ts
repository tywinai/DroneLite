import { defineConfig } from 'vitest/config';
import path from 'path';

process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5433/drone_lite';
process.env.JWT_SECRET ??= 'test-jwt-secret';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'dist/', 'src/tests/'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
