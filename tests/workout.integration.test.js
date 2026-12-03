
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

const emailA = `workout-a-${runId}@example.com`;
const emailB = `workout-b-${runId}@example.com`;

const password = 'TestPassword123!';

const validInput = {
    height: 175,
    weight: 70,
    experience: 'beginner',
    break: 'no',
    location: 'gym',
    gender: 'male'
};

// ======================================
// Test Database Setup
// ======================================

beforeAll(async () => {

    const databaseUrl = process.env.TEST_DATABASE_URL;

    if (!databaseUrl) {
        throw new Error('TEST_DATABASE_URL is missing');
    }

    // Prevent accidental testing on production database
    if (new URL(databaseUrl).pathname !== '/corenest_test') {
        throw new Error(
            'Integration tests must use corenest_test'
        );
    }

    pool = new Pool({
        connectionString: databaseUrl
    });

    const schema = fs.readFileSync(
        path.join(__dirname, '../Database/schema.sql'),
        'utf8'
    );

    await pool.query(schema);

    app = createApp({
        pool,
        secret: 'workout-test-secret-at-least-32-characters'
    });

    userA = request.agent(app);
    userB = request.agent(app);

    // Register User A
    await userA.post('/api/register').send({
        name: 'Workout Test User A',
        email: emailA,
        password,
        confirmPassword: password
    }).expect(201);

    // Register User B
    await userB.post('/api/register').send({
        name: 'Workout Test User B',
        email: emailB,
        password,
        confirmPassword: password
    }).expect(201);

    // Login both users
    await userA.post('/api/login').send({
        email: emailA,
        password
    }).expect(200);

    await userB.post('/api/login').send({
        email: emailB,
        password
    }).expect(200);

    const profileA = await userA.get('/api/me').expect(200);
    const profileB = await userB.get('/api/me').expect(200);

    userAId = profileA.body.id;
    userBId = profileB.body.id;

});

// ======================================
// Test Isolation
// ======================================

beforeEach(async () => {

    // Remove recommendations belonging only
    // to the two temporary test users.

    await pool.query(
        `DELETE FROM workout_recommendations
         WHERE user_id IN ($1, $2)`,
        [userAId, userBId]
    );

});

// ======================================
// Cleanup
// ======================================

afterAll(async () => {

    if (!pool) return;

    try {

        // Remove sessions belonging to test users
        await pool.query(
            `DELETE FROM session
             WHERE sess->>'userId' IN (
                 SELECT id::text FROM users
                 WHERE email IN ($1, $2)
             )`,
            [emailA, emailB]
        );

        // Foreign key cascade removes recommendations
        await pool.query(
            `DELETE FROM users
             WHERE email IN ($1, $2)`,
            [emailA, emailB]
        );

    } finally {

        await pool.end();

    }

});

// ======================================
// Helper: Count Saved Recommendations
// ======================================

async function countRecommendations(userId) {

    const result = await pool.query(
        `SELECT COUNT(*) AS total
         FROM workout_recommendations
         WHERE user_id = $1`,
        [userId]
    );

    return Number(result.rows[0].total);

}

// ======================================
// 1. Authentication and Access Control
// ======================================

describe('Workout API Authentication', () => {

    test('WI-01: Anonymous user cannot generate workout', async () => {

        await request(app)
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(401);

        expect(await countRecommendations(userAId)).toBe(0);
        expect(await countRecommendations(userBId)).toBe(0);

    });

    test('WI-02: Anonymous user cannot access latest recommendation', async () => {

        await request(app)
            .get('/api/workouts/latest')
            .expect(401);

    });

    test('WI-03: Anonymous user cannot access workout history', async () => {

        await request(app)
            .get('/api/workouts/history')
            .expect(401);

    });

});

// ======================================
// 2. Workout Generation and Persistence
// ======================================

