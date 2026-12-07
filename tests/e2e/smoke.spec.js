
const { test, expect } = require('@playwright/test');

test.describe('CoreNest Frontend Smoke Testing', () => {

    test('SM-01: Homepage loads successfully', async ({ page }) => {
        const response = await page.goto('/');

        expect(response.status()).toBe(200);

        await expect(
            page.locator('#page1 h1')
        ).toHaveText('Unleash Your Potential');
    });

    test('SM-02: Login page loads', async ({ page }) => {
        const response = await page.goto('/login.html');

        expect(response.status()).toBe(200);

        await expect(
            page.locator('input[type="password"]').first()
        ).toBeVisible();
    });

    test('SM-03: Registration page loads', async ({ page }) => {
        const response = await page.goto('/register.html');

        expect(response.status()).toBe(200);

        await expect(
            page.locator('input[type="email"]').first()
        ).toBeVisible();
    });

    test('SM-04: Weight Logger page is served', async ({ request }) => {
        const response = await request.get('/WeightLogger.html');

        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('weightForm');
    });

    test('SM-05: Workout Logger page is served', async ({ request }) => {
        const response = await request.get('/WorkoutLogger.html');

        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('workoutLogForm');
    });

    test('SM-06: Workout Generator page is served', async ({ request }) => {
        const response = await request.get('/Generate.html');

        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('workoutForm');
    });

    test('SM-07: Testimonials page is served', async ({ request }) => {
        const response = await request.get('/Reviews.html');

        expect(response.status()).toBe(200);
    });

    test('SM-08: Legacy Workout Logger URL works', async ({ request }) => {
        const response = await request.get('/WorkoutLoggerr.html');

        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('workoutLogForm');
    });

    test('SM-09: Unknown page returns 404', async ({ request }) => {
        const response = await request.get('/nonexistent-page.html');

        expect(response.status()).toBe(404);
    });

    test('SM-10: Anonymous profile access is rejected', async ({ request }) => {
        const response = await request.get('/api/me');

        expect(response.status()).toBe(401);
    });

    test('SM-11: Anonymous weight access is rejected', async ({ request }) => {
        const response = await request.get('/api/weights');

        expect(response.status()).toBe(401);
    });

    test('SM-12: Anonymous workout access is rejected', async ({ request }) => {
        const response = await request.get('/api/workout-logs');

        expect(response.status()).toBe(401);
    });

    test('SM-13: Homepage JavaScript has no uncaught errors', async ({ page }) => {
        const errors = [];

        page.on('pageerror', error => {
            errors.push(error.message);
        });

        await page.goto('/', { waitUntil: 'load' });

        await expect(page.locator('#page1 h1')).toBeVisible();

        expect(errors).toEqual([]);
    });

    test('SM-14: GSAP initializes on homepage', async ({ page }) => {
        await page.goto('/', { waitUntil: 'load' });

        await expect.poll(async () => {
            return page.evaluate(() =>
                typeof window.gsap !== 'undefined'
            );
        }).toBe(true);
    });

    test('SM-15: Homepage Generate Plan navigation', async ({ page }) => {
        await page.goto('/');

        await page.locator('#generate').click();

        await expect(page).toHaveURL(
            /\/(Generate|login)\.html(?:[?#].*)?$/
        );
    });
});
