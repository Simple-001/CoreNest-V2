
const express = require('express');
const { generateWorkout } = require('./workoutService');

function createWorkoutRoutes(pool) {
  const router = express.Router();

  // Handle asynchronous errors
  const route = fn => (req, res, next) =>
    Promise.resolve(fn(req, res)).catch(next);

  // Require authentication for all workout routes
  router.use((req, res, next) => {
    if (!req.session?.userId) {
      return res.status(401).json({
        message: 'Please log in first'
      });
    }

    next();
  });

  // Generate and save workout recommendation
  router.post('/generate', route(async (req, res) => {
    let result;

    try {
      result = generateWorkout(req.body);
    } catch (error) {
      if (error instanceof RangeError) {
        return res.status(400).json({
          message: error.message
        });
      }

      throw error;
    }

    const { rows } = await pool.query(
      `INSERT INTO workout_recommendations (
        user_id,
        height_cm,
        weight_kg,
        experience,
        recent_break,
        workout_location,
        gender,
        bmi,
        bmi_category,
        recommended_goal,
        workout_plan
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11
      )
      RETURNING id, created_at`,
      [
        req.session.userId,
        result.height,
        result.weight,
        result.experience,
        result.break === 'yes',
        result.location,
        result.gender,
        result.bmi,
        result.category,
        result.goal,
        JSON.stringify(result.workout)
      ]
    );

    res.status(201).json({
      ...result,
      id: rows[0].id,
      created_at: rows[0].created_at
    });
  }));

  // Retrieve latest saved recommendation
  router.get('/latest', route(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT *
       FROM workout_recommendations
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [req.session.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        message: 'No saved workout recommendation'
      });
    }

    res.json(rows[0]);
  }));

  // Retrieve workout recommendation history
  router.get('/history', route(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT *
       FROM workout_recommendations
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 100`,
      [req.session.userId]
    );

    res.json(rows);
  }));

  return router;
}

module.exports = { createWorkoutRoutes };
