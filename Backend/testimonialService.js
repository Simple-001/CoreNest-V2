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

module.exports = {
  TESTIMONIAL_CATEGORIES,
  CATEGORY_LABELS,
  TESTIMONIAL_LIMITS,
  validateTestimonialInput,
  parsePositiveIntId
};
