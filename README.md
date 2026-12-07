## Workout Generator Module

The Workout Generator provides personalized fitness recommendations based on user measurements, fitness experience, recent workout breaks and preferred workout location.

### Features

- Server-side BMI calculation and classification.
- Personalized home and gym workout recommendations.
- Training volume adjustment based on experience and recent workout breaks.
- Frontend and backend input validation.
- PostgreSQL-based recommendation storage.
- Session-based authentication and user-specific data isolation.
- Automatic restoration of previously saved recommendations.
- Workout history retrieval through REST API endpoints.

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/workouts/generate` | Generate and save a workout recommendation |
| GET | `/api/workouts/latest` | Retrieve the latest saved recommendation |
| GET | `/api/workouts/history` | Retrieve the authenticated user's workout history |

All workout endpoints require authentication.

### Automated Testing

The project uses Jest and Supertest to perform automated unit, integration and regression testing.

| Test Suite | Passed | Failed | Total |
|---|---:|---:|---:|
| Authentication | 9 | 0 | 9 |
| Workout Generator Unit Tests | 49 | 0 | 49 |
| Workout Generator Integration Tests | 39 | 0 | 39 |
| **Total** | **97** | **0** | **97** |

The combined regression test run achieved a 100% test pass rate.

### Backend Code Coverage

| File | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| app.js | 89.55% | 76% | 93.75% | 100% |
| workoutRoutes.js | 96.42% | 83.33% | 100% | 96.29% |
| workoutService.js | 100% | 100% | 100% | 100% |
| **Overall** | **93.27%** | **84.88%** | **96%** | **98.92%** |

Coverage statistics apply to the measured backend files and do not represent frontend browser coverage.

### Testing Strategy

The automated tests verify:

- Accurate BMI calculations and classification boundaries.
- Rejection of negative, zero, missing and invalid inputs.
- Correct workout recommendations.
- Prevention of unintended state changes.
- Database persistence and integrity constraints.
- Authentication and session security.
- Isolation of user-specific workout records.
- Prevention of unauthorized record ownership changes.
- Regression testing of existing authentication functionality.

Integration tests use a dedicated PostgreSQL test database named `corenest_test`. Temporary test accounts and their associated recommendations are removed after testing.

### Running Tests

Run all automated tests:

```bash
npm test
```

Run Workout Generator unit tests:

```bash
npm test -- tests/workout.unit.test.js
```

Run Workout Generator integration tests:

```bash
npm test -- tests/workout.integration.test.js
```

Generate the coverage report:

```bash
npm test -- --coverage
```

### Testing Evidence

Testing reports are available in the `experiments/results/` directory:

- `authentication-final-coverage.txt`
- `workout-unit-initial.txt`
- `workout-integration-initial.txt`
- `final-coverage.txt`

### Continuous Integration

GitHub Actions is configured to automatically execute automated tests using Node.js and a dedicated PostgreSQL service. The expanded Workout Generator test suite will be verified in the CI/CD pipeline after the changes are pushed to GitHub.

---

## Testimonials Module

The Testimonials module (`Frontend/Reviews.html`, `Frontend/Reviews.css`, `Frontend/Reviews.js`, `Backend/testimonialRoutes.js`, `Backend/testimonialService.js`) lets CoreNest members share verified transformation stories and browse community ratings.

### Features

- Public community feed with live average rating, 5-star percentage, and interactive star-rating distribution bars.
- Category filtering (`workout_generator`, `weight_logger`, `workout_logger`, `nutrition`, `overall`), search, sorting (`newest`, `highest`, `helpful`), and pagination.
- Authenticated testimonial creation, editing, and deletion with strict server-side ownership checks and input validation.
- Atomic per-user helpful voting (`testimonial_helpful_votes` table) preventing duplicate votes.
- Interactive star-rating picker, live card preview, character counter, and two-click inline delete confirmation.
- Optional local demo seed script at `Database/seed_testimonials.sql`.

### API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/testimonials` | Public | List testimonials with filters, search, sorting, pagination, and community stats |
| GET | `/api/testimonials/featured` | Public | Retrieve top featured and highest-rated testimonials |
| GET | `/api/testimonials/mine` | Required | Retrieve the authenticated user's testimonials |
| POST | `/api/testimonials` | Required | Publish a new testimonial |
| PUT | `/api/testimonials/:id` | Required | Update a testimonial owned by the authenticated user |
| DELETE | `/api/testimonials/:id` | Required | Delete a testimonial owned by the authenticated user |
| POST | `/api/testimonials/:id/helpful` | Required | Toggle a helpful vote on a testimonial |

