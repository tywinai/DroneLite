import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const query = vi.fn();

vi.mock('../config/database.js', () => ({
  database: {
    getPool: () => ({ query }),
  },
}));

import app from '../app.js';
import { env } from '../config/env.js';

const passwordHash = await bcrypt.hash('password', 4);
const studentRow = {
  id: 'c999ef7c-98ba-43e9-a0ef-3264d9930110',
  name: '张三',
  email: 'student@example.com',
  password_hash: passwordHash,
  role: 'student',
  class_id: 'f0ac6b08-49cf-48ed-a911-d20fd708bf4d',
  created_at: new Date('2026-07-15T00:00:00.000Z'),
  updated_at: new Date('2026-07-15T00:00:00.000Z'),
};

beforeEach(() => {
  query.mockReset();
});

describe('runtime authentication', () => {
  it('returns health status without authentication', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('rejects protected routes without a bearer token', async () => {
    const response = await request(app).get('/api/dashboard');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('rejects a malformed bearer token', async () => {
    const response = await request(app)
      .get('/api/dashboard')
      .set('Authorization', 'Bearer malformed-token');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('rejects a token signed with a different secret', async () => {
    const invalidToken = jwt.sign(
      { userId: studentRow.id, role: 'student' },
      'another-development-secret',
      { expiresIn: '8h' }
    );
    const response = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${invalidToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('rejects an expired access token', async () => {
    const expiredToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: -1,
    });
    const response = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('requires authentication for every protected API group', async () => {
    const protectedPaths = [
      '/api/dashboard',
      '/api/experiments',
      '/api/modules/assembly',
      '/api/learning/summary',
      '/api/grading/summary',
    ];

    const responses = await Promise.all(protectedPaths.map((path) => request(app).get(path)));

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        success: false,
        error: 'UNAUTHORIZED',
      });
    }
  });

  it('returns the standardized structure learning course', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });
    const response = await request(app).get('/api/modules/structure').set('Authorization', `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({ version: '2026.07.2', profile: { aircraftType: 'quad-x', referencePlatform: 'px4', passScore: 80 } });
    expect(response.body.data.content.stages).toHaveLength(6);
    expect(response.body.data.content.systems).toHaveLength(7);
    expect(response.body.data.content.components.length).toBeGreaterThanOrEqual(12);
    expect(response.body.data.content.assessment.length).toBeGreaterThanOrEqual(6);
  });

  it('returns the normalized assembly course with station-level motor targets', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    const response = await request(app)
      .get('/api/modules/assembly')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({ version: '2026.07.2' });
    expect(response.body.data.content.parts).toHaveLength(8);
    expect(response.body.data.content.steps).toHaveLength(8);
    expect(
      response.body.data.content.steps.find((step: { id: string }) => step.id === 'motors')
    ).toMatchObject({
      partId: 'motor-set',
      slot: '四个机臂端点',
    });
  });

  it('returns the staged circuit wiring course with separated ESC grounds', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    const response = await request(app)
      .get('/api/modules/circuit')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: {
        id: 'generic-quad-x-px4-wiring',
        aircraftType: 'quad-x',
        referencePlatform: 'px4',
      },
    });
    expect(response.body.data.content.stages).toHaveLength(3);
    expect(response.body.data.content.groups).toHaveLength(4);
    expect(response.body.data.content.connections).toHaveLength(31);
    expect(response.body.data.content.checklists).toHaveLength(7);
    expect(response.body.data.content.stages.at(-1)).toMatchObject({
      id: 'final-inspection',
      connectionIds: ['battery-positive', 'battery-ground'],
    });

    const esc1 = response.body.data.content.components.find(
      (component: { id: string }) => component.id === 'esc1'
    );
    expect(esc1.ports.map((port: { id: string }) => port.id)).toEqual(
      expect.arrayContaining(['esc1-power-gnd', 'esc1-signal-gnd'])
    );
  });

  it('returns the versioned fault course library with gold power-module case', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    const response = await request(app)
      .get('/api/modules/fault')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: {
        id: 'generic-quad-x-fault-lab',
        aircraftType: 'quad-x',
        referencePlatform: 'px4',
        passScore: 80,
      },
    });
    expect(response.body.data.content.scenarios).toHaveLength(10);
    expect(response.body.data.content.instruments.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining(['dmm-vdc', 'dmm-cont', 'usb-host', 'prearm-view'])
    );

    const domains = new Set(
      response.body.data.content.scenarios.map((scenario: { domain: string }) => scenario.domain)
    );
    expect([...domains].sort()).toEqual(['assembly', 'comms', 'power', 'propulsion', 'sensor']);

    const gold = response.body.data.content.scenarios.find(
      (scenario: { id: string }) => scenario.id === 'power-module-5v-loss'
    );
    expect(gold).toMatchObject({
      domain: 'power',
      correctCauseIds: ['power-module'],
      correctRemedyIds: ['replace-power-module'],
    });
    expect(gold.referenceMeasurements['probe.power-module.5v-out']).toContain('0.0 V');
    expect(gold.visibleProbeIds).toEqual(
      expect.arrayContaining([
        'probe.battery.main',
        'probe.power-module.input',
        'probe.power-module.5v-out',
        'probe.esc1.vbat',
        'probe.fc.usb',
      ])
    );
    expect(response.body.data.metrics).toEqual(
      expect.arrayContaining([{ label: '案例数量', value: 10 }])
    );
  });

  it('returns the versioned basic flight training configuration', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });
    const response = await request(app).get('/api/modules/flight').set('Authorization', `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: { id: 'basic-quad-x-hover', recommendedMode: 'altitude-hold' },
      training: { targetAltitude: 2, targetYawDegrees: 90 },
    });
  });

  it('logs in with database credentials and returns a signed access token', async () => {
    query.mockResolvedValueOnce({ rows: [studentRow] });

    const response = await request(app).post('/api/auth/login').send({
      email: 'student@example.com',
      password: 'password',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      id: studentRow.id,
      email: studentRow.email,
      role: 'student',
    });
    expect(jwt.verify(response.body.data.accessToken, env.jwtSecret)).toMatchObject({
      userId: studentRow.id,
      role: 'student',
    });
  });

  it('rejects an invalid database credential', async () => {
    query.mockResolvedValueOnce({ rows: [studentRow] });

    const response = await request(app).post('/api/auth/login').send({
      email: 'student@example.com',
      password: 'not-the-password',
    });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });

  it('returns a normalized bad-request envelope for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: 'BAD_REQUEST',
    });
  });

  it('resolves the authenticated user from the JWT rather than request input', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn,
    });
    query.mockResolvedValueOnce({ rows: [studentRow] });

    const response = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ userId: 'not-used' });

    expect(response.status).toBe(200);
    expect(query).toHaveBeenCalledWith(expect.any(String), [studentRow.id]);
    expect(response.body.data).toMatchObject({
      id: studentRow.id,
      role: 'student',
    });
  });

  it('invalidates a session when the token user no longer exists', async () => {
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      error: 'UNAUTHORIZED',
    });
  });
});
