
const limits = {
  height: [100, 250],
  weight: [25, 350]
};

const options = {
  experience: ['beginner', 'intermediate', 'pro'],
  break: ['yes', 'no'],
  location: ['home', 'gym'],
  gender: ['male', 'female', 'other']
};

function generateWorkout(input) {
  const data = {};

  // Validate height and weight
  for (const [key, [min, max]] of Object.entries(limits)) {
    const value = input?.[key];

    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      throw new RangeError(
        `${key} must be a number between ${min} and ${max}`
      );
    }

    data[key] = value;
  }

  // Validate dropdown selections
  for (const [key, values] of Object.entries(options)) {
    if (!values.includes(input?.[key])) {
      throw new RangeError(`Select a valid ${key}`);
    }

    data[key] = input[key];
  }

  // Calculate BMI
  const raw = data.weight / (data.height / 100) ** 2;
  const bmi = Number(raw.toFixed(2));

  // Determine BMI category
  const category =
    raw < 18.5 ? 'Underweight' :
    raw < 25 ? 'Normal weight' :
    raw < 30 ? 'Overweight' :
    'Obesity range';

  // Determine recommended fitness goal
  const goal =
    raw < 18.5
      ? 'Build strength and discuss healthy weight with a clinician'
      : raw < 25
      ? 'Build strength and improve fitness'
      : 'Improve conditioning and strength';

  // Adjust workout intensity
  const returning = data.break === 'yes';

  const beginner =
    returning || data.experience === 'beginner';

  const sets = beginner ? 2 : 3;

  // Select exercises based on workout location
  const exercises =
    data.location === 'home'
      ? [
          'Chair squat',
          'Incline push-up',
          'Glute bridge',
          'Bird dog',
          'Standing calf raise'
        ]
      : [
          'Leg press',
          'Machine chest press',
          'Seated cable row',
          'Leg curl',
          'Lat pulldown'
        ];

  // Generate workout plan
  const workout = {
    title: `${beginner ? 'Foundational' : 'Progressive'} full-body workout — ${data.location}`,

    daysPerWeek: beginner ? 2 : 3,

    exercises: exercises.map(name => ({
      name,
      sets,
      reps: '8–12'
    })),

    guidance: returning
      ? 'Restart gently after your break; increase gradually.'
      : 'Use controlled technique and increase difficulty gradually.',

    cardio:
      'Add comfortable walking or other moderate activity as tolerated.',

    safety:
      'Adult general fitness guidance only. BMI is a screening measure, not a diagnosis or a measure of body fat. Rest between sessions and stop if you experience pain.'
  };

  return {
    ...data,
    bmi,
    category,
    goal,
    workout
  };
}

module.exports = { generateWorkout };