describe('Workout Generation and Persistence', () => {

    test('WI-04: Valid submission generates workout', async () => {

        const response = await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        expect(response.body.bmi).toBe(22.86);

        expect(response.body.category)
            .toBe('Normal weight');

        expect(response.body.workout.daysPerWeek)
            .toBe(2);

        expect(response.body.id).toBeDefined();

    });

    test('WI-05: Recommendation is saved in PostgreSQL', async () => {

        const response = await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const result = await pool.query(
            `SELECT * FROM workout_recommendations
             WHERE id = $1`,
            [response.body.id]
        );

        expect(result.rows).toHaveLength(1);

        const saved = result.rows[0];

        expect(saved.user_id).toBe(userAId);
        expect(Number(saved.height_cm)).toBe(175);
        expect(Number(saved.weight_kg)).toBe(70);
        expect(Number(saved.bmi)).toBe(22.86);
        expect(saved.bmi_category).toBe('Normal weight');
        expect(saved.experience).toBe('beginner');
        expect(saved.recent_break).toBe(false);
        expect(saved.workout_location).toBe('gym');
        expect(saved.gender).toBe('male');

        expect(saved.workout_plan)
            .toEqual(response.body.workout);

    });

    test('WI-06: Valid submission creates exactly one record', async () => {

        const before = await countRecommendations(userAId);

        await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const after = await countRecommendations(userAId);

        expect(after).toBe(before + 1);

    });

    test('WI-07: Decimal measurements are saved correctly', async () => {

        const response = await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                height: 175.5,
                weight: 70.5
            })
            .expect(201);

        expect(response.body.bmi).toBe(22.89);

        const result = await pool.query(
            `SELECT height_cm, weight_kg
             FROM workout_recommendations
             WHERE id = $1`,
            [response.body.id]
        );

        expect(Number(result.rows[0].height_cm))
            .toBe(175.5);

        expect(Number(result.rows[0].weight_kg))
            .toBe(70.5);

    });

});

// ======================================
// 3. Invalid Input and Side Effects
// ======================================

describe('Workout API Input Validation', () => {

    test.each([
        ['WI-08', { height: -175 }],
        ['WI-09', { weight: -70 }],
        ['WI-10', { height: 0 }],
        ['WI-11', { weight: 0 }],
        ['WI-12', { height: 'abc' }],
        ['WI-13', { weight: '70' }],
        ['WI-14', { experience: 'invalid' }],
        ['WI-15', { break: 'maybe' }],
        ['WI-16', { location: 'invalid' }],
        ['WI-17', { gender: 'invalid' }],
        ['WI-18', { height: 300 }],
        ['WI-19', { weight: 500 }]
    ])('%s: Rejects invalid input without saving', async (id, patch) => {

        const before = await countRecommendations(userAId);

        await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                ...patch
            })
            .expect(400);

        const after = await countRecommendations(userAId);

        expect(after).toBe(before);

    });

    test.each([
        'height',
        'weight',
        'experience',
        'break',
        'location',
        'gender'
    ])('WI-20: Rejects missing field %s', async field => {

        const input = { ...validInput };

        delete input[field];

        await userA
            .post('/api/workouts/generate')
            .send(input)
            .expect(400);

        expect(await countRecommendations(userAId))
            .toBe(0);

    });

    test('WI-21: Rejects empty submission', async () => {

        await userA
            .post('/api/workouts/generate')
            .send({})
            .expect(400);

        expect(await countRecommendations(userAId))
            .toBe(0);

    });

    test('WI-22: Invalid submission does not alter existing recommendation', async () => {

        const valid = await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const before = await pool.query(
            `SELECT * FROM workout_recommendations
             WHERE id = $1`,
            [valid.body.id]
        );

        await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                weight: -100
            })
            .expect(400);

        const after = await pool.query(
            `SELECT * FROM workout_recommendations
             WHERE id = $1`,
            [valid.body.id]
        );

        expect(after.rows[0]).toEqual(before.rows[0]);

        expect(await countRecommendations(userAId))
            .toBe(1);

    });

});

// ======================================
// 4. Latest Recommendation and History
// ======================================

describe('Workout Recommendation Retrieval', () => {

    test('WI-23: New user has no latest recommendation', async () => {

        await userA
            .get('/api/workouts/latest')
            .expect(404);

    });

    test('WI-24: New user has empty workout history', async () => {

        const response = await userA
            .get('/api/workouts/history')
            .expect(200);

        expect(response.body).toEqual([]);

    });

    test('WI-25: Latest endpoint returns most recent recommendation', async () => {

        await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const latest = await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                weight: 80
            })
            .expect(201);

        const response = await userA
            .get('/api/workouts/latest')
            .expect(200);

        expect(response.body.id).toBe(latest.body.id);

        expect(Number(response.body.weight_kg))
            .toBe(80);

    });

    test('WI-26: History returns recommendations newest first', async () => {

        const first = await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const second = await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                weight: 80
            })
            .expect(201);

        const response = await userA
            .get('/api/workouts/history')
            .expect(200);

        expect(response.body).toHaveLength(2);

        expect(response.body.map(row => row.id))
            .toEqual([
                second.body.id,
                first.body.id
            ]);

    });

});

