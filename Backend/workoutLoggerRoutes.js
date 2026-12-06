const express = require('express');
const {
  validateWorkoutLog,
  formatWorkoutLogRow,
  computeWorkoutStats
} = require('./workoutLoggerService');

const LOG_SELECT_COLUMNS = `
  id,
  exercise_name,
  weight_kg,
  sets,
  reps,
  TO_CHAR(workout_date, 'YYYY-MM-DD') AS date,
  notes,
  created_at
`;

/**
 * Parses and validates a positive integer route ID.
 * @param {string} rawId
 * @returns {number|null}
 */
function parseEntryId(rawId) {
  if (!/^\d+$/.test(String(rawId))) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function createWorkoutLoggerRoutes(pool) {
  const router = express.Router();

  const route = fn => (req, res, next) =>
    Promise.resolve(fn(req, res)).catch(next);

  // Require authentication for all workout log endpoints
  router.use((req, res, next) => {
    if (!req.session?.userId) {
      return res.status(401).json({
        message: 'Please log in first'
      });
    }
    next();
  });

  // Retrieve all workout logs and aggregate stats in a single place
  router.get('/', route(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT ${LOG_SELECT_COLUMNS}
       FROM workout_logs
       WHERE user_id = $1
       ORDER BY workout_date DESC, created_at DESC, id DESC
       LIMIT 500`,
      [req.session.userId]
    );

    const logs = rows.map(formatWorkoutLogRow);
    const statistics = computeWorkoutStats(logs);

    res.json({ logs, statistics });
  }));

  // Log a new workout entry
  router.post('/', route(async (req, res) => {
    let validated;
    try {
      validated = validateWorkoutLog(req.body);
    } catch (error) {
      if (error instanceof RangeError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    const { rows } = await pool.query(
      `INSERT INTO workout_logs (
        user_id,
        workout_date,
        exercise_name,
        weight_kg,
        sets,
        reps,
        notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${LOG_SELECT_COLUMNS}`,
      [
        req.session.userId,
        validated.date,
        validated.exercise,
        validated.weight,
        validated.sets,
        validated.reps,
        validated.notes
      ]
    );

    res.status(201).json({
      message: 'Workout logged successfully',
      entry: formatWorkoutLogRow(rows[0])
    });
  }));

  // Update an existing workout entry owned by the authenticated user
  router.put('/:id', route(async (req, res) => {
    const entryId = parseEntryId(req.params.id);
    if (!entryId) {
      return res.status(400).json({ message: 'Invalid workout log ID' });
    }

    let validated;
    try {
      validated = validateWorkoutLog(req.body);
    } catch (error) {
      if (error instanceof RangeError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    const { rows } = await pool.query(
      `UPDATE workout_logs
       SET workout_date = $1,
           exercise_name = $2,
           weight_kg = $3,
           sets = $4,
           reps = $5,
           notes = $6
       WHERE id = $7 AND user_id = $8
       RETURNING ${LOG_SELECT_COLUMNS}`,
      [
        validated.date,
        validated.exercise,
        validated.weight,
        validated.sets,
        validated.reps,
        validated.notes,
        entryId,
        req.session.userId
      ]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Workout entry not found' });
    }

    res.json({
      message: 'Workout entry updated',
      entry: formatWorkoutLogRow(rows[0])
    });
  }));

  // Delete a workout entry owned by the authenticated user
  router.delete('/:id', route(async (req, res) => {
    const entryId = parseEntryId(req.params.id);
    if (!entryId) {
      return res.status(400).json({ message: 'Invalid workout log ID' });
    }

    const { rowCount } = await pool.query(
      `DELETE FROM workout_logs
       WHERE id = $1 AND user_id = $2`,
      [entryId, req.session.userId]
    );

    if (rowCount === 0) {
      return res.status(404).json({ message: 'Workout entry not found' });
    }

    res.json({ message: 'Workout entry deleted' });
  }));

  return router;
}

module.exports = { createWorkoutLoggerRoutes };
