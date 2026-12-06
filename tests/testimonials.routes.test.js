const express = require('express');
const session = require('express-session');
const request = require('supertest');
const { createTestimonialRoutes } = require('../Backend/testimonialRoutes');

function createMockPool() {
  const users = new Map([
    [1, { id: 1, name: 'Pavneet Singh' }],
    [2, { id: 2, name: 'Alex Rivera' }]
  ]);

  let nextId = 1;
  const testimonials = [];
  const helpfulVotes = new Set(); // `${testimonialId}:${userId}`

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (
      normalized === 'BEGIN' ||
      normalized === 'COMMIT' ||
      normalized === 'ROLLBACK'
    ) {
      return { rows: [] };
    }

    if (normalized.startsWith('SELECT name FROM users WHERE id = $1')) {
      const user = users.get(Number(params[0]));
      return { rows: user ? [{ name: user.name }] : [] };
    }

    if (normalized.startsWith('INSERT INTO testimonials')) {
      const [
        userId,
        headline,
        rating,
        category,
        roleOrGoal,
        transformationHighlight,
        message
      ] = params;

      const now = new Date(Date.now() + nextId * 1000).toISOString();
      const row = {
        id: nextId++,
        user_id: Number(userId),
        headline,
        rating: Number(rating),
        category,
        role_or_goal: roleOrGoal,
        transformation_highlight: transformationHighlight,
        message,
        helpful_count: 0,
        is_featured: false,
        created_at: now,
        updated_at: now
      };
      testimonials.push(row);
      return { rows: [row] };
    }

    if (normalized.startsWith('SELECT id, user_id FROM testimonials WHERE id = $1')) {
      const found = testimonials.find(t => t.id === Number(params[0]));
      return { rows: found ? [{ id: found.id, user_id: found.user_id }] : [] };
    }

    if (normalized.startsWith('SELECT id, helpful_count FROM testimonials WHERE id = $1')) {
      const found = testimonials.find(t => t.id === Number(params[0]));
      return {
        rows: found ? [{ id: found.id, helpful_count: found.helpful_count }] : []
      };
    }

    if (normalized.startsWith('UPDATE testimonials SET headline = $1')) {
      const [
        headline,
        rating,
        category,
        roleOrGoal,
        transformationHighlight,
        message,
        id,
        userId
      ] = params;
      const found = testimonials.find(
        t => t.id === Number(id) && t.user_id === Number(userId)
      );
      if (found) {
        found.headline = headline;
        found.rating = Number(rating);
        found.category = category;
        found.role_or_goal = roleOrGoal;
        found.transformation_highlight = transformationHighlight;
        found.message = message;
        found.updated_at = new Date().toISOString();
      }
      return { rows: [] };
    }

    if (normalized.startsWith('DELETE FROM testimonials WHERE id = $1 AND user_id = $2')) {
      const idx = testimonials.findIndex(
        t => t.id === Number(params[0]) && t.user_id === Number(params[1])
      );
      if (idx !== -1) testimonials.splice(idx, 1);
      return { rows: [] };
    }

    if (normalized.startsWith('DELETE FROM testimonial_helpful_votes')) {
      const key = `${params[0]}:${params[1]}`;
      if (helpfulVotes.has(key)) {
        helpfulVotes.delete(key);
        return { rows: [{ testimonial_id: Number(params[0]) }] };
      }
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO testimonial_helpful_votes')) {
      helpfulVotes.add(`${params[0]}:${params[1]}`);
      return { rows: [] };
    }

    if (normalized.startsWith('UPDATE testimonials SET helpful_count = GREATEST')) {
      const found = testimonials.find(t => t.id === Number(params[0]));
      if (found) found.helpful_count = Math.max(0, found.helpful_count - 1);
      return { rows: [{ helpful_count: found ? found.helpful_count : 0 }] };
    }

    if (normalized.startsWith('UPDATE testimonials SET helpful_count = helpful_count + 1')) {
      const found = testimonials.find(t => t.id === Number(params[0]));
      if (found) found.helpful_count += 1;
      return { rows: [{ helpful_count: found ? found.helpful_count : 0 }] };
    }

    if (normalized === 'SELECT rating, category FROM testimonials') {
      return {
        rows: testimonials.map(t => ({ rating: t.rating, category: t.category }))
      };
    }

    if (normalized.startsWith('SELECT COUNT(*)::int AS total FROM testimonials')) {
      const filtered = applyFilters(normalized, params, 0);
      return { rows: [{ total: filtered.length }] };
    }

    if (normalized.startsWith('SELECT t.id, t.user_id, u.name AS author_name')) {
      const viewerId = params[0];

      if (normalized.includes('WHERE t.id = $2')) {
        const found = testimonials.find(t => t.id === Number(params[1]));
        return {
          rows: found ? [enrich(found, viewerId)] : []
        };
      }

      if (normalized.includes('WHERE t.user_id = $1')) {
        const mine = testimonials
          .filter(t => t.user_id === Number(viewerId))
          .sort((a, b) => b.id - a.id)
          .map(t => enrich(t, viewerId));
        return { rows: mine };
      }

      if (normalized.includes('ORDER BY t.is_featured DESC, t.rating DESC')) {
        const featured = [...testimonials]
          .sort((a, b) => b.rating - a.rating || b.helpful_count - a.helpful_count || b.id - a.id)
          .slice(0, 6)
          .map(t => enrich(t, viewerId));
        return { rows: featured };
      }

      // Main listing query
      const filtered = applyFilters(normalized, params.slice(1, -2), 1);
      let sorted = [...filtered];
      if (normalized.includes('ORDER BY t.rating DESC')) {
        sorted.sort((a, b) => b.rating - a.rating || b.helpful_count - a.helpful_count || b.id - a.id);
      } else if (normalized.includes('ORDER BY t.helpful_count DESC')) {
        sorted.sort((a, b) => b.helpful_count - a.helpful_count || b.rating - a.rating || b.id - a.id);
      } else {
        sorted.sort((a, b) => b.id - a.id);
      }

      const limit = Number(params[params.length - 2]);
      const offset = Number(params[params.length - 1]);
      return {
        rows: sorted.slice(offset, offset + limit).map(t => enrich(t, viewerId))
      };
    }

    throw new Error(`Unhandled mock SQL: ${normalized}`);
  }

  function applyFilters(normalized, filterParams, offsetShift) {
    let result = [...testimonials];
    const whereMatch = normalized.match(/WHERE (.+?)(?: ORDER BY|$)/);
    if (!whereMatch) return result;

    const whereText = whereMatch[1];
    const clauses = whereText.split(' AND ');

    for (const clause of clauses) {
      const idxMatch = clause.match(/\$(\d+)/);
      if (!idxMatch) continue;
      const paramIndex = Number(idxMatch[1]) - 1 - offsetShift;
      const val = filterParams[paramIndex];

      if (clause.includes('t.category =')) {
        result = result.filter(t => t.category === val);
      } else if (clause.includes('t.rating =')) {
        result = result.filter(t => t.rating === Number(val));
      } else if (clause.includes('t.user_id =')) {
        result = result.filter(t => t.user_id === Number(val));
      } else if (clause.includes('ILIKE')) {
        const needle = String(val).replace(/%/g, '').toLowerCase();
        result = result.filter(t => {
          const author = (users.get(t.user_id)?.name || '').toLowerCase();
          return (
            t.headline.toLowerCase().includes(needle) ||
            t.message.toLowerCase().includes(needle) ||
            author.includes(needle) ||
            t.role_or_goal.toLowerCase().includes(needle) ||
            t.transformation_highlight.toLowerCase().includes(needle)
          );
        });
      }
    }
    return result;
  }

  function enrich(t, viewerId) {
    return {
      ...t,
      author_name: users.get(t.user_id)?.name || 'Unknown',
      viewer_voted:
        viewerId !== null && viewerId !== undefined
          ? helpfulVotes.has(`${t.id}:${viewerId}`)
          : false
    };
  }

  return {
    query,
    async connect() {
      return {
        query,
        release() {}
      };
    }
  };
}

