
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
const emailA = `weight-a-${runId}@example.com`;
const emailB = `weight-b-${runId}@example.com`;
const password = 'TestPassword123!';

const endpoint = '/api/weights';

const validEntry = {
    weight: 70,
    date: '2025-12-01'
};

beforeAll(async () => {
    const databaseUrl = process.env.TEST_DATABASE_URL;

    if (!databaseUrl) {
        throw new Error('TEST_DATABASE_URL is missing');
    }

    if (new URL(databaseUrl).pathname !== '/corenest_test') {
        throw new Error('Tests must use corenest_test');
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
        secret: 'weight-logger-testing-secret-at-least-32-chars'
    });

    userA = request.agent(app);
    userB = request.agent(app);

    for (const [agent, email] of [
        [userA, emailA],
        [userB, emailB]
    ]) {
        await agent.post('/api/register').send({
            name: 'Weight Test User',
            email,
            password,
            confirmPassword: password
        }).expect(201);

        await agent.post('/api/login').send({
            email,
            password
        }).expect(200);
    }

    userAId = (await userA.get('/api/me').expect(200)).body.id;
    userBId = (await userB.get('/api/me').expect(200)).body.id;
});

beforeEach(async () => {
    await pool.query(
        'DELETE FROM weight_logs WHERE user_id IN ($1, $2)',
        [userAId, userBId]
    );
});

afterAll(async () => {
    if (!pool) return;

    try {
        await pool.query(`
            DELETE FROM session
            WHERE sess->>'userId' IN (
                SELECT id::text FROM users
                WHERE email IN ($1, $2)
            )
        `, [emailA, emailB]);

        await pool.query(
            'DELETE FROM users WHERE email IN ($1, $2)',
            [emailA, emailB]
        );
    } finally {
        await pool.end();
    }
});

describe('Weight Logger Authentication', () => {

    test('WLI-01: Reject anonymous GET', async () => {
        await request(app).get(endpoint).expect(401);
    });

    test('WLI-02: Reject anonymous POST', async () => {
        await request(app)
            .post(endpoint)
            .send(validEntry)
            .expect(401);
    });

    test('WLI-03: Reject anonymous PUT', async () => {
        await request(app)
            .put(`${endpoint}/1`)
            .send(validEntry)
            .expect(401);
    });

    test('WLI-04: Reject anonymous DELETE', async () => {
        await request(app)
            .delete(`${endpoint}/1`)
            .expect(401);
    });
});

describe('Weight Logger CRUD', () => {

    test('WLI-05: Save valid weight entry', async () => {
        const res = await userA
            .post(endpoint)
            .send(validEntry)
            .expect(200);

        expect(res.body.entry.weight).toBe(70);
        expect(res.body.entry.date).toBe(validEntry.date);
        expect(res.body.entry.id).toBeDefined();
    });

    test('WLI-06: Retrieve saved weight', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        const res = await userA.get(endpoint).expect(200);

        expect(res.body.entries).toHaveLength(1);
        expect(res.body.entries[0].weight).toBe(70);
    });

    test('WLI-07: Return empty weight history', async () => {
        const res = await userA.get(endpoint).expect(200);

        expect(res.body.entries).toEqual([]);
        expect(res.body.statistics.totalEntries).toBe(0);
    });

    test('WLI-08: Update same-day weight without duplication', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userA.post(endpoint)
            .send({ ...validEntry, weight: 69 })
            .expect(200);

        const res = await userA.get(endpoint).expect(200);

        expect(res.body.entries).toHaveLength(1);
        expect(res.body.entries[0].weight).toBe(69);
    });

    test('WLI-09: Edit existing weight entry', async () => {
        const created = await userA.post(endpoint)
            .send(validEntry).expect(200);

        const id = created.body.entry.id;

        const updated = await userA
            .put(`${endpoint}/${id}`)
            .send({ ...validEntry, weight: 68.5 })
            .expect(200);

        expect(updated.body.entry.weight).toBe(68.5);
    });

    test('WLI-10: Delete existing weight entry', async () => {
        const created = await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userA
            .delete(`${endpoint}/${created.body.entry.id}`)
            .expect(200);

        const res = await userA.get(endpoint).expect(200);

        expect(res.body.entries).toHaveLength(0);
    });

    test('WLI-11: Persist weight in PostgreSQL', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        const { rows } = await pool.query(
            'SELECT weight_kg FROM weight_logs WHERE user_id = $1',
            [userAId]
        );

        expect(rows).toHaveLength(1);
        expect(Number(rows[0].weight_kg)).toBe(70);
    });

    test('WLI-12: Reject duplicate date during edit', async () => {
        const first = await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userA.post(endpoint).send({
            weight: 69,
            date: '2025-12-02'
        }).expect(200);

        await userA
            .put(`${endpoint}/${first.body.entry.id}`)
            .send({
                weight: 68,
                date: '2025-12-02'
            })
            .expect(409);
    });
});

