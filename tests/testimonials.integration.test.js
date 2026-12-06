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

const runId = randomUUID();
const emailA = `testimonial-a-${runId}@example.com`;
const emailB = `testimonial-b-${runId}@example.com`;
const password = 'TestPassword123!';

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
    secret: 'testimonial-test-secret-at-least-32-characters'
  });

  userA = request.agent(app);
  userB = request.agent(app);

  await userA.post('/api/register').send({
    name: 'Testimonial User A',
    email: emailA,
    password,
    confirmPassword: password
  }).expect(201);

  await userB.post('/api/register').send({
    name: 'Testimonial User B',
    email: emailB,
    password,
    confirmPassword: password
  }).expect(201);

  await userA.post('/api/login').send({ email: emailA, password }).expect(200);
  await userB.post('/api/login').send({ email: emailB, password }).expect(200);
});

afterAll(async () => {
  if (pool) {
    await pool.query('DELETE FROM users WHERE email = ANY($1)', [
      [emailA, emailB]
    ]);
    await pool.end();
  }
});

describe('Testimonials PostgreSQL Integration', () => {
  let createdId;

  test('TI-01: Rejects non-JSON POST and PUT payloads with 415', async () => {
    await userA
      .post('/api/testimonials')
      .set('Content-Type', 'text/plain')
      .send('plain text')
      .expect(415);

    await userA
      .put('/api/testimonials/1')
      .set('Content-Type', 'text/plain')
      .send('plain text')
      .expect(415);
  });

  test('TI-02: Unauthenticated write attempts are rejected with 401', async () => {
    await request(app)
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'overall',
        headline: 'Unauthorized attempt',
        message: 'Should fail because no session cookie is attached.'
      })
      .expect(401);

    await request(app).get('/api/testimonials/mine').expect(401);
  });

  test('TI-03: Persists testimonial in PostgreSQL and exposes public listing', async () => {
    const res = await userA
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'workout_generator',
        headline: 'Personalized routines saved me hours',
        message: 'Every week the generated exercises matched my recovery and equipment.',
        roleOrGoal: 'Strength Building',
        transformationHighlight: '16-week streak'
      })
      .expect(201);

    createdId = res.body.testimonial.id;
    expect(createdId).toBeGreaterThan(0);
    expect(res.body.testimonial.authorName).toBe('Testimonial User A');

    const publicRes = await request(app).get('/api/testimonials').expect(200);
    const found = publicRes.body.testimonials.find(t => t.id === createdId);
    expect(found).toBeDefined();
    expect(found.isOwner).toBe(false);
    expect(found.user_id).toBeUndefined();
  });

  test('TI-04: Enforces user ownership for update and delete', async () => {
    await userB
      .put(`/api/testimonials/${createdId}`)
      .send({
        rating: 1,
        category: 'overall',
        headline: 'Unauthorized edit',
        message: 'User B must not be able to alter User A testimonial.'
      })
      .expect(403);

    await userB.delete(`/api/testimonials/${createdId}`).expect(403);

    const updated = await userA
      .put(`/api/testimonials/${createdId}`)
      .send({
        rating: 4,
        category: 'weight_logger',
        headline: 'Updated progress story',
        message: 'Combining workout plans and weight tracking made results obvious.',
        roleOrGoal: 'Body Recomposition',
        transformationHighlight: '-5 kg in 8 weeks'
      })
      .expect(200);

    expect(updated.body.testimonial.rating).toBe(4);
    expect(updated.body.testimonial.category).toBe('weight_logger');
  });

  test('TI-05: Helpful vote toggle is persisted atomically in PostgreSQL', async () => {
    const vote1 = await userB
      .post(`/api/testimonials/${createdId}/helpful`)
      .send({})
      .expect(200);
    expect(vote1.body.helpfulCount).toBe(1);
    expect(vote1.body.viewerHasVotedHelpful).toBe(true);

    const vote2 = await userB
      .post(`/api/testimonials/${createdId}/helpful`)
      .send({})
      .expect(200);
    expect(vote2.body.helpfulCount).toBe(0);
    expect(vote2.body.viewerHasVotedHelpful).toBe(false);
  });

  test('TI-06: Owner can delete their testimonial', async () => {
    await userA.delete(`/api/testimonials/${createdId}`).expect(200);

    const mine = await userA.get('/api/testimonials/mine').expect(200);
    expect(mine.body.testimonials.find(t => t.id === createdId)).toBeUndefined();
  });
});
