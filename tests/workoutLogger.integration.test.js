require('dotenv').config();

const { Pool } = require('pg');
const request = require('supertest');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const { createApp } = require('../Backend/app');

jest.setTimeout(30000);

let pool;
let app;
let userA;
let userB;
let userAId;
let userBId;

const runId = randomUUID();
const emailA = `logger-a-${runId}@example.com`;
const emailB = `logger-b-${runId}@example.com`;
const password = 'TestPassword123!';

const validEntry = {
  exercise: 'Bench Press',
  weight: 70,
  sets: 4,
  reps: 8,
  date: '2026-12-06',
  notes: 'Felt solid'
};

beforeAll(async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL is missing');
  }

  if (new URL(databaseUrl).pathname !== '/corenest_test') {
    throw new Error('Integration tests must use corenest_test');
  }

  pool = new Pool({ connectionString: databaseUrl });

  const schema = fs.readFileSync(
    path.join(__dirname, '../Database/schema.sql'),
    'utf8'
  );
  await pool.query(schema);

  app = createApp({
    pool,
    secret: 'workout-logger-test-secret-at-least-32-chars'
  });

  userA = request.agent(app);
  userB = request.agent(app);

  await userA.post('/api/register').send({
    name: 'Logger User A',
    email: emailA,
    password,
    confirmPassword: password
  }).expect(201);

  await userB.post('/api/register').send({
    name: 'Logger User B',
    email: emailB,
    password,
    confirmPassword: password
  }).expect(201);

  await userA.post('/api/login').send({ email: emailA, password }).expect(200);
  await userB.post('/api/login').send({ email: emailB, password }).expect(200);

  const profileA = await userA.get('/api/me').expect(200);
  const profileB = await userB.get('/api/me').expect(200);

  userAId = profileA.body.id;
  userBId = profileB.body.id;
});

beforeEach(async () => {
  await pool.query(
    'DELETE FROM workout_logs WHERE user_id IN ($1, $2)',
    [userAId, userBId]
  );
});

afterAll(async () => {
  if (!pool) return;

  try {
    await pool.query(
      `DELETE FROM session
       WHERE sess->>'userId' IN (
         SELECT id::text FROM users WHERE email IN ($1, $2)
       )`,
      [emailA, emailB]
    );

    await pool.query(
      'DELETE FROM users WHERE email IN ($1, $2)',
      [emailA, emailB]
    );
  } finally {
    await pool.end();
  }
});

describe('Workout Logger Frontend Routes', () => {
  test('WLI-01: Serves WorkoutLogger.html on both standard and legacy paths', async () => {
    await request(app).get('/WorkoutLogger.html').expect(200);
    await request(app).get('/WorkoutLoggerr.html').expect(200);
  });
});

describe('Workout Logger Authentication', () => {
  test('WLI-02: Anonymous requests are rejected with 401', async () => {
    await request(app).get('/api/workout-logs').expect(401);
    await request(app).post('/api/workout-logs').send(validEntry).expect(401);
    await request(app).put('/api/workout-logs/1').send(validEntry).expect(401);
    await request(app).delete('/api/workout-logs/1').expect(401);
  });
});

describe('Workout Logger CRUD & Unified Retrieval', () => {
  test('WLI-03: Logs workout and retrieves all logs + stats in one place', async () => {
    const createRes = await userA
      .post('/api/workout-logs')
      .send(validEntry)
      .expect(201);

    expect(createRes.body.entry.exercise).toBe('Bench Press');
    expect(createRes.body.entry.weight).toBe(70);
    expect(createRes.body.entry.sets).toBe(4);
    expect(createRes.body.entry.reps).toBe(8);
    expect(createRes.body.entry.volume).toBe(2240);

    await userA
      .post('/api/workout-logs')
      .send({
        exercise: 'Pull-Up',
        weight: 0,
        sets: 3,
        reps: 10,
        date: '2026-12-06'
      })
      .expect(201);

    const listRes = await userA.get('/api/workout-logs').expect(200);
    expect(listRes.body.logs).toHaveLength(2);
    expect(listRes.body.statistics).toEqual({
      totalWorkouts: 2,
      totalSets: 7,
      totalReps: 62,
      totalVolume: 2240,
      uniqueExercises: 2,
      heaviestWeight: 70,
      lastWorkoutDate: '2026-12-06'
    });
  });

  test('WLI-04: Updates and deletes own workout entry', async () => {
    const { body } = await userA
      .post('/api/workout-logs')
      .send(validEntry)
      .expect(201);

    const entryId = body.entry.id;

    const updateRes = await userA
      .put(`/api/workout-logs/${entryId}`)
      .send({
        ...validEntry,
        weight: 75,
        reps: 6
      })
      .expect(200);

    expect(updateRes.body.entry.weight).toBe(75);
    expect(updateRes.body.entry.volume).toBe(1800);

    await userA.delete(`/api/workout-logs/${entryId}`).expect(200);

    const listRes = await userA.get('/api/workout-logs').expect(200);
    expect(listRes.body.logs).toHaveLength(0);
  });

  test('WLI-05: Rejects invalid inputs and invalid IDs with 400', async () => {
    await userA
      .post('/api/workout-logs')
      .send({ ...validEntry, exercise: '   ' })
      .expect(400);

    await userA
      .post('/api/workout-logs')
      .send({ ...validEntry, weight: -5 })
      .expect(400);

    await userA
      .post('/api/workout-logs')
      .send({ ...validEntry, sets: 0 })
      .expect(400);

    await userA
      .put('/api/workout-logs/not-a-number')
      .send(validEntry)
      .expect(400);

    await userA
      .delete('/api/workout-logs/0')
      .expect(400);
  });
});

describe('Workout Logger User Isolation & DB Constraints', () => {
  test('WLI-06: User B cannot view, modify, or delete User A logs', async () => {
    const { body } = await userA
      .post('/api/workout-logs')
      .send(validEntry)
      .expect(201);

    const entryId = body.entry.id;

    const userBList = await userB.get('/api/workout-logs').expect(200);
    expect(userBList.body.logs).toHaveLength(0);

    await userB
      .put(`/api/workout-logs/${entryId}`)
      .send({ ...validEntry, weight: 999 })
      .expect(404);

    await userB
      .delete(`/api/workout-logs/${entryId}`)
      .expect(404);

    const userAList = await userA.get('/api/workout-logs').expect(200);
    expect(userAList.body.logs).toHaveLength(1);
    expect(userAList.body.logs[0].weight).toBe(70);
  });

  test('WLI-07: PostgreSQL rejects invalid constraints directly', async () => {
    await expect(
      pool.query(
        `INSERT INTO workout_logs (
          user_id, workout_date, exercise_name, weight_kg, sets, reps
        ) VALUES ($1, '2026-12-06', 'Squat', -10, 3, 10)`,
        [userAId]
      )
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      pool.query(
        `INSERT INTO workout_logs (
          user_id, workout_date, exercise_name, weight_kg, sets, reps
        ) VALUES ($1, '2026-12-06', 'Squat', 50, 0, 10)`,
        [userAId]
      )
    ).rejects.toMatchObject({ code: '23514' });
  });
});
