const {
  TESTIMONIAL_CATEGORIES,
  validateTestimonialInput,
  parsePositiveIntId,
  parseListQuery,
  computeTestimonialStats,
  formatTestimonialRow
} = require('../Backend/testimonialService');

const validPayload = {
  rating: 5,
  category: 'workout_generator',
  headline: 'Best structured workout plan I have ever followed',
  message: 'After two months on the CoreNest progressive gym plan, my lifts and consistency skyrocketed.',
  roleOrGoal: 'Strength & Hypertrophy',
  transformationHighlight: '+20 kg on squat in 8 weeks'
};

describe('Testimonial Input Validation', () => {
  test('TM-01: Accepts and trims valid testimonial input', () => {
    const result = validateTestimonialInput({
      ...validPayload,
      headline: '  Solid training structure  ',
      message: '  Consistent weekly workouts helped me stay accountable.\r\nHighly recommended!  ',
      roleOrGoal: '  Home Fitness  ',
      transformationHighlight: '  -6 kg in 10 weeks  '
    });

    expect(result).toEqual({
      rating: 5,
      category: 'workout_generator',
      headline: 'Solid training structure',
      message: 'Consistent weekly workouts helped me stay accountable.\nHighly recommended!',
      roleOrGoal: 'Home Fitness',
      transformationHighlight: '-6 kg in 10 weeks'
    });
  });

  test('TM-02: Accepts empty or omitted optional fields', () => {
    const result = validateTestimonialInput({
      rating: 4,
      category: 'overall',
      headline: 'Great tracker',
      message: 'Simple interface that keeps me coming back every single morning.'
    });

    expect(result.roleOrGoal).toBe('');
    expect(result.transformationHighlight).toBe('');
  });

  test('TM-03: Accepts boundary lengths for headline and message', () => {
    const result = validateTestimonialInput({
      rating: 1,
      category: 'weight_logger',
      headline: 'Top',
      message: '123456789012345',
      roleOrGoal: 'a'.repeat(80),
      transformationHighlight: 'b'.repeat(80)
    });

    expect(result.headline).toHaveLength(3);
    expect(result.message).toHaveLength(15);
    expect(result.roleOrGoal).toHaveLength(80);
    expect(result.transformationHighlight).toHaveLength(80);
  });

  test.each(TESTIMONIAL_CATEGORIES)(
    'TM-04: Accepts valid category %s',
    category => {
      const result = validateTestimonialInput({ ...validPayload, category });
      expect(result.category).toBe(category);
    }
  );

  test.each([
    ['null payload', null],
    ['array payload', []],
    ['string payload', 'hello'],
    ['rating 0', { ...validPayload, rating: 0 }],
    ['rating 6', { ...validPayload, rating: 6 }],
    ['float rating', { ...validPayload, rating: 4.5 }],
    ['string rating', { ...validPayload, rating: '5' }],
    ['invalid category', { ...validPayload, category: 'invalid_cat' }],
    ['short headline', { ...validPayload, headline: 'ab' }],
    ['long headline', { ...validPayload, headline: 'x'.repeat(121) }],
    ['non-string headline', { ...validPayload, headline: 123 }],
    ['short message', { ...validPayload, message: 'Too short' }],
    ['whitespace message', { ...validPayload, message: '               ' }],
    ['long message', { ...validPayload, message: 'm'.repeat(1001) }],
    ['long roleOrGoal', { ...validPayload, roleOrGoal: 'r'.repeat(81) }],
    ['non-string roleOrGoal', { ...validPayload, roleOrGoal: 42 }],
    ['long highlight', { ...validPayload, transformationHighlight: 'h'.repeat(81) }],
    ['non-string highlight', { ...validPayload, transformationHighlight: true }]
  ])('TM-05: Rejects %s', (_label, payload) => {
    expect(() => validateTestimonialInput(payload)).toThrow(RangeError);
  });
});

