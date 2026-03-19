import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('backend api', () => {
  it('returns health status', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('returns dashboard modules', async () => {
    const response = await request(app).get('/api/dashboard');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.modules.length).toBeGreaterThan(0);
  });

  it('returns one module snapshot', async () => {
    const response = await request(app).get('/api/modules/structure');

    expect(response.status).toBe(200);
    expect(response.body.data.key).toBe('structure');
  });
});
