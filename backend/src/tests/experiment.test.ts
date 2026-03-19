import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('experiment api', () => {
  it('returns experiment catalog', async () => {
    const response = await request(app).get('/api/experiments');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.length).toBe(5);
  });

  it('returns learning summary', async () => {
    const response = await request(app).get('/api/learning/summary');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.modules.length).toBeGreaterThan(0);
  });
});
