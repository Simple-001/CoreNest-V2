
const MIN_WEIGHT = 25;
const MAX_WEIGHT = 350;

// Validate weight measurement
function validateWeight(weight) {
    if (
        typeof weight !== 'number' ||
        !Number.isFinite(weight) ||
        weight < MIN_WEIGHT ||
        weight > MAX_WEIGHT
    ) {
        throw new RangeError(
            'Weight must be between 25 and 350 kg'
        );
    }

    return Number(weight.toFixed(2));
}

// Validate calendar date
function validateDate(date) {
    if (
        typeof date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date.startsWith('0000')
    ) {
        throw new RangeError(
            'Date must be in YYYY-MM-DD format'
        );
    }

    const parsed = new Date(`${date}T00:00:00Z`);

    if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date
    ) {
        throw new RangeError('Invalid calendar date');
    }

    return date;
}

// Validate complete weight submission
function validateWeightEntry(input) {
    return {
        weight: validateWeight(input?.weight),
        date: validateDate(input?.date)
    };
}

// Calculate progress statistics
function calculateProgress(entries) {
    if (!Array.isArray(entries)) {
        throw new TypeError('Entries must be an array');
    }

    if (entries.length === 0) {
        return {
            startingWeight: null,
            currentWeight: null,
            lowestWeight: null,
            highestWeight: null,
            averageWeight: null,
            totalChange: null,
            percentageChange: null,
            totalEntries: 0
        };
    }

    const sorted = [...entries].sort((a, b) =>
        a.date.localeCompare(b.date)
    );

    const weights = sorted.map(entry =>
        validateWeight(entry.weight)
    );

    const startingWeight = weights[0];
    const currentWeight = weights[weights.length - 1];

    const totalChange =
        currentWeight - startingWeight;

    const percentageChange =
        (totalChange / startingWeight) * 100;

    const averageWeight =
        weights.reduce((sum, weight) => sum + weight, 0)
        / weights.length;

    return {
        startingWeight,
        currentWeight,
        lowestWeight: Math.min(...weights),
        highestWeight: Math.max(...weights),
        averageWeight: Number(averageWeight.toFixed(2)),
        totalChange: Number(totalChange.toFixed(2)),
        percentageChange: Number(
            percentageChange.toFixed(2)
        ),
        totalEntries: weights.length
    };
}

module.exports = {
    validateWeight,
    validateDate,
    validateWeightEntry,
    calculateProgress
};
