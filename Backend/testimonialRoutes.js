const express = require('express');
const {
  validateTestimonialInput,
  parsePositiveIntId,
  parseListQuery,
  computeTestimonialStats,
  formatTestimonialRow
} = require('./testimonialService');

function buildBaseSelect(viewerParamIndex) {
  return `
    SELECT
      t.id,
      t.user_id,
      u.name AS author_name,
      t.headline,
      t.rating,
      t.category,
      t.role_or_goal,
      t.transformation_highlight,
      t.message,
      t.helpful_count,
      t.is_featured,
      t.created_at,
      t.updated_at,
      (hv.user_id IS NOT NULL) AS viewer_voted
    FROM testimonials t
    INNER JOIN users u ON u.id = t.user_id
    LEFT JOIN testimonial_helpful_votes hv
      ON hv.testimonial_id = t.id
     AND hv.user_id = $${viewerParamIndex}
  `;
}

function createTestimonialRoutes(pool) {
  const router = express.Router();

  const route = fn => (req, res, next) =>
    Promise.resolve(fn(req, res)).catch(next);

  function requireAuth(req, res, next) {
    if (!req.session?.userId) {
      return res.status(401).json({
        message: 'Please log in first'
      });
    }
    return next();
  }

  // Public: list testimonials with filtering, search, sorting, and community stats
  router.get('/', route(async (req, res) => {
    const viewerId = req.session?.userId || null;
    const filters = parseListQuery(req.query);

    if (filters.mine && !viewerId) {
      return res.status(401).json({
        message: 'Please log in to view your testimonials'
      });
    }

    const params = [viewerId];
    const conditions = [];

    if (filters.category) {
      params.push(filters.category);
      conditions.push(`t.category = $${params.length}`);
    }

    if (filters.rating !== null) {
      params.push(filters.rating);
      conditions.push(`t.rating = $${params.length}`);
    }

    if (filters.mine) {
      params.push(viewerId);
      conditions.push(`t.user_id = $${params.length}`);
    }

    if (filters.search) {
      params.push(`%${filters.search}%`);
      const idx = params.length;
      conditions.push(
        `(t.headline ILIKE $${idx} OR t.message ILIKE $${idx} OR u.name ILIKE $${idx} OR t.role_or_goal ILIKE $${idx} OR t.transformation_highlight ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const listSql = `
      ${buildBaseSelect(1)}
      ${whereClause}
      ORDER BY ${filters.orderBySql}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `;

    const countParams = params.slice(1);
    const countConditions = conditions.map(clause =>
      clause.replace(/\$(\d+)/g, (_, n) => `$${Number(n) - 1}`)
    );
    const countWhere = countConditions.length > 0
      ? `WHERE ${countConditions.join(' AND ')}`
      : '';

    const [listResult, countResult, statsResult] = await Promise.all([
      pool.query(listSql, [...params, filters.limit, filters.offset]),
      pool.query(
        `SELECT COUNT(*)::int AS total FROM testimonials t INNER JOIN users u ON u.id = t.user_id ${countWhere}`,
        countParams
      ),
      pool.query('SELECT rating, category FROM testimonials')
    ]);

    const total = countResult.rows[0]?.total || 0;
    const testimonials = listResult.rows.map(row =>
      formatTestimonialRow(row, viewerId)
    );
    const stats = computeTestimonialStats(statsResult.rows);

    res.json({
      testimonials,
      stats,
      pagination: {
        total,
        limit: filters.limit,
        offset: filters.offset,
        hasMore: filters.offset + testimonials.length < total
      }
    });
  }));

  // Public: top featured and highest-rated testimonials
  router.get('/featured', route(async (req, res) => {
    const viewerId = req.session?.userId || null;
    const { rows } = await pool.query(
      `
      ${buildBaseSelect(1)}
      ORDER BY t.is_featured DESC, t.rating DESC, t.helpful_count DESC, t.created_at DESC, t.id DESC
      LIMIT 6
      `,
      [viewerId]
    );

    res.json({
      testimonials: rows.map(row => formatTestimonialRow(row, viewerId))
    });
  }));

  // Authenticated: current user's testimonials
  router.get('/mine', requireAuth, route(async (req, res) => {
    const viewerId = req.session.userId;
    const { rows } = await pool.query(
      `
      ${buildBaseSelect(1)}
      WHERE t.user_id = $1
      ORDER BY t.created_at DESC, t.id DESC
      `,
      [viewerId]
    );

    res.json({
      testimonials: rows.map(row => formatTestimonialRow(row, viewerId))
    });
  }));

  function handleValidation(req, res) {
    try {
      return validateTestimonialInput(req.body);
    } catch (error) {
      if (error instanceof RangeError) {
        res.status(400).json({ message: error.message });
        return null;
      }
      throw error;
    }
  }

  function handleIdParam(req, res) {
    try {
      return parsePositiveIntId(req.params.id);
    } catch (error) {
      if (error instanceof RangeError) {
        res.status(400).json({ message: error.message });
        return null;
      }
      throw error;
    }
  }

  // Authenticated: create a new testimonial
  router.post('/', requireAuth, route(async (req, res) => {
    const validated = handleValidation(req, res);
    if (!validated) return;

    const userId = req.session.userId;
    const { rows: userRows } = await pool.query(
      'SELECT name FROM users WHERE id = $1',
      [userId]
    );

    if (userRows.length === 0) {
      return res.status(401).json({ message: 'Please log in first' });
    }

    const { rows } = await pool.query(
      `INSERT INTO testimonials (
        user_id,
        headline,
        rating,
        category,
        role_or_goal,
        transformation_highlight,
        message
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        userId,
        validated.headline,
        validated.rating,
        validated.category,
        validated.roleOrGoal,
        validated.transformationHighlight,
        validated.message
      ]
    );

    const created = formatTestimonialRow(
      {
        ...rows[0],
        author_name: userRows[0].name,
        viewer_voted: false
      },
      userId
    );

    return res.status(201).json({ testimonial: created });
  }));

  // Authenticated: update own testimonial
  router.put('/:id', requireAuth, route(async (req, res) => {
    const testimonialId = handleIdParam(req, res);
    if (!testimonialId) return;

    const validated = handleValidation(req, res);
    if (!validated) return;

    const userId = req.session.userId;
    const { rows: existingRows } = await pool.query(
      'SELECT id, user_id FROM testimonials WHERE id = $1',
      [testimonialId]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }

    if (Number(existingRows[0].user_id) !== Number(userId)) {
      return res.status(403).json({
        message: 'You can only edit your own testimonials'
      });
    }

    await pool.query(
      `UPDATE testimonials
       SET headline = $1,
           rating = $2,
           category = $3,
           role_or_goal = $4,
           transformation_highlight = $5,
           message = $6,
           updated_at = NOW()
       WHERE id = $7 AND user_id = $8`,
      [
        validated.headline,
        validated.rating,
        validated.category,
        validated.roleOrGoal,
        validated.transformationHighlight,
        validated.message,
        testimonialId,
        userId
      ]
    );

    const { rows: updatedRows } = await pool.query(
      `
      ${buildBaseSelect(1)}
      WHERE t.id = $2
      `,
      [userId, testimonialId]
    );

    return res.json({
      testimonial: formatTestimonialRow(updatedRows[0], userId)
    });
  }));

  // Authenticated: delete own testimonial
  router.delete('/:id', requireAuth, route(async (req, res) => {
    const testimonialId = handleIdParam(req, res);
    if (!testimonialId) return;

    const userId = req.session.userId;
    const { rows: existingRows } = await pool.query(
      'SELECT id, user_id FROM testimonials WHERE id = $1',
      [testimonialId]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }

    if (Number(existingRows[0].user_id) !== Number(userId)) {
      return res.status(403).json({
        message: 'You can only delete your own testimonials'
      });
    }

    await pool.query(
      'DELETE FROM testimonials WHERE id = $1 AND user_id = $2',
      [testimonialId, userId]
    );

    return res.json({
      message: 'Testimonial deleted',
      id: testimonialId
    });
  }));

  // Authenticated: toggle helpful vote on a testimonial
  router.post('/:id/helpful', requireAuth, route(async (req, res) => {
    const testimonialId = handleIdParam(req, res);
    if (!testimonialId) return;

    const userId = req.session.userId;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const { rows: targetRows } = await client.query(
        'SELECT id, helpful_count FROM testimonials WHERE id = $1 FOR UPDATE',
        [testimonialId]
      );

      if (targetRows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Testimonial not found' });
      }

      const { rows: deletedVotes } = await client.query(
        `DELETE FROM testimonial_helpful_votes
         WHERE testimonial_id = $1 AND user_id = $2
         RETURNING testimonial_id`,
        [testimonialId, userId]
      );

      let viewerHasVotedHelpful;
      let updateSql;

      if (deletedVotes.length > 0) {
        viewerHasVotedHelpful = false;
        updateSql = `
          UPDATE testimonials
          SET helpful_count = GREATEST(helpful_count - 1, 0)
          WHERE id = $1
          RETURNING helpful_count
        `;
      } else {
        viewerHasVotedHelpful = true;
        await client.query(
          `INSERT INTO testimonial_helpful_votes (testimonial_id, user_id)
           VALUES ($1, $2)`,
          [testimonialId, userId]
        );
        updateSql = `
          UPDATE testimonials
          SET helpful_count = helpful_count + 1
          WHERE id = $1
          RETURNING helpful_count
        `;
      }

      const { rows: updatedCountRows } = await client.query(updateSql, [
        testimonialId
      ]);

      await client.query('COMMIT');

      return res.json({
        id: testimonialId,
        helpfulCount: Number(updatedCountRows[0].helpful_count),
        viewerHasVotedHelpful
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  return router;
}

module.exports = { createTestimonialRoutes };
