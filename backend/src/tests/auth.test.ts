import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('auth api', () => {
  it('logs in with demo student credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'student@example.com',
      password: 'password',
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.name).toBe('张三');
  });

  it('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'student@example.com',
      password: 'bad-password',
    });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});
