-- Optional local demo seed for CoreNest Testimonials.
-- Run manually against your development database after schema.sql if you want
-- pre-populated community reviews without registering multiple accounts first.

INSERT INTO users (name, email, password_hash)
VALUES
  ('Aarav Mehta', 'aarav.demo@corenest.local', '$2a$12$demoPlaceholderHashNotForLoginOnlyForSeedDisplay000001'),
  ('Maya Chen', 'maya.demo@corenest.local', '$2a$12$demoPlaceholderHashNotForLoginOnlyForSeedDisplay000002'),
  ('Jordan Brooks', 'jordan.demo@corenest.local', '$2a$12$demoPlaceholderHashNotForLoginOnlyForSeedDisplay000003')
ON CONFLICT (email) DO NOTHING;

INSERT INTO testimonials (
  user_id,
  headline,
  rating,
  category,
  role_or_goal,
  transformation_highlight,
  message,
  helpful_count,
  is_featured
)
SELECT
  u.id,
  v.headline,
  v.rating,
  v.category,
  v.role_or_goal,
  v.transformation_highlight,
  v.message,
  v.helpful_count,
  v.is_featured
FROM (
  VALUES
    (
      'aarav.demo@corenest.local',
      'Zero guesswork from day one at the gym',
      5,
      'workout_generator',
      'Strength & Hypertrophy',
      '+18 kg squat in 10 weeks',
      'CoreNest built a routine around my break history and equipment. Having clear sets and reps made staying consistent effortless.',
      19,
      TRUE
    ),
    (
      'maya.demo@corenest.local',
      'The trend view stopped daily scale stress',
      5,
      'weight_logger',
      'Body Recomposition',
      '-6.5 kg in 12 weeks',
      'Seeing my weekly trend and average weight drop steadily kept me focused on habits instead of day-to-day water fluctuations.',
      14,
      TRUE
    ),
    (
      'jordan.demo@corenest.local',
      'Cleanest fitness dashboard I have used',
      5,
      'overall',
      'Home Fitness Return',
      '120-day active streak',
      'Returning after a long break felt intimidating, but the progressive home plan ramped me up safely without burnout.',
      11,
      TRUE
    )
) AS v(email, headline, rating, category, role_or_goal, transformation_highlight, message, helpful_count, is_featured)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM testimonials t WHERE t.user_id = u.id AND t.headline = v.headline
);