describe('ID and Query Parsing', () => {
  test('TM-06: Parses valid positive integer IDs', () => {
    expect(parsePositiveIntId('1')).toBe(1);
    expect(parsePositiveIntId(42)).toBe(42);
    expect(parsePositiveIntId(' 105 ')).toBe(105);
  });

  test.each(['0', '-5', '1.5', 'abc', '', null, undefined, '12abc'])(
    'TM-07: Rejects invalid ID %p',
    rawId => {
      expect(() => parsePositiveIntId(rawId)).toThrow(RangeError);
    }
  );

  test('TM-08: Parses query parameters with safe fallbacks', () => {
    expect(parseListQuery()).toEqual({
      category: null,
      rating: null,
      sort: 'newest',
      orderBySql: 't.created_at DESC, t.id DESC',
      search: '',
      mine: false,
      limit: 20,
      offset: 0
    });

    expect(
      parseListQuery({
        category: 'nutrition',
        rating: '5',
        sort: 'helpful',
        search: '  protein  ',
        mine: 'true',
        limit: '12',
        offset: '24'
      })
    ).toEqual({
      category: 'nutrition',
      rating: 5,
      sort: 'helpful',
      orderBySql: 't.helpful_count DESC, t.rating DESC, t.created_at DESC, t.id DESC',
      search: 'protein',
      mine: true,
      limit: 12,
      offset: 24
    });

    const sanitized = parseListQuery({
      category: 'unknown',
      rating: '9',
      sort: 'DROP TABLE',
      limit: '999',
      offset: '-5'
    });
    expect(sanitized.category).toBeNull();
    expect(sanitized.rating).toBeNull();
    expect(sanitized.sort).toBe('newest');
    expect(sanitized.limit).toBe(20);
    expect(sanitized.offset).toBe(0);
  });
});

describe('Testimonial Statistics & Formatting', () => {
  test('TM-09: Returns zeroed stats when empty', () => {
    expect(computeTestimonialStats([])).toEqual({
      totalCount: 0,
      averageRating: 0,
      fiveStarPercentage: 0,
      ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      categoryCounts: {
        workout_generator: 0,
        weight_logger: 0,
        workout_logger: 0,
        nutrition: 0,
        overall: 0
      }
    });
  });

  test('TM-10: Computes accurate average, breakdown, and category counts', () => {
    const stats = computeTestimonialStats([
      { rating: 5, category: 'workout_generator' },
      { rating: 5, category: 'weight_logger' },
      { rating: 4, category: 'workout_generator' },
      { rating: 2, category: 'overall' },
      { rating: 99, category: 'ignored' }
    ]);

    expect(stats).toEqual({
      totalCount: 4,
      averageRating: 4,
      fiveStarPercentage: 50,
      ratingBreakdown: { 5: 2, 4: 1, 3: 0, 2: 1, 1: 0 },
      categoryCounts: {
        workout_generator: 2,
        weight_logger: 1,
        workout_logger: 0,
        nutrition: 0,
        overall: 1
      }
    });
  });

  test('TM-11: Formats testimonial row with ownership and privacy preserved', () => {
    const row = {
      id: 7,
      user_id: 12,
      author_name: 'Pavneet Singh',
      headline: 'Huge consistency boost',
      rating: 5,
      category: 'weight_logger',
      role_or_goal: 'Lean Cut',
      transformation_highlight: '-7 kg in 9 weeks',
      message: 'Logging my weight every morning kept me locked in without stress.',
      helpful_count: 14,
      is_featured: true,
      viewer_voted: true,
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z'
    };

    const asOwner = formatTestimonialRow(row, 12);
    expect(asOwner.isOwner).toBe(true);
    expect(asOwner.viewerHasVotedHelpful).toBe(true);
    expect(asOwner.categoryLabel).toBe('Weight Logger');
    expect(asOwner.user_id).toBeUndefined();

    const asVisitor = formatTestimonialRow(row, null);
    expect(asVisitor.isOwner).toBe(false);
    expect(asVisitor.authorName).toBe('Pavneet Singh');
  });
});
