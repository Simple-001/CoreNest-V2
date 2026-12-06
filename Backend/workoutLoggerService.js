const LIMITS = {
  exerciseMaxLength: 100,
  notesMaxLength: 300,
  weight: [0, 1000],
  sets: [1, 100],
  reps: [1, 1000]
};

/**
 * Returns today's local date formatted as YYYY-MM-DD.
 * @returns {string}
 */
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 * @param {unknown} value
 * @returns {string}
 */
function parseWorkoutDate(value) {
  if (value === undefined) {
    return getTodayDateString();
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError('Date must be in YYYY-MM-DD format');
  }

  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError('Date must be a valid calendar date');
  }

  return value;
}

/**
 * Validates and normalizes a workout log submission.
 * @param {object} input
 * @returns {{ exercise: string, weight: number, sets: number, reps: number, date: string, notes: string, volume: number }}
 */
function validateWorkoutLog(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new RangeError('Workout payload must be an object');
  }

  if (typeof input.exercise !== 'string') {
    throw new RangeError('Exercise name is required');
  }

  const exercise = input.exercise.trim();
  if (!exercise || exercise.length > LIMITS.exerciseMaxLength) {
    throw new RangeError(
      `Exercise name must be between 1 and ${LIMITS.exerciseMaxLength} characters`
    );
  }

  const weight = input.weight;
  if (
    typeof weight !== 'number' ||
    !Number.isFinite(weight) ||
    weight < LIMITS.weight[0] ||
    weight > LIMITS.weight[1]
  ) {
    throw new RangeError(
      `Weight must be a number between ${LIMITS.weight[0]} and ${LIMITS.weight[1]} kg`
    );
  }

  const normalizedWeight = Number(weight.toFixed(2));

  const sets = input.sets;
  if (
    typeof sets !== 'number' ||
    !Number.isInteger(sets) ||
    sets < LIMITS.sets[0] ||
    sets > LIMITS.sets[1]
  ) {
    throw new RangeError(
      `Sets must be a whole number between ${LIMITS.sets[0]} and ${LIMITS.sets[1]}`
    );
  }

  const reps = input.reps;
  if (
    typeof reps !== 'number' ||
    !Number.isInteger(reps) ||
    reps < LIMITS.reps[0] ||
    reps > LIMITS.reps[1]
  ) {
    throw new RangeError(
      `Reps must be a whole number between ${LIMITS.reps[0]} and ${LIMITS.reps[1]}`
    );
  }

  const date = parseWorkoutDate(input.date);

  let notes = '';
  if (input.notes !== undefined && input.notes !== null) {
    if (typeof input.notes !== 'string') {
      throw new RangeError('Notes must be text');
    }
    notes = input.notes.trim();
    if (notes.length > LIMITS.notesMaxLength) {
      throw new RangeError(
        `Notes cannot exceed ${LIMITS.notesMaxLength} characters`
      );
    }
  }

  const volume = Number((normalizedWeight * sets * reps).toFixed(2));

  return {
    exercise,
    weight: normalizedWeight,
    sets,
    reps,
    date,
    notes,
    volume
  };
}

/**
 * Formats a PostgreSQL workout_logs row for API responses.
 * @param {object} row
 * @returns {object}
 */
function formatWorkoutLogRow(row) {
  const weight = Number(row.weight_kg);
  const sets = Number(row.sets);
  const reps = Number(row.reps);

  return {
    id: row.id,
    exercise: row.exercise_name,
    weight,
    sets,
    reps,
    volume: Number((weight * sets * reps).toFixed(2)),
    date: row.date,
    notes: row.notes || '',
    createdAt: row.created_at
  };
}

/**
 * Computes aggregate statistics across all logged workouts for a user.
 * @param {Array<object>} entries
 * @returns {object}
 */
function computeWorkoutStats(entries) {
  if (!entries.length) {
    return {
      totalWorkouts: 0,
      totalSets: 0,
      totalReps: 0,
      totalVolume: 0,
      uniqueExercises: 0,
      heaviestWeight: null,
      lastWorkoutDate: null
    };
  }

  let totalSets = 0;
  let totalReps = 0;
  let totalVolume = 0;
  let heaviestWeight = entries[0].weight;
  let lastWorkoutDate = entries[0].date;
  const exerciseSet = new Set();

  for (const entry of entries) {
    totalSets += entry.sets;
    totalReps += entry.sets * entry.reps;
    totalVolume += entry.volume;
    if (entry.weight > heaviestWeight) {
      heaviestWeight = entry.weight;
    }
    if (entry.date > lastWorkoutDate) {
      lastWorkoutDate = entry.date;
    }
    exerciseSet.add(entry.exercise.toLowerCase());
  }

  return {
    totalWorkouts: entries.length,
    totalSets,
    totalReps,
    totalVolume: Number(totalVolume.toFixed(2)),
    uniqueExercises: exerciseSet.size,
    heaviestWeight: Number(heaviestWeight.toFixed(2)),
    lastWorkoutDate
  };
}

module.exports = {
  LIMITS,
  getTodayDateString,
  parseWorkoutDate,
  validateWorkoutLog,
  formatWorkoutLogRow,
  computeWorkoutStats
};
