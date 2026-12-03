
// ======================================
// CoreNest Workout Generator
// ======================================

const form = document.getElementById('workoutForm');
const submitBtn = document.getElementById('submitBtn');
const formMessage = document.getElementById('formMessage');

const recommendationContainer =
    document.getElementById('recommendationContainer');

const workoutResult =
    document.getElementById('workoutResult');

const generateWorkoutBtn =
    document.getElementById('generateWorkout');

const logoutBtn = document.getElementById('logoutBtn');

let currentRecommendation = null;
let authenticated = false;

// ======================================
// API Request Helper
// ======================================

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        const error = new Error(
            data.message || 'Something went wrong'
        );

        error.status = response.status;

        throw error;
    }

    return data;
}

// ======================================
// Status Messages
// ======================================

function showMessage(message, type = '') {
    formMessage.textContent = message;
    formMessage.className = type;
}

function handleUnauthorized() {
    authenticated = false;
    currentRecommendation = null;

    submitBtn.disabled = true;

    form.reset();

    recommendationContainer.hidden = true;
    workoutResult.hidden = true;

    document.getElementById('welcomeMessage').textContent = '';

    showMessage(
        'Please log in through the homepage first.',
        'error'
    );
}

// ======================================
// Check User Authentication
// ======================================

async function initializePage() {
    submitBtn.disabled = true;

    try {
        const user = await apiRequest('/api/me');

        authenticated = true;

        document.getElementById(
            'welcomeMessage'
        ).textContent = `Welcome, ${user.name}!`;

        await loadLatestRecommendation();

        submitBtn.disabled = false;

    } catch (error) {
        if (error.status === 401) {
            handleUnauthorized();
        } else {
            showMessage(
                'Unable to connect to the server.',
                'error'
            );
        }
    }
}

// ======================================
// Load Saved Recommendation
// ======================================

async function loadLatestRecommendation() {
    try {
        const saved = await apiRequest(
            '/api/workouts/latest'
        );

        // Convert database fields into frontend fields
        const recommendation = {
            id: saved.id,
            height: Number(saved.height_cm),
            weight: Number(saved.weight_kg),
            experience: saved.experience,
            break: saved.recent_break ? 'yes' : 'no',
            location: saved.workout_location,
            gender: saved.gender,
            bmi: Number(saved.bmi),
            category: saved.bmi_category,
            goal: saved.recommended_goal,
            workout: saved.workout_plan,
            created_at: saved.created_at
        };

        // Restore previously submitted form values
        document.getElementById('height').value =
            recommendation.height;

        document.getElementById('weight').value =
            recommendation.weight;

        document.getElementById('experience').value =
            recommendation.experience;

        document.getElementById('break').value =
            recommendation.break;

        document.getElementById('location').value =
            recommendation.location;

        document.getElementById('gender').value =
            recommendation.gender;

        displayRecommendation(recommendation);

        document.getElementById('savedStatus').textContent =
            'Your previous recommendation has been restored.';

    } catch (error) {
        // A new user may not have a saved recommendation
        if (error.status === 404) {
            return;
        }

        throw error;
    }
}

// ======================================
// Submit Workout Form
// ======================================

form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!authenticated || submitBtn.disabled) {
        return;
    }

    if (!form.reportValidity()) {
        return;
    }

    const input = {
        height: Number(
            document.getElementById('height').value
        ),

        weight: Number(
            document.getElementById('weight').value
        ),

        experience:
            document.getElementById('experience').value,

        break:
            document.getElementById('break').value,

        location:
            document.getElementById('location').value,

        gender:
            document.getElementById('gender').value
    };

    // Frontend validation
    if (
        !Number.isFinite(input.height) ||
        input.height < 100 ||
        input.height > 250
    ) {
        showMessage(
            'Height must be between 100 and 250 cm.',
            'error'
        );

        return;
    }

    if (
        !Number.isFinite(input.weight) ||
        input.weight < 25 ||
        input.weight > 350
    ) {
        showMessage(
            'Weight must be between 25 and 350 kg.',
            'error'
        );

        return;
    }

    submitBtn.disabled = true;
    logoutBtn.disabled = true;
    submitBtn.textContent = 'Generating...';

    showMessage('');

    try {
        const recommendation = await apiRequest(
            '/api/workouts/generate',
            {
                method: 'POST',
                body: JSON.stringify(input)
            }
        );

        displayRecommendation(recommendation);

        showMessage(
            'Recommendation generated successfully!',
            'success'
        );

        document.getElementById('savedStatus').textContent =
            'Your recommendation has been saved to your account.';

        recommendationContainer.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

    } catch (error) {
        if (error.status === 401) {
            handleUnauthorized();
        } else {
            showMessage(error.message, 'error');
        }

    } finally {
        submitBtn.disabled = !authenticated;
        logoutBtn.disabled = false;
        submitBtn.textContent = 'Generate Recommendation';
    }
});

// ======================================
// Display BMI and Recommendation
// ======================================

function displayRecommendation(recommendation) {
    currentRecommendation = recommendation;

    document.getElementById('bmiValue').textContent =
        Number(recommendation.bmi).toFixed(2);

    document.getElementById('bmiCategory').textContent =
        recommendation.category;

    document.getElementById('recommendedGoal').textContent =
        recommendation.goal;

    recommendationContainer.hidden = false;

    // Hide previous workout until user requests new plan
    workoutResult.hidden = true;

    document.getElementById('exerciseList').replaceChildren();
}

// ======================================
// Display Workout Plan
// ======================================

generateWorkoutBtn.addEventListener('click', () => {
    if (!authenticated || !currentRecommendation) {
        return;
    }

    const workout = currentRecommendation.workout;

    document.getElementById('workoutTitle').textContent =
        workout.title;

    document.getElementById('workoutFrequency').textContent =
        `Recommended frequency: ${workout.daysPerWeek} days per week`;

    const exerciseList =
        document.getElementById('exerciseList');

    exerciseList.replaceChildren();

    workout.exercises.forEach(exercise => {
        const row = document.createElement('tr');

        const name = document.createElement('td');
        name.textContent = exercise.name;

        const sets = document.createElement('td');
        sets.textContent = exercise.sets;

        const reps = document.createElement('td');
        reps.textContent = exercise.reps;

        row.append(name, sets, reps);

        exerciseList.appendChild(row);
    });

    document.getElementById('workoutGuidance').textContent =
        workout.guidance;

    document.getElementById('cardioGuidance').textContent =
        workout.cardio;

    document.getElementById('safetyGuidance').textContent =
        workout.safety;

    workoutResult.hidden = false;

    workoutResult.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
});

// ======================================
// Logout
// ======================================

logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    submitBtn.disabled = true;

    try {
        await apiRequest('/api/logout', {
            method: 'POST',
            body: JSON.stringify({})
        });

        authenticated = false;
        currentRecommendation = null;

        form.reset();

        recommendationContainer.hidden = true;
        workoutResult.hidden = true;

        window.location.href = '/';

    } catch (error) {
        showMessage(
            'Logout failed. Please try again.',
            'error'
        );

        logoutBtn.disabled = false;
        submitBtn.disabled = !authenticated;
    }
});

// Clear private UI when restored from browser history
window.addEventListener('pageshow', event => {
    if (event.persisted) {
        handleUnauthorized();
        initializePage();
    }
});

// ======================================
// Initialize Workout Generator
// ======================================

initializePage();
