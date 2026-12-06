const TESTIMONIAL_CATEGORIES = Object.freeze([
  'workout_generator',
  'weight_logger',
  'workout_logger',
  'nutrition',
  'overall'
]);

const CATEGORY_LABELS = Object.freeze({
  workout_generator: 'Workout Generator',
  weight_logger: 'Weight Logger',
  workout_logger: 'Workout Logger',
  nutrition: 'Nutrition Center',
  overall: 'Overall CoreNest'
});

const TESTIMONIAL_LIMITS = Object.freeze({
  headline: [3, 120],
  message: [15, 1000],
  roleOrGoal: [0, 80],
  transformationHighlight: [0, 80],
  rating: [1, 5]
});

function normalizeRequiredText(value, fieldLabel, [min, max]) {
  if (typeof value !== 'string') {
    throw new RangeError(`${fieldLabel} must be text`);
  }

  const normalized = value.replace(/\r\n/g, '\n').trim();
  if (normalized.length < min || normalized.length > max) {
    throw new RangeError(
      `${fieldLabel} must be between ${min} and ${max} characters`
    );
  }

  return normalized;
}

function normalizeOptionalText(value, fieldLabel, max) {
  if (value === undefined || value === null) {
    return '';
  }

  if (typeof value !== 'string') {
    throw new RangeError(`${fieldLabel} must be text`);
  }

  const normalized = value.replace(/\r\n/g, '\n').trim();
  if (normalized.length > max) {
    throw new RangeError(`${fieldLabel} must be ${max} characters or fewer`);
  }

  return normalized;
}

/**
 * Validate and normalize a user-submitted testimonial payload.
 * Throws RangeError with a descriptive message on invalid input.
 */
function validateTestimonialInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new RangeError('Testimonial payload must be an object');
  }

  const rating = input.rating;
  if (
    typeof rating !== 'number' ||
    !Number.isInteger(rating) ||
    rating < TESTIMONIAL_LIMITS.rating[0] ||
    rating > TESTIMONIAL_LIMITS.rating[1]
  ) {
    throw new RangeError('Rating must be a whole number between 1 and 5');
  }

  if (!TESTIMONIAL_CATEGORIES.includes(input.category)) {
    throw new RangeError('Select a valid CoreNest category');
  }

  return {
    rating,
    category: input.category,
    headline: normalizeRequiredText(
      input.headline,
      'Headline',
      TESTIMONIAL_LIMITS.headline
    ),
    message: normalizeRequiredText(
      input.message,
      'Testimonial story',
      TESTIMONIAL_LIMITS.message
    ),
    roleOrGoal: normalizeOptionalText(
      input.roleOrGoal,
      'Fitness goal or role',
      TESTIMONIAL_LIMITS.roleOrGoal[1]
    ),
    transformationHighlight: normalizeOptionalText(
      input.transformationHighlight,
      'Transformation highlight',
      TESTIMONIAL_LIMITS.transformationHighlight[1]
    )
  };
}

/**
 * Strictly parse a positive integer route parameter.
 */
function parsePositiveIntId(rawId, label = 'Testimonial ID') {
  const str = typeof rawId === 'number' ? String(rawId) : String(rawId || '').trim();
  if (!/^\d+$/.test(str)) {
    throw new RangeError(`${label} must be a positive integer`);
  }

  const id = Number(str);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new RangeError(`${label} must be a positive integer`);
  }

  return id;
}

const SORT_OPTIONS = Object.freeze({
  newest: 't.created_at DESC, t.id DESC',
  highest: 't.rating DESC, t.helpful_count DESC, t.created_at DESC, t.id DESC',
  helpful: 't.helpful_count DESC, t.rating DESC, t.created_at DESC, t.id DESC'
});

/**
 * Normalize query parameters for listing testimonials.
 */
function parseListQuery(query = {}) {
  const rawCategory = typeof query.category === 'string' ? query.category.trim() : '';
  const category = TESTIMONIAL_CATEGORIES.includes(rawCategory) ? rawCategory : null;

  const rawRating = Number(query.rating);
  const rating = Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5
    ? rawRating
    : null;

  const rawSort = typeof query.sort === 'string' ? query.sort.trim() : '';
  const sort = Object.prototype.hasOwnProperty.call(SORT_OPTIONS, rawSort)
    ? rawSort
    : 'newest';

  const search = typeof query.search === 'string'
    ? query.search.trim().slice(0, 80)
    : '';

  const mine = query.mine === 'true' || query.mine === true;

  const rawLimit = Number(query.limit);
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50
    ? rawLimit
    : 20;

  const rawOffset = Number(query.offset);
  const offset = Number.isInteger(rawOffset) && rawOffset >= 0
    ? rawOffset
    : 0;

  return {
    category,
    rating,
    sort,
    orderBySql: SORT_OPTIONS[sort],
    search,
    mine,
    limit,
    offset
  };
}

/**
 * Compute aggregate summary statistics from testimonial rows
 * containing `rating` and `category`.
 */
function computeTestimonialStats(rows = []) {
  const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const categoryCounts = {};
  for (const cat of TESTIMONIAL_CATEGORIES) {
    categoryCounts[cat] = 0;
  }

  let totalCount = 0;
  let ratingSum = 0;

  for (const row of rows) {
    const r = Number(row.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) {
      continue;
    }

    totalCount += 1;
    ratingSum += r;
    ratingBreakdown[r] += 1;

    if (Object.prototype.hasOwnProperty.call(categoryCounts, row.category)) {
      categoryCounts[row.category] += 1;
    }
  }

  const averageRating = totalCount > 0
    ? Number((ratingSum / totalCount).toFixed(2))
    : 0;

  const fiveStarPercentage = totalCount > 0
    ? Number(((ratingBreakdown[5] / totalCount) * 100).toFixed(1))
    : 0;

  return {
    totalCount,
    averageRating,
    fiveStarPercentage,
    ratingBreakdown,
    categoryCounts
  };
}

/**
 * Format a database testimonial row into a public API response object.
 */
function formatTestimonialRow(row, viewerUserId = null) {
  const isOwner =
    viewerUserId !== null &&
    viewerUserId !== undefined &&
    Number(row.user_id) === Number(viewerUserId);

  return {
    id: Number(row.id),
    authorName: row.author_name || 'CoreNest Member',
    headline: row.headline,
    rating: Number(row.rating),
    category: row.category,
    categoryLabel: CATEGORY_LABELS[row.category] || 'CoreNest',
    roleOrGoal: row.role_or_goal || '',
    transformationHighlight: row.transformation_highlight || '',
    message: row.message,
    helpfulCount: Number(row.helpful_count || 0),
    isFeatured: Boolean(row.is_featured),
    isOwner,
    viewerHasVotedHelpful: Boolean(row.viewer_voted),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

module.exports = {
  TESTIMONIAL_CATEGORIES,
  CATEGORY_LABELS,
  TESTIMONIAL_LIMITS,
  SORT_OPTIONS,
  validateTestimonialInput,
  parsePositiveIntId,
  parseListQuery,
  computeTestimonialStats,
  formatTestimonialRow
};
