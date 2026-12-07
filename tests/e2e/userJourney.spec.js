
const { test, expect } = require('@playwright/test');
const { randomUUID } = require('crypto');

const password = 'CoreNest@Test2026!';

function newUser() {
    return {
        name: 'CoreNest E2E User',
        email: `e2e-${randomUUID()}@example.com`,
        password,
        confirmPassword: password
    };
}

async function registerAndLogin(page) {
    const user = newUser();

    await page.goto('/register.html');

    await page.locator('#name').fill(user.name);
    await page.locator('#mail').fill(user.email);
    await page.locator('#pass').fill(user.password);
    await page.locator('#confirmpass').fill(user.password);

    await page.locator('#registerForm button[type="submit"]').click();

    await expect(page).toHaveURL(/\/login\.html$/);

    await page.locator('#mail').fill(user.email);
    await page.locator('#pass').fill(user.password);

    await page.locator('#loginForm button[type="submit"]').click();

    await expect(page).toHaveURL(/\/index\.html$/);

    const profile = await page.request.get('/api/me');

    expect(profile.status()).toBe(200);

    return user;
}

test.describe('CoreNest End-to-End User Journeys', () => {

    test('E2E-01: Register and login successfully', async ({ page }) => {
        await registerAndLogin(page);

        await page.reload();

        const response = await page.request.get('/api/me');

        expect(response.status()).toBe(200);
    });

    test('E2E-02: Reject incorrect login credentials', async ({ page }) => {
        await page.goto('/login.html');

        await page.locator('#mail').fill(
            `unknown-${randomUUID()}@example.com`
        );

        await page.locator('#pass').fill('WrongPassword123');

        await page.locator('#loginForm button[type="submit"]').click();

        await expect(page.locator('#authMessage')).not.toBeEmpty();

        await expect(page).toHaveURL(/\/login\.html$/);

        const response = await page.request.get('/api/me');

        expect(response.status()).toBe(401);
    });

    test('E2E-03: Reject mismatched registration passwords', async ({ page }) => {
        const user = newUser();

        await page.goto('/register.html');

        await page.locator('#name').fill(user.name);
        await page.locator('#mail').fill(user.email);
        await page.locator('#pass').fill(user.password);
        await page.locator('#confirmpass').fill('DifferentPassword123');

        await page.locator('#registerForm button[type="submit"]').click();

        await expect(page.locator('#authMessage')).not.toBeEmpty();

        await expect(page).toHaveURL(/\/register\.html$/);
    });

    test('E2E-04: Generate personalized workout recommendation', async ({ page }) => {
        await registerAndLogin(page);

        await page.goto('/Generate.html');

        await page.locator('#height').fill('175');
        await page.locator('#weight').fill('70');

        await page.locator('#experience').selectOption('beginner');
        await page.locator('#break').selectOption('no');
        await page.locator('#location').selectOption('gym');
        await page.locator('#gender').selectOption('male');

        await expect(page.locator('#submitBtn')).toBeEnabled();

        await page.locator('#submitBtn').click();

        await expect(page.locator('#recommendationContainer')).toBeVisible();

        await expect(page.locator('#bmiValue')).toContainText('22.86');

        await expect(page.locator('#workoutResult')).toBeVisible();

        await expect(
            page.locator('#exerciseList tr').first()
        ).toBeVisible();
    });

    test('E2E-05: Save body weight and verify persistence', async ({ page }) => {
        await registerAndLogin(page);

        await page.goto('/WeightLogger.html');

        await page.locator('#weight').fill('70.5');
        await page.locator('#logDate').fill('2026-12-01');

        await page.locator('#saveWeightButton').click();

        await expect(page.locator('#weightHistory')).toContainText('70.5');

        await expect(page.locator('#totalEntries')).toHaveText('1');

        await page.reload();

        await expect(page.locator('#weightHistory')).toContainText('70.5');

        await expect(page.locator('#currentWeight')).toContainText('70.5');
    });

    test('E2E-06: Calculate weight progress', async ({ page }) => {
        await registerAndLogin(page);

        await page.goto('/WeightLogger.html');

        await page.locator('#weight').fill('75');
        await page.locator('#logDate').fill('2026-12-01');
        await page.locator('#saveWeightButton').click();

        await expect(page.locator('#totalEntries')).toHaveText('1');

        await page.locator('#weight').fill('70');
        await page.locator('#logDate').fill('2026-12-07');
        await page.locator('#saveWeightButton').click();

        await expect(page.locator('#totalEntries')).toHaveText('2');

        await expect(page.locator('#startingWeight')).toContainText('75');

        await expect(page.locator('#currentWeight')).toContainText('70');

        await expect(page.locator('#totalChange')).toContainText('-5');

        await expect(page.locator('#averageWeight')).toContainText('72.5');
    });

    test('E2E-07: Log workout and calculate volume', async ({ page }) => {
        await registerAndLogin(page);

        await page.goto('/WorkoutLogger.html');

        await page.locator('#exerciseInput').fill('Bench Press');
        await page.locator('#weightInput').fill('60');
        await page.locator('#setsInput').fill('3');
        await page.locator('#repsInput').fill('10');
        await page.locator('#dateInput').fill('2026-12-07');

        await page.locator('#notesInput').fill('Automated browser test');

        await page.locator('#saveWorkoutBtn').click();

        await expect(page.locator('#workoutLogBody')).toContainText('Bench Press');

        await expect(page.locator('#totalWorkouts')).toHaveText('1');

        await expect(page.locator('#totalSets')).toHaveText('3');

        await expect(page.locator('#totalReps')).toHaveText('30');

        await expect(page.locator('#totalVolume')).toHaveText(
            /1,?800(?:\.00)?\s*kg/
        );

        await page.reload();

        await expect(page.locator('#workoutLogBody')).toContainText('Bench Press');
    });

    test('E2E-08: Logout invalidates authenticated session', async ({ page }) => {
        await registerAndLogin(page);

        const logout = await page.request.post('/api/logout', {
            data: {}
        });

        expect(logout.ok()).toBe(true);

        const profile = await page.request.get('/api/me');
        const weights = await page.request.get('/api/weights');
        const workouts = await page.request.get('/api/workout-logs');

        expect(profile.status()).toBe(401);
        expect(weights.status()).toBe(401);
        expect(workouts.status()).toBe(401);
    });
});