### Running Testimonial Tests

Run testimonial unit and route tests locally (no PostgreSQL instance required):

```bash
npm test -- tests/testimonials.unit.test.js tests/testimonials.routes.test.js
```

Run PostgreSQL integration tests (requires `TEST_DATABASE_URL` pointing to `corenest_test`):

```bash
npm test -- tests/testimonials.integration.test.js
```

---

## Workout Logger Module

The Workout Logger lets authenticated users record their strength training sessions—exercise name, weight used, sets completed, reps performed, date, and optional notes—and view all logged workouts and summary statistics in a single place.

### Features

- Log exercises with weight (`0–1000 kg`, supporting `0 kg` for bodyweight exercises), sets (`1–100`), reps (`1–1000`), workout date, and optional notes.
- Automatic per-entry volume calculation (`weight × sets × reps`) and aggregate statistics (`totalWorkouts`, `totalSets`, `totalReps`, `totalVolume`, `uniqueExercises`, `heaviestWeight`, `lastWorkoutDate`).
- Single unified workout log dashboard (`Frontend/WorkoutLogger.html`, also served at `/WorkoutLoggerr.html`) with quick-pick exercise chips, live session volume preview, exercise/date filters, edit/delete actions, and a daily training volume chart.
- Frontend and backend validation with PostgreSQL `CHECK` constraints (`workout_logs` table in `Database/schema.sql`).
- Session-based authentication and user-specific data isolation.

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/workout-logs` | Retrieve all logged workouts and aggregate statistics for the authenticated user |
| POST | `/api/workout-logs` | Log a new workout entry |
| PUT | `/api/workout-logs/:id` | Update a workout entry owned by the authenticated user |
| DELETE | `/api/workout-logs/:id` | Delete a workout entry owned by the authenticated user |

All workout logger endpoints require authentication.

### Key Files

- Frontend: `Frontend/WorkoutLogger.html`, `Frontend/WorkoutLogger.css`, `Frontend/WorkoutLogger.js`
- Backend: `Backend/workoutLoggerService.js`, `Backend/workoutLoggerRoutes.js`, `Backend/app.js`
- Database: `Database/schema.sql` (`workout_logs` table and `workout_logs_user_idx` index)

### Running Workout Logger Tests

Run Workout Logger unit tests:

```bash
npm test -- tests/workoutLogger.unit.test.js
```

Run Workout Logger integration tests (requires `TEST_DATABASE_URL` pointing to `corenest_test`):

```bash
npm test -- tests/workoutLogger.integration.test.js
```

---

## Tobi AI Assistant

Tobi is CoreNest's AI fitness assistant, powered by a JotForm AI Agent. It is available as a floating chat widget in the bottom-right corner of every page: Home, Login, Register, Workout Generator, Testimonials, Weight Logger and Workout Logger.

### Features

- Loaded once per page through a shared component, with guards against duplicate widget instances.
- Per-user conversation isolation: each logged-in user (resolved through `/api/me`) and guests keep separate chat histories in the browser, and a user's conversation is set aside on logout so the next person can't see it.
- No personal user data (name or email) is sent to the third-party widget; only an internal owner key is used locally.
- The home page "Chatbot" card and the "Ask CoreNest" footer links open Tobi directly (any element with the `data-open-tobi` attribute). If the widget hasn't loaded yet, Tobi's standalone page opens in a new tab.
- Consistent positioning and responsive sizing on desktop and mobile, and a normal cursor over the widget even when the custom cursor is active.

### Key Files

- `Frontend/components/chatbot.js`: loads the widget, handles conversation isolation and `data-open-tobi` links
- `Frontend/components/chatbot.css`: widget positioning and responsive styles

### Adding Tobi to a New Page

Include the shared stylesheet and script:

```html
<link rel="stylesheet" href="/components/chatbot.css">
<script src="/components/chatbot.js" defer></script>
```

To make any link or button open Tobi, add the `data-open-tobi` attribute:

```html
<a href="#" data-open-tobi>Ask CoreNest</a>
```
