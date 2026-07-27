import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const query = vi.fn();
const clientQuery = vi.fn();
const release = vi.fn();
const connect = vi.fn();

vi.mock('../config/database.js', () => ({
  database: {
    getPool: () => ({ query, connect }),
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
  student_number: 'DL2026001',
  status: 'active',
  password_reset_required: false,
  deactivated_at: null,
  created_at: new Date('2026-07-15T00:00:00.000Z'),
  updated_at: new Date('2026-07-15T00:00:00.000Z'),
};

const teacherRow = {
  ...studentRow,
  id: '859769d2-b97e-48e4-a0e4-ceb8dd2de61c',
  name: '李老师',
  email: 'teacher@example.com',
  role: 'teacher',
  class_id: null,
  student_number: null,
};

function accessTokenFor(user: typeof studentRow | typeof teacherRow) {
  return jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
}

beforeEach(() => {
  query.mockReset();
  clientQuery.mockReset();
  release.mockReset();
  connect.mockReset();
  query.mockResolvedValue({ rows: [studentRow] });
  connect.mockResolvedValue({ query: clientQuery, release });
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
      '/api/student/assignments',
      '/api/student/attempts/ad06db87-b0b8-4e90-8b0d-1a2ad32858a9',
      '/api/teacher/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/students/c999ef7c-98ba-43e9-a0ef-3264d9930110/evaluations',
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
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    const response = await request(app)
      .get('/api/modules/structure')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.3',
      profile: { aircraftType: 'quad-x', referencePlatform: 'px4', passScore: 80 },
    });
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
    const accessToken = jwt.sign({ userId: studentRow.id, role: 'student' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });
    const response = await request(app)
      .get('/api/modules/flight')
      .set('Authorization', `Bearer ${accessToken}`);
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

  it('rejects login and existing sessions for inactive accounts', async () => {
    const inactiveStudent = {
      ...studentRow,
      status: 'inactive',
      deactivated_at: new Date('2026-07-26T00:00:00.000Z'),
    };
    query.mockResolvedValue({ rows: [inactiveStudent] });

    const loginResponse = await request(app).post('/api/auth/login').send({
      email: inactiveStudent.email,
      password: 'password',
    });
    const sessionResponse = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(loginResponse.status).toBe(401);
    expect(sessionResponse.status).toBe(401);
  });

  it('rejects student access to teacher APIs', async () => {
    const response = await request(app)
      .get('/api/teacher/classes')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, error: 'FORBIDDEN' });
  });

  it('rejects teacher access to student assignment APIs', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] });

    const response = await request(app)
      .get('/api/student/assignments')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, error: 'FORBIDDEN' });
  });

  it('hides another teacher assignment behind a not-found response', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] }).mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/teacher/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: 'NOT_FOUND' });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('a.teacher_id = $2'), [
      '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
      teacherRow.id,
    ]);
  });

  it('rejects a practice draft that incorrectly configures attempt limits', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] });

    const response = await request(app)
      .post('/api/teacher/assignments')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`)
      .send({
        title: '结构认知阶段训练',
        classId: 'f0ac6b08-49cf-48ed-a911-d20fd708bf4d',
        moduleKey: 'structure',
        mode: 'practice',
        passScore: 80,
        maxAttempts: 2,
        opensAt: '2026-07-26T08:00:00.000Z',
        dueAt: '2026-07-27T08:00:00.000Z',
      });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, error: 'BAD_REQUEST' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('returns a student assignment projection without snapshot or other recipients', async () => {
    const assignmentRow = {
      id: '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
      title: '结构认知阶段训练',
      class_id: studentRow.class_id,
      class_name: '无人机实训一班',
      module_key: 'structure',
      mode: 'exam',
      status: 'published',
      pass_score: 80,
      max_attempts: 2,
      opens_at: new Date('2026-07-26T08:00:00.000Z'),
      due_at: new Date('2026-07-27T08:00:00.000Z'),
      due_at_override: null,
      extra_attempts: 1,
      course_version: '2026.07.3',
      scoring_version: 'structure-assignment-v1',
      published_at: new Date('2026-07-26T01:00:00.000Z'),
      closed_at: null,
      updated_at: new Date('2026-07-26T01:00:00.000Z'),
    };
    query
      .mockResolvedValueOnce({ rows: [studentRow] })
      .mockResolvedValueOnce({ rows: [assignmentRow] });

    const response = await request(app)
      .get(`/api/student/assignments/${assignmentRow.id}`)
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: assignmentRow.id,
      moduleKey: 'structure',
      allowedAttempts: 3,
      trainingAvailable: true,
    });
    expect(JSON.stringify(response.body.data)).not.toMatch(
      /courseSnapshot|course_snapshot|recipients|teacherId/
    );
  });

  it('requires a UUID idempotency key before starting a training transaction', async () => {
    query.mockResolvedValueOnce({ rows: [studentRow] });

    const response = await request(app)
      .post('/api/student/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/attempts')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, error: 'BAD_REQUEST' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('rejects a stale scoring version without training writes', async () => {
    query.mockResolvedValueOnce({ rows: [studentRow] });
    clientQuery
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        rows: [
          {
            assignment_id: '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
            student_id: studentRow.id,
            class_id_snapshot: studentRow.class_id,
            student_status: 'active',
            module_key: 'structure',
            mode: 'exam',
            assignment_status: 'published',
            pass_score: 80,
            max_attempts: 2,
            extra_attempts: 0,
            opens_at: new Date(Date.now() - 60_000),
            due_at: new Date(Date.now() + 60_000),
            due_at_override: null,
            course_version: '2020.01.0',
            scoring_version: 'structure-assignment-v0-legacy',
            course_snapshot: { version: '2020.01.0' },
          },
        ],
      })
      .mockResolvedValueOnce({});

    const response = await request(app)
      .post('/api/student/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/attempts')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`)
      .set('Idempotency-Key', 'd3f5ebf1-4aca-4fe8-a677-1041543ba54c');

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, error: 'MODULE_NOT_READY' });
    expect(clientQuery.mock.calls.map(([sql]) => String(sql)).join('\n')).not.toContain(
      'INSERT INTO training_'
    );
  });

  it('returns only the allowlisted current version on checkpoint conflict', async () => {
    query.mockResolvedValueOnce({ rows: [studentRow] });
    clientQuery
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'ad06db87-b0b8-4e90-8b0d-1a2ad32858a9',
            assignment_id: '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
            student_id: studentRow.id,
            class_id_snapshot: studentRow.class_id,
            module_key: 'structure',
            mode: 'exam',
            attempt_number: 1,
            status: 'in_progress',
            course_version: '2026.07.3',
            scoring_version: 'structure-assignment-v1',
            course_snapshot: null,
            checkpoint_version: 4,
            checkpoint: { secret: 'must-not-leak' },
            elapsed_seconds: 60,
            started_at: new Date(),
            last_saved_at: new Date(),
            submitted_at: null,
            automatic_score: null,
            passed: null,
            score_breakdown: null,
            metrics: null,
            feedback: null,
            created_at: new Date(),
            updated_at: new Date(),
            assignment_status: 'published',
            pass_score: 80,
            max_attempts: 2,
            extra_attempts: 0,
            opens_at: new Date(Date.now() - 60_000),
            due_at: new Date(Date.now() + 60_000),
            due_at_override: null,
            resolved_course_snapshot: { version: '2026.07.3' },
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({});

    const response = await request(app)
      .put('/api/student/attempts/ad06db87-b0b8-4e90-8b0d-1a2ad32858a9/checkpoint')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`)
      .send({
        expectedVersion: 3,
        clientRequestId: 'd3f5ebf1-4aca-4fe8-a677-1041543ba54c',
        elapsedSeconds: 70,
        checkpoint: { progress: 70 },
        events: [],
      });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      success: false,
      error: 'CHECKPOINT_CONFLICT',
      message: '训练状态已在其他位置更新。',
      details: { currentVersion: 4 },
    });
    expect(JSON.stringify(response.body)).not.toContain('must-not-leak');
  });

  it('hides another teacher resource behind a not-found response', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] }).mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/teacher/classes/f0ac6b08-49cf-48ed-a911-d20fd708bf4d')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: 'NOT_FOUND' });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('c.teacher_id = $2'), [
      'f0ac6b08-49cf-48ed-a911-d20fd708bf4d',
      teacherRow.id,
    ]);
  });

  it('hides another teacher student behind a not-found response', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] }).mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .patch('/api/teacher/students/c999ef7c-98ba-43e9-a0ef-3264d9930110')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`)
      .send({ name: '越权修改' });

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: 'NOT_FOUND' });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('c.teacher_id = $2'), [
      'c999ef7c-98ba-43e9-a0ef-3264d9930110',
      teacherRow.id,
    ]);
  });

  it('maps a duplicate teacher class name to conflict', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] });
    const duplicate = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'classes_teacher_active_name_key',
    });
    clientQuery
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(duplicate)
      .mockResolvedValueOnce({});

    const response = await request(app)
      .post('/api/teacher/classes')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`)
      .send({ name: '无人机实训一班' });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, error: 'CONFLICT' });
    expect(clientQuery).toHaveBeenCalledWith('ROLLBACK');
    expect(release).toHaveBeenCalledOnce();
  });

  it('rejects an incorrect current password without writing a new hash', async () => {
    query
      .mockResolvedValueOnce({ rows: [studentRow] })
      .mockResolvedValueOnce({ rows: [studentRow] });

    const response = await request(app)
      .post('/api/account/password')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`)
      .send({ currentPassword: 'wrong-password', newPassword: 'new-password-2026' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, error: 'BAD_REQUEST' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('rejects an unauthenticated request to the teacher analytics overview', async () => {
    const response = await request(app).get('/api/teacher/overview');

    expect(response.status).toBe(401);
  });

  it('rejects student access to the teacher analytics overview', async () => {
    const response = await request(app)
      .get('/api/teacher/overview')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, error: 'FORBIDDEN' });
  });

  it('rejects student access to assignment results', async () => {
    const response = await request(app)
      .get('/api/teacher/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/results')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, error: 'FORBIDDEN' });
  });

  it('hides another teacher assignment behind a not-found result response', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] }).mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/teacher/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/results')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: 'NOT_FOUND' });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('teacher_id = $2'), [
      '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
      teacherRow.id,
    ]);
  });

  it('returns an owned assignment result distribution without leaking raw training detail', async () => {
    query
      .mockResolvedValueOnce({ rows: [teacherRow] })
      .mockResolvedValueOnce({ rows: [{ id: '09bca8d7-35a1-49d4-b84d-42eebc7157c3', pass_score: 60 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            student_id: studentRow.id,
            name: studentRow.name,
            email: studentRow.email,
            student_number: studentRow.student_number,
            class_id_snapshot: studentRow.class_id,
            status: 'active',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/teacher/assignments/09bca8d7-35a1-49d4-b84d-42eebc7157c3/results')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { recipientCount: 1, students: [{ studentId: studentRow.id }] },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /checkpoint|courseSnapshot|course_snapshot|feedback|detail/
    );
  });

  it('rejects student access to a student learning profile', async () => {
    const response = await request(app)
      .get('/api/teacher/students/c999ef7c-98ba-43e9-a0ef-3264d9930110/profile')
      .set('Authorization', `Bearer ${accessTokenFor(studentRow)}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, error: 'FORBIDDEN' });
  });

  it('hides a student outside the teacher class behind a not-found profile', async () => {
    query.mockResolvedValueOnce({ rows: [teacherRow] }).mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/teacher/students/c999ef7c-98ba-43e9-a0ef-3264d9930110/profile')
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: 'NOT_FOUND' });
  });

  it('returns an owned student profile without leaking raw training detail', async () => {
    query
      .mockResolvedValueOnce({ rows: [teacherRow] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: studentRow.id,
            name: studentRow.name,
            email: studentRow.email,
            student_number: studentRow.student_number,
            status: 'active',
            class_name: '无人机实训一班',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get(`/api/teacher/students/${studentRow.id}/profile`)
      .set('Authorization', `Bearer ${accessTokenFor(teacherRow)}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { student: { studentId: studentRow.id }, formalHistory: [], selfPractice: [] },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /checkpoint|courseSnapshot|course_snapshot|feedback|detail/
    );
  });
});
