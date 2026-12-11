import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('week keeps metrics visible, expands coaching notes, and previews strength without navigation', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	await page.goto('/week');
	const run = page
		.locator('.session')
		.filter({ has: page.locator('.session-mark.run') })
		.first();
	await expect(run.locator('.session-metrics')).toContainText(/Easy aerobic|Uphill intervals/);
	await expect(run.locator('.session-metrics')).toContainText('mi');
	await expect(run.locator('.session-metrics')).toContainText('ft gain');
	await expect(run.locator('.session-full-details')).toBeHidden();
	await expect(run.getByRole('button', { name: 'Log workout', exact: true })).toBeVisible();
	await run.locator('summary').tap();
	await expect(run.locator('.session-full-details')).toBeVisible();
	await expect(run.locator('.session-full-details')).toContainText('Treadmill:');
	await run.locator('summary').tap();
	await expect(run.locator('.session-full-details')).toBeHidden();
	await expect(run.locator('h3')).toHaveCSS('font-size', '16px');
	await expect(run.locator('.session-metrics')).toHaveCSS('font-size', '15px');
	await run.getByRole('button', { name: 'Log workout', exact: true }).tap();
	await expect(page.getByLabel('Actual distance')).toHaveCSS('font-size', '16px');
	await page.keyboard.press('Escape');
	const documents: string[] = [];
	page.on('request', (request) => {
		if (request.resourceType() === 'document') documents.push(request.url());
	});
	const trigger = page.getByRole('button', { name: 'View exercises', exact: true }).first();
	await trigger.tap();
	const preview = page.getByRole('dialog');
	await expect(preview.getByRole('heading', { name: 'Goblet squat', exact: true })).toBeVisible();
	await expect(
		preview.getByRole('heading', { name: 'Kettlebell deadlift', exact: true })
	).toBeVisible();
	await expect(preview.getByText('6–8 reps', { exact: true }).first()).toBeVisible();
	await expect(page).toHaveURL(/\/week$/);
	await page.screenshot({ path: 'test-results/strength-preview-mobile.png' });
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await trigger.tap();
	await preview.getByRole('button', { name: 'Close exercise preview', exact: true }).tap();
	await trigger.tap();
	await preview.getByRole('button', { name: 'Start guided workout', exact: true }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
	await page.getByRole('button', { name: 'Save progress and close guide' }).tap();
	expect(documents).toEqual([]);
	await run.scrollIntoViewIfNeeded();
	await page.screenshot({ path: 'test-results/week-mobile-compact.png' });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
});

for (const mode of ['browser', 'installed'] as const) {
	test(`${mode} applies the correct viewport and gesture behavior across routes`, async ({
		page
	}) => {
		if (mode === 'installed')
			await page.addInitScript(() =>
				Object.defineProperty(navigator, 'standalone', { get: () => true })
			);
		await page.goto('/');
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		const viewport = page.locator('head meta[name="viewport"]');
		await expect(viewport).toHaveCount(1);
		if (mode === 'installed') {
			await expect(viewport).toHaveAttribute('content', /user-scalable=no/);
			await expect(page.locator('html')).toHaveCSS('touch-action', 'pan-x pan-y');
		} else {
			await expect(viewport).not.toHaveAttribute('content', /user-scalable=no|maximum-scale/);
			await expect(page.locator('html')).toHaveCSS('touch-action', 'auto');
		}
		const gestures = await page.evaluate(() => {
			const pinch = new Event('gesturestart', { bubbles: true, cancelable: true });
			const wheel = new WheelEvent('wheel', { ctrlKey: true, cancelable: true, bubbles: true });
			const key = new KeyboardEvent('keydown', {
				ctrlKey: true,
				key: '+',
				cancelable: true,
				bubbles: true
			});
			const scroll = new WheelEvent('wheel', { deltaY: 100, cancelable: true, bubbles: true });
			for (const event of [pinch, wheel, key, scroll]) document.body.dispatchEvent(event);
			return [pinch, wheel, key, scroll].map((event) => event.defaultPrevented);
		});
		expect(gestures).toEqual(
			mode === 'installed' ? [true, true, true, false] : [false, false, false, false]
		);
		await page
			.getByRole('link', { name: mode === 'installed' ? 'Week' : 'This week', exact: true })
			.click();
		await expect(viewport).toHaveCount(1);
		if (mode === 'installed') await expect(viewport).toHaveAttribute('content', /maximum-scale=1/);
		const cdp = await page.context().newCDPSession(page);
		await expect(page).toHaveURL(/\/week$/);
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [
				{ x: 140, y: 400, id: 0 },
				{ x: 240, y: 400, id: 1 }
			]
		});
		for (let index = 1; index <= 6; index++)
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [
					{ x: 140 - index * 10, y: 400, id: 0 },
					{ x: 240 + index * 10, y: 400, id: 1 }
				]
			});
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		if (mode === 'installed') {
			expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
			const scroll = await page.evaluate(() => window.scrollY);
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchStart',
				touchPoints: [{ x: 190, y: 500, id: 0 }]
			});
			for (let index = 1; index <= 6; index++)
				await cdp.send('Input.dispatchTouchEvent', {
					type: 'touchMove',
					touchPoints: [{ x: 190, y: 500 - index * 40, id: 0 }]
				});
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
			await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scroll);
		} else
			await expect
				.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1))
				.toBeGreaterThan(1);
	});
}
