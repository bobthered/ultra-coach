import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('workout actions stay in reach and switching to FIT keeps the manual draft', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
	await page.goto('/');
	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	const tabs = page.getByRole('navigation', { name: 'App navigation' });
	await expect(tabs).toBeVisible();
	const training = page.getByRole('region', { name: 'Today’s training' });
	await expect(training.getByRole('button', { name: 'Start guided workout' })).toBeInViewport({
		ratio: 1
	});
	await tabs.getByRole('link', { name: 'Day', exact: true }).tap();
	const log = page.getByRole('button', { name: 'Log workout', exact: true }).first();
	await expect(log).toBeInViewport({ ratio: 1 });
	await log.tap();
	const dialog = page.getByRole('dialog');
	const distance = dialog.getByLabel('Actual distance');
	const save = dialog.getByRole('button', { name: 'Save workout' });
	const fit = dialog.getByText('Import activity from COROS', { exact: true });
	await distance.fill('3.7');
	await expect(save).toBeInViewport({ ratio: 1 });
	await fit.tap();
	await expect(dialog.getByLabel('Paste copied FIT activity')).toBeVisible();
	await expect(save).toBeHidden();
	await fit.tap();
	await expect(distance).toHaveValue('3.7');
	await dialog.getByLabel('Duration').fill('42');
	await save.tap();
	await expect(page.getByRole('status').filter({ hasText: 'Workout logged' })).toBeInViewport();
	await expect(page.getByText(/Recorded: 42 min/)).toBeVisible();
});

test('narrow phones keep navigation and content inside the screen on every route', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	for (const route of [
		'/',
		'/day',
		'/week',
		'/build',
		'/strength',
		'/journal',
		'/settings',
		'/settings/device',
		'/settings/heart-rate',
		'/settings/training',
		'/settings/strength'
	]) {
		await page.goto(route);
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		const tabs = page.getByRole('navigation', { name: 'Mobile navigation' });
		await expect(tabs.locator('[aria-current=page]')).toHaveCount(1);
		expect(
			await tabs
				.getByRole('link')
				.evaluateAll((links) =>
					links.every(
						(link) =>
							link.clientWidth >= 44 &&
							link.clientHeight >= 44 &&
							link.scrollWidth <= link.clientWidth
					)
				),
			route
		).toBe(true);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
			route
		).toBe(true);
	}
});

test('plan shortcuts reveal each chart and all weeks fit without sideways scrolling', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto('/build');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	const nav = page.getByRole('navigation', { name: 'Plan sections' });
	for (const [link, heading] of [
		['Progress', '#progress-title'],
		['HR load', '#training-load-title'],
		['Mileage', '#chart-title'],
		['All weeks', '#all-weeks caption']
	]) {
		await nav.getByRole('link', { name: link, exact: true }).tap();
		await expect(page.locator(heading)).toBeInViewport();
		await expect
			.poll(async () => (await page.locator(heading).boundingBox())!.y)
			.toBeGreaterThanOrEqual((await nav.boundingBox())!.height);
	}
	expect(
		await page
			.locator('#all-weeks')
			.evaluate((element) => element.scrollWidth <= element.clientWidth)
	).toBe(true);
	await page.getByRole('link', { name: 'Open week 2', exact: true }).tap();
	await expect(page.locator('.week-selector')).toContainText('Week 02');
	await page.getByRole('link', { name: 'Mileage chart', exact: true }).tap();
	await expect(page.locator('#chart-title')).toBeInViewport();
	await expect(page.locator('.chart-caption')).toContainText('Week 2');
});
