
const express = require('express');

const {
    validateWeightEntry,
    calculateProgress
} = require('./weightService');

function createWeightRoutes(pool) {
    const router = express.Router();

    const route = fn => (req, res, next) =>
        Promise.resolve(fn(req, res)).catch(next);

    // Authentication middleware
    router.use((req, res, next) => {
        if (!req.session.userId) {
            return res.status(401).json({
                message: 'Please log in first'
            });
        }

        next();
    });

    // Convert database records into frontend format
    function formatEntry(row) {
        return {
            id: row.id,
            weight: Number(row.weight_kg),
            date: row.date
        };
    }

    // Save or update a daily weight entry
    router.post('/', route(async (req, res) => {
        let entry;

        try {
            entry = validateWeightEntry(req.body);
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;

            return res.status(400).json({
                message: error.message
            });
        }

        const { rows } = await pool.query(`
            INSERT INTO weight_logs
                (user_id, weight_kg, log_date)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id, log_date)
            DO UPDATE SET
                weight_kg = EXCLUDED.weight_kg,
                updated_at = NOW()
            RETURNING
                id,
                weight_kg,
                TO_CHAR(log_date, 'YYYY-MM-DD') AS date
        `, [
            req.session.userId,
            entry.weight,
            entry.date
        ]);

        res.status(200).json({
            message: 'Weight saved successfully',
            entry: formatEntry(rows[0])
        });
    }));

    // Retrieve weight history and statistics
    router.get('/', route(async (req, res) => {
        const { rows } = await pool.query(`
            SELECT
                id,
                weight_kg,
                TO_CHAR(log_date, 'YYYY-MM-DD') AS date
            FROM weight_logs
            WHERE user_id = $1
            ORDER BY log_date ASC
        `, [req.session.userId]);

        const entries = rows.map(formatEntry);

        res.json({
            entries,
            statistics: calculateProgress(entries)
        });
    }));

    // Validate record ID
    function validId(id) {
        return /^\d+$/.test(id) &&
            Number(id) > 0 &&
            Number(id) <= 2147483647;
    }

    // Edit an existing weight entry
    router.put('/:id', route(async (req, res) => {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid entry ID'
            });
        }

        let entry;

        try {
            entry = validateWeightEntry(req.body);
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;

            return res.status(400).json({
                message: error.message
            });
        }

        try {
            const { rows } = await pool.query(`
                UPDATE weight_logs
                SET
                    weight_kg = $1,
                    log_date = $2,
                    updated_at = NOW()
                WHERE id = $3 AND user_id = $4
                RETURNING
                    id,
                    weight_kg,
                    TO_CHAR(log_date, 'YYYY-MM-DD') AS date
            `, [
                entry.weight,
                entry.date,
                req.params.id,
                req.session.userId
            ]);

            if (rows.length === 0) {
                return res.status(404).json({
                    message: 'Weight entry not found'
                });
            }

            res.json({
                message: 'Weight updated successfully',
                entry: formatEntry(rows[0])
            });

        } catch (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    message: 'An entry already exists for this date'
                });
            }

            throw error;
        }
    }));

    // Delete a weight entry
    router.delete('/:id', route(async (req, res) => {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid entry ID'
            });
        }

        const result = await pool.query(`
            DELETE FROM weight_logs
            WHERE id = $1 AND user_id = $2
        `, [
            req.params.id,
            req.session.userId
        ]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: 'Weight entry not found'
            });
        }

        res.json({
            message: 'Weight deleted successfully'
        });
    }));

    return router;
}

module.exports = { createWeightRoutes };
