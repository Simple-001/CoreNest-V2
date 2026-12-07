
const {
    validateWeight,
    validateDate,
    validateWeightEntry,
    calculateProgress
} = require('../Backend/weightService');

describe('Weight Validation', () => {

    test.each([
        ['WU-01', 25, 25],
        ['WU-02', 350, 350],
        ['WU-03', 70, 70],
        ['WU-04', 70.25, 70.25],
        ['WU-05', 70.126, 70.13]
    ])('%s: Accept valid weight %p', (id, input, expected) => {
        expect(validateWeight(input)).toBe(expected);
    });

    test.each([
        ['WU-06', 0],
        ['WU-07', -10],
        ['WU-08', 24.99],
        ['WU-09', 350.01],
        ['WU-10', '70'],
        ['WU-11', 'invalid'],
        ['WU-12', null],
        ['WU-13', undefined],
        ['WU-14', NaN],
        ['WU-15', Infinity],
        ['WU-16', -Infinity],
        ['WU-17', true],
        ['WU-18', {}],
        ['WU-19', []]
    ])('%s: Reject invalid weight %p', (id, input) => {
        expect(() => validateWeight(input))
            .toThrow(RangeError);
    });
});

describe('Date Validation', () => {

    test.each([
        ['WU-20', '2026-12-07'],
        ['WU-21', '2024-02-29'],
        ['WU-22', '2026-01-01'],
        ['WU-23', '2026-12-31'],
        ['WU-24', '2000-02-29']
    ])('%s: Accept valid date %p', (id, date) => {
        expect(validateDate(date)).toBe(date);
    });

    test.each([
        ['WU-25', '2025-02-29'],
        ['WU-26', '2026-02-30'],
        ['WU-27', '2026-04-31'],
        ['WU-28', '2026-13-01'],
        ['WU-29', '2026-00-01'],
        ['WU-30', '2026-12-00'],
        ['WU-31', '07-12-2026'],
        ['WU-32', '2026/12/07'],
        ['WU-33', '2026-1-1'],
        ['WU-34', ''],
        ['WU-35', null],
        ['WU-36', undefined],
        ['WU-37', 20261207],
        ['WU-38', '0000-01-01'],
        ['WU-39', '1900-02-29']
    ])('%s: Reject invalid date %p', (id, date) => {
        expect(() => validateDate(date))
            .toThrow(RangeError);
    });
});

describe('Complete Weight Entry Validation', () => {

    test('WU-40: Accept valid submission', () => {
        expect(validateWeightEntry({
            weight: 70,
            date: '2026-12-07'
        })).toEqual({
            weight: 70,
            date: '2026-12-07'
        });
    });

    test('WU-41: Round weight to two decimal places', () => {
        expect(validateWeightEntry({
            weight: 70.126,
            date: '2026-12-07'
        }).weight).toBe(70.13);
    });

    test.each([
        ['WU-42', {}],
        ['WU-43', null],
        ['WU-44', undefined],
        ['WU-45', { weight: 70 }],
        ['WU-46', { date: '2026-12-07' }],
        ['WU-47', { weight: -5, date: '2026-12-07' }],
        ['WU-48', { weight: 70, date: 'invalid' }]
    ])('%s: Reject invalid submission', (id, input) => {
        expect(() => validateWeightEntry(input))
            .toThrow(RangeError);
    });

    test('WU-49: Ignore unexpected properties', () => {
        expect(validateWeightEntry({
            weight: 70,
            date: '2026-12-07',
            userId: 999
        })).toEqual({
            weight: 70,
            date: '2026-12-07'
        });
    });
});

describe('Weight Progress Calculations', () => {

    test('WU-50: Return empty statistics', () => {
        expect(calculateProgress([])).toEqual({
            startingWeight: null,
            currentWeight: null,
            lowestWeight: null,
            highestWeight: null,
            averageWeight: null,
            totalChange: null,
            percentageChange: null,
            totalEntries: 0
        });
    });

    test('WU-51: Calculate single-entry statistics', () => {
        expect(calculateProgress([
            { weight: 70, date: '2026-12-01' }
        ])).toEqual({
            startingWeight: 70,
            currentWeight: 70,
            lowestWeight: 70,
            highestWeight: 70,
            averageWeight: 70,
            totalChange: 0,
            percentageChange: 0,
            totalEntries: 1
        });
    });

    test('WU-52: Calculate weight loss', () => {
        const result = calculateProgress([
            { weight: 80, date: '2026-12-01' },
            { weight: 72, date: '2026-12-07' }
        ]);

        expect(result.totalChange).toBe(-8);
        expect(result.percentageChange).toBe(-10);
    });

    test('WU-53: Calculate weight gain', () => {
        const result = calculateProgress([
            { weight: 60, date: '2026-12-01' },
            { weight: 66, date: '2026-12-07' }
        ]);

        expect(result.totalChange).toBe(6);
        expect(result.percentageChange).toBe(10);
    });

    test('WU-54: Calculate unchanged weight', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 70, date: '2026-12-07' }
        ]);

        expect(result.totalChange).toBe(0);
        expect(result.percentageChange).toBe(0);
    });

    test('WU-55: Sort entries chronologically', () => {
        const result = calculateProgress([
            { weight: 68, date: '2026-12-07' },
            { weight: 75, date: '2026-12-01' },
            { weight: 72, date: '2026-12-04' }
        ]);

        expect(result.startingWeight).toBe(75);
        expect(result.currentWeight).toBe(68);
    });

    test('WU-56: Calculate lowest and highest weight', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 65, date: '2026-12-02' },
            { weight: 75, date: '2026-12-03' }
        ]);

        expect(result.lowestWeight).toBe(65);
        expect(result.highestWeight).toBe(75);
    });

    test('WU-57: Calculate average weight', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 72, date: '2026-12-02' },
            { weight: 74, date: '2026-12-03' }
        ]);

        expect(result.averageWeight).toBe(72);
    });

    test('WU-58: Round average correctly', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 70, date: '2026-12-02' },
            { weight: 71, date: '2026-12-03' }
        ]);

        expect(result.averageWeight).toBe(70.33);
    });

    test('WU-59: Round percentage change correctly', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 69, date: '2026-12-07' }
        ]);

        expect(result.percentageChange).toBe(-1.43);
    });

    test('WU-60: Count total entries', () => {
        const result = calculateProgress([
            { weight: 70, date: '2026-12-01' },
            { weight: 69, date: '2026-12-02' },
            { weight: 68, date: '2026-12-03' }
        ]);

        expect(result.totalEntries).toBe(3);
    });

    test('WU-61: Do not mutate original array', () => {
        const entries = [
            { weight: 68, date: '2026-12-07' },
            { weight: 70, date: '2026-12-01' }
        ];

        const original = JSON.stringify(entries);

        calculateProgress(entries);

        expect(JSON.stringify(entries)).toBe(original);
    });

    test.each([
        ['WU-62', null],
        ['WU-63', undefined],
        ['WU-64', {}],
        ['WU-65', 'invalid']
    ])('%s: Reject non-array input', (id, input) => {
        expect(() => calculateProgress(input))
            .toThrow(TypeError);
    });

    test('WU-66: Reject invalid weight inside history', () => {
        expect(() => calculateProgress([
            { weight: -10, date: '2026-12-01' }
        ])).toThrow(RangeError);
    });
});