// ======================================
// 5. User Data Isolation
// ======================================

describe('Workout User Data Isolation', () => {

    test('WI-27: User B cannot retrieve User A latest recommendation', async () => {

        await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        await userB
            .get('/api/workouts/latest')
            .expect(404);

    });

    test('WI-28: User B cannot see User A workout history', async () => {

        await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        const response = await userB
            .get('/api/workouts/history')
            .expect(200);

        expect(response.body).toEqual([]);

    });

    test('WI-29: Both users receive only their own records', async () => {

        await userA
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(201);

        await userB
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                weight: 90
            })
            .expect(201);

        const historyA = await userA
            .get('/api/workouts/history')
            .expect(200);

        const historyB = await userB
            .get('/api/workouts/history')
            .expect(200);

        expect(historyA.body).toHaveLength(1);
        expect(historyB.body).toHaveLength(1);

        expect(historyA.body[0].user_id)
            .toBe(userAId);

        expect(historyB.body[0].user_id)
            .toBe(userBId);

        expect(Number(historyA.body[0].weight_kg))
            .toBe(70);

        expect(Number(historyB.body[0].weight_kg))
            .toBe(90);

    });

    test('WI-30: Forged user ID cannot change record ownership', async () => {

        const response = await userA
            .post('/api/workouts/generate')
            .send({
                ...validInput,
                user_id: userBId,
                userId: userBId
            })
            .expect(201);

        const result = await pool.query(
            `SELECT user_id
             FROM workout_recommendations
             WHERE id = $1`,
            [response.body.id]
        );

        expect(result.rows[0].user_id)
            .toBe(userAId);

        expect(await countRecommendations(userBId))
            .toBe(0);

    });

});

// ======================================
// 6. Session Security
// ======================================

describe('Workout Session Security', () => {

    test('WI-31: User cannot generate workout after logout', async () => {

        const agent = request.agent(app);

        await agent
            .post('/api/login')
            .send({
                email: emailA,
                password
            })
            .expect(200);

        await agent
            .post('/api/logout')
            .send({})
            .expect(200);

        await agent
            .post('/api/workouts/generate')
            .send(validInput)
            .expect(401);

        expect(await countRecommendations(userAId))
            .toBe(0);

    });

    test('WI-32: User cannot retrieve history after logout', async () => {

        const agent = request.agent(app);

        await agent
            .post('/api/login')
            .send({
                email: emailA,
                password
            })
            .expect(200);

        await agent
            .post('/api/logout')
            .send({})
            .expect(200);

        await agent
            .get('/api/workouts/history')
            .expect(401);

        await agent
            .get('/api/workouts/latest')
            .expect(401);

    });

});

// ======================================
// 7. Database Constraint Testing
// ======================================

describe('PostgreSQL Database Constraints', () => {

    test('WI-33: Database rejects negative height directly', async () => {

        await expect(
            pool.query(
                `INSERT INTO workout_recommendations (
                    user_id,
                    height_cm,
                    weight_kg,
                    experience,
                    recent_break,
                    workout_location,
                    gender,
                    bmi,
                    bmi_category,
                    recommended_goal,
                    workout_plan
                )
                VALUES (
                    $1, -175, 70, 'beginner',
                    false, 'gym', 'male',
                    22.86, 'Normal weight',
                    'Improve fitness', '{}'::jsonb
                )`,
                [userAId]
            )
        ).rejects.toMatchObject({
            code: '23514'
        });

        expect(await countRecommendations(userAId))
            .toBe(0);

    });

    test('WI-34: Database rejects negative weight directly', async () => {

        await expect(
            pool.query(
                `INSERT INTO workout_recommendations (
                    user_id,
                    height_cm,
                    weight_kg,
                    experience,
                    recent_break,
                    workout_location,
                    gender,
                    bmi,
                    bmi_category,
                    recommended_goal,
                    workout_plan
                )
                VALUES (
                    $1, 175, -70, 'beginner',
                    false, 'gym', 'male',
                    22.86, 'Normal weight',
                    'Improve fitness', '{}'::jsonb
                )`,
                [userAId]
            )
        ).rejects.toMatchObject({
            code: '23514'
        });

        expect(await countRecommendations(userAId))
            .toBe(0);

    });

});