function buildTestApp(pool) {
  const app = express();
  app.use(express.json());
  app.use(
    session({
      secret: 'unit-route-test-secret-32-characters-long',
      resave: false,
      saveUninitialized: false
    })
  );

  app.post('/test-login', (req, res) => {
    req.session.userId = req.body.userId;
    req.session.save(() => res.json({ ok: true }));
  });

  app.use('/api/testimonials', createTestimonialRoutes(pool));
  app.use((err, _req, res, _next) => {
    res.status(500).json({ message: err.message });
  });

  return app;
}

describe('Testimonials API Routes (Mock Pool)', () => {
  let pool;
  let app;
  let agentA;
  let agentB;

  beforeEach(async () => {
    pool = createMockPool();
    app = buildTestApp(pool);
    agentA = request.agent(app);
    agentB = request.agent(app);

    await agentA.post('/test-login').send({ userId: 1 }).expect(200);
    await agentB.post('/test-login').send({ userId: 2 }).expect(200);
  });

  test('TR-01: Anonymous user can read empty testimonials and stats', async () => {
    const res = await request(app).get('/api/testimonials').expect(200);
    expect(res.body.testimonials).toEqual([]);
    expect(res.body.stats.totalCount).toBe(0);
    expect(res.body.pagination.hasMore).toBe(false);
  });

  test('TR-02: Unauthenticated write and /mine requests return 401', async () => {
    await request(app)
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'overall',
        headline: 'Great app',
        message: 'This helped me stay consistent for weeks.'
      })
      .expect(401);

    await request(app).get('/api/testimonials/mine').expect(401);
    await request(app).get('/api/testimonials?mine=true').expect(401);
    await request(app).post('/api/testimonials/1/helpful').send({}).expect(401);
    await request(app).delete('/api/testimonials/1').expect(401);
  });

  test('TR-03: Authenticated user creates, views, updates, and deletes own testimonial', async () => {
    const createRes = await agentA
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'workout_generator',
        headline: 'Zero guesswork at the gym',
        message: 'The generated routine gave me clear sets and reps from day one.',
        roleOrGoal: 'Muscle Gain',
        transformationHighlight: '12-week streak'
      })
      .expect(201);

    const created = createRes.body.testimonial;
    expect(created.authorName).toBe('Pavneet Singh');
    expect(created.isOwner).toBe(true);
    expect(created.categoryLabel).toBe('Workout Generator');

    const mineRes = await agentA.get('/api/testimonials/mine').expect(200);
    expect(mineRes.body.testimonials).toHaveLength(1);

    const updateRes = await agentA
      .put(`/api/testimonials/${created.id}`)
      .send({
        rating: 4,
        category: 'workout_logger',
        headline: 'Updated headline after 3 months',
        message: 'Still using CoreNest every week and tracking progressive overload cleanly.',
        roleOrGoal: 'Strength',
        transformationHighlight: '+15 kg bench'
      })
      .expect(200);

    expect(updateRes.body.testimonial.rating).toBe(4);
    expect(updateRes.body.testimonial.category).toBe('workout_logger');

    await agentA.delete(`/api/testimonials/${created.id}`).expect(200);

    const afterDelete = await request(app).get('/api/testimonials').expect(200);
    expect(afterDelete.body.testimonials).toHaveLength(0);
  });

  test('TR-04: Enforces ownership on update and delete (403) and returns 404 for missing', async () => {
    const createRes = await agentA
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'weight_logger',
        headline: 'Clear weekly trend line',
        message: 'Seeing the trend kept me calm through normal daily fluctuations.'
      })
      .expect(201);

    const id = createRes.body.testimonial.id;

    await agentB
      .put(`/api/testimonials/${id}`)
      .send({
        rating: 1,
        category: 'overall',
        headline: 'Hijacked',
        message: 'Trying to overwrite another user testimonial.'
      })
      .expect(403);

    await agentB.delete(`/api/testimonials/${id}`).expect(403);

    await agentA.delete('/api/testimonials/9999').expect(404);
    await agentA.delete('/api/testimonials/not-an-id').expect(400);
  });

  test('TR-05: Toggles helpful votes per user without duplicate counting', async () => {
    const { body } = await agentA
      .post('/api/testimonials')
      .send({
        rating: 5,
        category: 'nutrition',
        headline: 'Balanced nutrition guidance',
        message: 'The nutrition tips paired cleanly with my training schedule.'
      })
      .expect(201);

    const id = body.testimonial.id;

    const firstVote = await agentB
      .post(`/api/testimonials/${id}/helpful`)
      .send({})
      .expect(200);
    expect(firstVote.body).toEqual({
      id,
      helpfulCount: 1,
      viewerHasVotedHelpful: true
    });

    const secondVoteBySameUser = await agentB
      .post(`/api/testimonials/${id}/helpful`)
      .send({})
      .expect(200);
    expect(secondVoteBySameUser.body).toEqual({
      id,
      helpfulCount: 0,
      viewerHasVotedHelpful: false
    });

    await agentB.post(`/api/testimonials/${id}/helpful`).send({}).expect(200);
    const voteByUserA = await agentA
      .post(`/api/testimonials/${id}/helpful`)
      .send({})
      .expect(200);
    expect(voteByUserA.body.helpfulCount).toBe(2);

    await agentA.post('/api/testimonials/9999/helpful').send({}).expect(404);
  });

  test('TR-06: Filters by category, rating, search, and sorts accurately', async () => {
    await agentA.post('/api/testimonials').send({
      rating: 5,
      category: 'workout_generator',
      headline: 'Home workouts that actually work',
      message: 'No gym required and still saw huge endurance improvements.'
    }).expect(201);

    await agentB.post('/api/testimonials').send({
      rating: 3,
      category: 'weight_logger',
      headline: 'Helpful weight chart',
      message: 'Simple daily weigh-in log with clear statistics.'
    }).expect(201);

    const byCategory = await request(app)
      .get('/api/testimonials?category=weight_logger')
      .expect(200);
    expect(byCategory.body.testimonials).toHaveLength(1);
    expect(byCategory.body.testimonials[0].authorName).toBe('Alex Rivera');
    expect(byCategory.body.stats.totalCount).toBe(2);

    const bySearch = await request(app)
      .get('/api/testimonials?search=endurance')
      .expect(200);
    expect(bySearch.body.testimonials).toHaveLength(1);
    expect(bySearch.body.testimonials[0].category).toBe('workout_generator');

    const byRating = await request(app)
      .get('/api/testimonials?rating=3')
      .expect(200);
    expect(byRating.body.testimonials).toHaveLength(1);

    const featured = await request(app)
      .get('/api/testimonials/featured')
      .expect(200);
    expect(featured.body.testimonials[0].rating).toBe(5);
  });

  test('TR-07: Rejects invalid payloads with 400', async () => {
    const res = await agentA
      .post('/api/testimonials')
      .send({
        rating: 10,
        category: 'overall',
        headline: 'Hi',
        message: 'Short'
      })
      .expect(400);

    expect(res.body.message).toBeTruthy();
  });
});