describe('Weight Logger Input Validation', () => {

    test.each([
        ['WLI-13', -10],
        ['WLI-14', 0],
        ['WLI-15', 24],
        ['WLI-16', 351],
        ['WLI-17', 'invalid']
    ])('%s: Reject invalid weight %p', async (id, weight) => {
        await userA.post(endpoint)
            .send({ ...validEntry, weight })
            .expect(400);
    });

    test('WLI-18: Accept minimum valid weight', async () => {
        await userA.post(endpoint)
            .send({ ...validEntry, weight: 25 })
            .expect(200);
    });

    test('WLI-19: Accept maximum valid weight', async () => {
        await userA.post(endpoint)
            .send({ ...validEntry, weight: 350 })
            .expect(200);
    });

    test('WLI-20: Reject invalid date', async () => {
        await userA.post(endpoint)
            .send({ ...validEntry, date: 'invalid-date' })
            .expect(400);
    });

    test('WLI-21: Reject invalid update ID', async () => {
        await userA.put(`${endpoint}/abc`)
            .send(validEntry)
            .expect(400);
    });

    test('WLI-22: Reject invalid delete ID', async () => {
        await userA.delete(`${endpoint}/0`)
            .expect(400);
    });

    test('WLI-23: Reject invalid weight during edit', async () => {
        const created = await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userA.put(`${endpoint}/${created.body.entry.id}`)
            .send({ ...validEntry, weight: -5 })
            .expect(400);
    });
});

describe('Weight Logger Statistics', () => {

    test('WLI-24: Calculate complete progress statistics', async () => {
        const entries = [
            { weight: 70, date: '2025-12-01' },
            { weight: 68, date: '2025-12-02' },
            { weight: 69, date: '2025-12-03' }
        ];

        for (const entry of entries) {
            await userA.post(endpoint)
                .send(entry).expect(200);
        }

        const res = await userA.get(endpoint).expect(200);

        expect(res.body.statistics).toEqual({
            startingWeight: 70,
            currentWeight: 69,
            lowestWeight: 68,
            highestWeight: 70,
            averageWeight: 69,
            totalChange: -1,
            percentageChange: -1.43,
            totalEntries: 3
        });
    });

    test('WLI-25: Return entries in chronological order', async () => {
        await userA.post(endpoint).send({
            weight: 68,
            date: '2025-12-03'
        }).expect(200);

        await userA.post(endpoint).send({
            weight: 70,
            date: '2025-12-01'
        }).expect(200);

        const res = await userA.get(endpoint).expect(200);

        expect(res.body.entries.map(e => e.date)).toEqual([
            '2025-12-01',
            '2025-12-03'
        ]);
    });
});

describe('Weight Logger User Isolation', () => {

    test('WLI-26: User B cannot view User A entries', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        const res = await userB.get(endpoint).expect(200);

        expect(res.body.entries).toHaveLength(0);
    });

    test('WLI-27: User B cannot modify User A entry', async () => {
        const created = await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userB.put(`${endpoint}/${created.body.entry.id}`)
            .send({ ...validEntry, weight: 80 })
            .expect(404);
    });

    test('WLI-28: User B cannot delete User A entry', async () => {
        const created = await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userB.delete(`${endpoint}/${created.body.entry.id}`)
            .expect(404);
    });

    test('WLI-29: Different users can log on the same date', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        await userB.post(endpoint)
            .send({ ...validEntry, weight: 80 })
            .expect(200);

        const a = await userA.get(endpoint).expect(200);
        const b = await userB.get(endpoint).expect(200);

        expect(a.body.entries[0].weight).toBe(70);
        expect(b.body.entries[0].weight).toBe(80);
    });
});

describe('Weight Logger Database Constraints', () => {

    test('WLI-30: Database rejects weight below minimum', async () => {
        await expect(pool.query(`
            INSERT INTO weight_logs
            (user_id, weight_kg, log_date)
            VALUES ($1, 10, '2025-12-01')
        `, [userAId])).rejects.toMatchObject({
            code: '23514'
        });
    });

    test('WLI-31: Database rejects weight above maximum', async () => {
        await expect(pool.query(`
            INSERT INTO weight_logs
            (user_id, weight_kg, log_date)
            VALUES ($1, 400, '2025-12-01')
        `, [userAId])).rejects.toMatchObject({
            code: '23514'
        });
    });

    test('WLI-32: Database rejects duplicate daily entries', async () => {
        await userA.post(endpoint)
            .send(validEntry).expect(200);

        await expect(pool.query(`
            INSERT INTO weight_logs
            (user_id, weight_kg, log_date)
            VALUES ($1, 75, $2)
        `, [userAId, validEntry.date])).rejects.toMatchObject({
            code: '23505'
        });
    });
});
