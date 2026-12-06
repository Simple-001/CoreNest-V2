const {
  validateWorkoutLog,
  parseWorkoutDate,
  formatWorkoutLogRow,
  computeWorkoutStats
} = require('../Backend/workoutLoggerService');

const validEntry = {
  exercise: 'Bench Press',
  weight: 60,
  sets: 3,
  reps: 10,
  date: '2026-12-06',
  notes: 'Paused reps'
};

describe('Workout Logger Validation', () => {
  test('WL-01: Validates and normalizes a valid workout entry', () => {
    const result = validateWorkoutLog(validEntry);

    expect(result).toEqual({
      exercise: 'Bench Press',
      weight: 60,
      sets: 3,
      reps: 10,
      date: '2026-12-06',
      notes: 'Paused reps',
      volume: 1800
    });
  });

  test('WL-02: Trims exercise and notes and rounds decimal weight', () => {
    const result = validateWorkoutLog({
      exercise: '  Incline Dumbbell Press  ',
      weight: 22.556,
      sets: 4,
      reps: 8,
      date: '2026-12-06',
      notes: '  Good tempo  '
    });

    expect(result.exercise).toBe('Incline Dumbbell Press');
    expect(result.weight).toBe(22.56);
    expect(result.notes).toBe('Good tempo');
    expect(result.volume).toBe(721.92);
  });

  test('WL-03: Supports 0 kg bodyweight exercises', () => {
    const result = validateWorkoutLog({
      exercise: 'Push-Up',
      weight: 0,
      sets: 3,
      reps: 15,
      date: '2026-12-06'
    });

    expect(result.weight).toBe(0);
    expect(result.volume).toBe(0);
    expect(result.notes).toBe('');
  });

  test('WL-04: Defaults date to today when omitted', () => {
    const result = validateWorkoutLog({
      exercise: 'Squat',
      weight: 80,
      sets: 5,
      reps: 5
    });

    expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('WL-05: Accepts boundary limits', () => {
    const minEntry = validateWorkoutLog({
      exercise: 'A',
      weight: 0,
      sets: 1,
      reps: 1,
      date: '2026-01-01'
    });
    expect(minEntry.volume).toBe(0);

    const maxEntry = validateWorkoutLog({
      exercise: 'X'.repeat(100),
      weight: 1000,
      sets: 100,
      reps: 1000,
      date: '2026-12-31',
      notes: 'N'.repeat(300)
    });
    expect(maxEntry.volume).toBe(100000000);
  });

  test.each([
    ['null payload', null],
    ['array payload', []],
    ['missing exercise', { ...validEntry, exercise: undefined }],
    ['blank exercise', { ...validEntry, exercise: '   ' }],
    ['exercise too long', { ...validEntry, exercise: 'A'.repeat(101) }],
    ['negative weight', { ...validEntry, weight: -1 }],
    ['weight above max', { ...validEntry, weight: 1000.01 }],
    ['string weight', { ...validEntry, weight: '60' }],
    ['NaN weight', { ...validEntry, weight: NaN }],
    ['zero sets', { ...validEntry, sets: 0 }],
    ['decimal sets', { ...validEntry, sets: 2.5 }],
    ['sets above max', { ...validEntry, sets: 101 }],
    ['zero reps', { ...validEntry, reps: 0 }],
    ['decimal reps', { ...validEntry, reps: 10.5 }],
    ['reps above max', { ...validEntry, reps: 1001 }],
    ['bad date format', { ...validEntry, date: '06-12-2026' }],
    ['nonexistent date', { ...validEntry, date: '2026-02-30' }],
    ['non-string notes', { ...validEntry, notes: 123 }],
    ['notes too long', { ...validEntry, notes: 'N'.repeat(301) }]
  ])('WL-06: Rejects %s', (_label, payload) => {
    expect(() => validateWorkoutLog(payload)).toThrow(RangeError);
  });

  test('WL-07: parseWorkoutDate validates leap days correctly', () => {
    expect(parseWorkoutDate('2024-02-29')).toBe('2024-02-29');
    expect(() => parseWorkoutDate('2025-02-29')).toThrow(RangeError);
  });
});

describe('Workout Logger Formatting and Statistics', () => {
  test('WL-08: Formats database row cleanly', () => {
    const formatted = formatWorkoutLogRow({
      id: 7,
      exercise_name: 'Deadlift',
      weight_kg: '120.50',
      sets: 3,
      reps: 5,
      date: '2026-12-06',
      notes: 'Beltless',
      created_at: '2026-12-06T10:00:00.000Z'
    });

    expect(formatted).toEqual({
      id: 7,
      exercise: 'Deadlift',
      weight: 120.5,
      sets: 3,
      reps: 5,
      volume: 1807.5,
      date: '2026-12-06',
      notes: 'Beltless',
      createdAt: '2026-12-06T10:00:00.000Z'
    });
  });

  test('WL-09: Computes empty statistics when no entries exist', () => {
    expect(computeWorkoutStats([])).toEqual({
      totalWorkouts: 0,
      totalSets: 0,
      totalReps: 0,
      totalVolume: 0,
      uniqueExercises: 0,
      heaviestWeight: null,
      lastWorkoutDate: null
    });
  });

  test('WL-10: Computes aggregate statistics across multiple entries', () => {
    const stats = computeWorkoutStats([
      { exercise: 'Bench Press', weight: 60, sets: 3, reps: 10, volume: 1800, date: '2026-12-05' },
      { exercise: 'bench press', weight: 65, sets: 2, reps: 8, volume: 1040, date: '2026-12-06' },
      { exercise: 'Squat', weight: 100, sets: 4, reps: 5, volume: 2000, date: '2026-12-04' }
    ]);

    expect(stats).toEqual({
      totalWorkouts: 3,
      totalSets: 9,
      totalReps: 66,
      totalVolume: 4840,
      uniqueExercises: 2,
      heaviestWeight: 100,
      lastWorkoutDate: '2026-12-06'
    });
  });
});
