
const {
    generateWorkout
} = require('../Backend/workoutService');

const validInput = {
    height: 175,
    weight: 70,
    experience: 'beginner',
    break: 'no',
    location: 'gym',
    gender: 'male'
};

// ======================================
// 1. BMI Calculation Tests
// ======================================

describe('BMI Calculation', () => {

    test('WG-01: Calculates correct BMI for 175 cm and 70 kg', () => {
        const result = generateWorkout(validInput);

        expect(result.bmi).toBe(22.86);
    });

    test('WG-02: Calculates correct BMI for 180 cm and 90 kg', () => {
        const result = generateWorkout({
            ...validInput,
            height: 180,
            weight: 90
        });

        expect(result.bmi).toBe(27.78);
    });

    test('WG-03: Supports decimal measurements', () => {
        const result = generateWorkout({
            ...validInput,
            height: 175.5,
            weight: 70.5
        });

        expect(result.bmi).toBe(22.89);
    });

    test.each([
        [18.49, 'Underweight'],
        [18.5, 'Normal weight'],
        [24.99, 'Normal weight'],
        [25, 'Overweight'],
        [29.99, 'Overweight'],
        [30, 'Obesity range']
    ])(
        'WG-04: BMI %s belongs to %s',
        (bmi, category) => {

            const result = generateWorkout({
                ...validInput,
                height: 200,
                weight: bmi * 4
            });

            expect(result.category).toBe(category);
        }
    );

});

// ======================================
// 2. Measurement Validation Tests
// ======================================

describe('Measurement Validation', () => {

    test.each([
        ['WG-05', { height: -175 }],
        ['WG-06', { height: 0 }],
        ['WG-07', { weight: -70 }],
        ['WG-08', { weight: 0 }],
        ['WG-09', { height: 'abc' }],
        ['WG-10', { weight: 'abc' }],
        ['WG-11', { height: NaN }],
        ['WG-12', { weight: Infinity }],
        ['WG-13', { height: 99 }],
        ['WG-14', { height: 251 }],
        ['WG-15', { weight: 24 }],
        ['WG-16', { weight: 351 }],
        ['WG-17', { height: '175' }],
        ['WG-18', { weight: null }]
    ])('%s: Rejects invalid measurements', (id, patch) => {

        expect(() => generateWorkout({
            ...validInput,
            ...patch
        })).toThrow(RangeError);

    });

    test('WG-19: Accepts minimum measurement limits', () => {
        expect(() => generateWorkout({
            ...validInput,
            height: 100,
            weight: 25
        })).not.toThrow();
    });

    test('WG-20: Accepts maximum measurement limits', () => {
        expect(() => generateWorkout({
            ...validInput,
            height: 250,
            weight: 350
        })).not.toThrow();
    });

});

// ======================================
// 3. Form Validation Tests
// ======================================

describe('Form Validation', () => {

    test.each([
        ['height'],
        ['weight'],
        ['experience'],
        ['break'],
        ['location'],
        ['gender']
    ])('WG-21: Rejects missing field %s', field => {

        const input = { ...validInput };

        delete input[field];

        expect(() => generateWorkout(input))
            .toThrow(RangeError);

    });

    test.each([
        ['WG-22', { experience: 'expert' }],
        ['WG-23', { break: 'maybe' }],
        ['WG-24', { location: 'unknown' }],
        ['WG-25', { gender: 'invalid' }]
    ])('%s: Rejects invalid dropdown selection', (id, patch) => {

        expect(() => generateWorkout({
            ...validInput,
            ...patch
        })).toThrow(RangeError);

    });

    test('WG-26: Rejects empty form', () => {
        expect(() => generateWorkout({}))
            .toThrow(RangeError);
    });

    test('WG-27: Rejects null input', () => {
        expect(() => generateWorkout(null))
            .toThrow(RangeError);
    });

});

// ======================================
// 4. Workout Recommendation Tests
// ======================================

describe('Workout Recommendation Logic', () => {

    test('WG-28: Generates correct beginner gym workout', () => {

        const result = generateWorkout(validInput);

        expect(result.workout.daysPerWeek).toBe(2);

        expect(result.workout.exercises).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    name: 'Leg press',
                    sets: 2
                })
            ])
        );

    });

    test('WG-29: Generates correct home workout', () => {

        const result = generateWorkout({
            ...validInput,
            location: 'home'
        });

        expect(result.workout.exercises).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    name: 'Chair squat'
                })
            ])
        );

        expect(result.workout.exercises).not.toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    name: 'Leg press'
                })
            ])
        );

    });

    test('WG-30: Intermediate user receives higher volume', () => {

        const result = generateWorkout({
            ...validInput,
            experience: 'intermediate'
        });

        expect(result.workout.daysPerWeek).toBe(3);

        result.workout.exercises.forEach(exercise => {
            expect(exercise.sets).toBe(3);
        });

    });

    test('WG-31: Advanced user receives progressive workout', () => {

        const result = generateWorkout({
            ...validInput,
            experience: 'pro'
        });

        expect(result.workout.daysPerWeek).toBe(3);

    });

    test('WG-32: Recent workout break reduces training volume', () => {

        const result = generateWorkout({
            ...validInput,
            experience: 'pro',
            break: 'yes'
        });

        expect(result.workout.daysPerWeek).toBe(2);

        result.workout.exercises.forEach(exercise => {
            expect(exercise.sets).toBe(2);
        });

    });

    test.each([
        'male',
        'female',
        'other'
    ])('WG-33: Generates workout for gender %s', gender => {

        const result = generateWorkout({
            ...validInput,
            gender
        });

        expect(result.workout.exercises.length)
            .toBeGreaterThan(0);

    });

});

// ======================================
// 5. Side Effect Tests
// ======================================

describe('Side Effect Prevention', () => {

    test('WG-34: Does not modify original input', () => {

        const input = { ...validInput };

        const original = { ...input };

        generateWorkout(input);

        expect(input).toEqual(original);

    });

    test('WG-35: Same input produces same recommendation', () => {

        const first = generateWorkout(validInput);

        const second = generateWorkout(validInput);

        expect(first).toEqual(second);

    });

    test('WG-36: Separate calls do not share workout state', () => {

        const first = generateWorkout(validInput);

        first.workout.exercises[0].sets = 999;

        const second = generateWorkout(validInput);

        expect(second.workout.exercises[0].sets).toBe(2);

    });

    test('WG-37: Invalid submission does not affect next valid submission', () => {

        expect(() => generateWorkout({
            ...validInput,
            weight: -70
        })).toThrow(RangeError);

        const result = generateWorkout(validInput);

        expect(result.bmi).toBe(22.86);

    });

});
