CREATE TABLE IF NOT EXISTS users (
 id SERIAL PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 email VARCHAR(254) UNIQUE NOT NULL,
 password_hash TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS "session" (
 sid VARCHAR NOT NULL PRIMARY KEY,
 sess JSON NOT NULL,
 expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expire_idx ON "session" (expire);


-- Workout Generator table
CREATE TABLE IF NOT EXISTS workout_recommendations (
    id SERIAL PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    height_cm NUMERIC NOT NULL
        CHECK (height_cm BETWEEN 100 AND 250),

    weight_kg NUMERIC NOT NULL
        CHECK (weight_kg BETWEEN 25 AND 350),

    experience VARCHAR(20) NOT NULL
        CHECK (experience IN (
            'beginner', 'intermediate', 'pro'
        )),

    recent_break BOOLEAN NOT NULL,

    workout_location VARCHAR(10) NOT NULL
        CHECK (workout_location IN ('home', 'gym')),

    gender VARCHAR(10) NOT NULL
        CHECK (gender IN ('male', 'female', 'other')),

    bmi NUMERIC(6,2) NOT NULL
        CHECK (bmi > 0),

    bmi_category VARCHAR(30) NOT NULL,

    recommended_goal TEXT NOT NULL,

    workout_plan JSONB NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Improve user-specific recommendation retrieval
CREATE INDEX IF NOT EXISTS workout_user_idx
ON workout_recommendations (
    user_id, created_at DESC, id DESC
);

-- Workout Logger table
CREATE TABLE IF NOT EXISTS workout_logs (
    id SERIAL PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    workout_date DATE NOT NULL DEFAULT CURRENT_DATE,

    exercise_name VARCHAR(100) NOT NULL
        CHECK (char_length(btrim(exercise_name)) BETWEEN 1 AND 100),

    weight_kg NUMERIC(6,2) NOT NULL
        CHECK (weight_kg >= 0 AND weight_kg <= 1000),

    sets INTEGER NOT NULL
        CHECK (sets BETWEEN 1 AND 100),

    reps INTEGER NOT NULL
        CHECK (reps BETWEEN 1 AND 1000),

    notes VARCHAR(300) NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Improve user-specific workout log retrieval
CREATE INDEX IF NOT EXISTS workout_logs_user_idx
ON workout_logs (
    user_id, workout_date DESC, created_at DESC, id DESC
);
