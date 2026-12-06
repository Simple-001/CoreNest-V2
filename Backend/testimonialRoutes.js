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

  return router;
}

module.exports = { createTestimonialRoutes };
