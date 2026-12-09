import { expect, test } from '@playwright/test';

test('logs actual work, persists it, and reloads the installed shell offline', async ({
	page,
	context
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	await page.getByRole('button', { name: 'Set my baseline' }).click();
	await page.getByLabel('Plan start').fill('2026-12-07');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
	await page.getByLabel('Actual distance').fill('4.2');
	await page.getByLabel('Actual elevation gain').fill('350');
	await page.getByLabel('Duration').fill('55');
	await page.getByLabel('Notes').fill('Trail loop. Fuel sat well.');
	await page.getByRole('button', { name: 'Save workout' }).click();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Training journal', exact: true }).click();
	await expect(page.getByText('Trail loop. Fuel sat well.')).toBeVisible();
	await context.setOffline(false);
	expect(errors).toEqual([]);
});

test('mobile layouts, dark appearance, plan browsing, and invalid imports', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/mobile-dark.png', fullPage: true });
	await page.getByRole('button', { name: 'Kettlebell strength', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Own the descent' })).toBeVisible();
	await page.getByRole('button', { name: 'The full build', exact: true }).click();
	await expect(page.getByRole('table')).toBeVisible();
	await page.locator('input[type=file]').setInputFiles({
		name: 'bad.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{"version":2}')
	});
	await expect(page.getByRole('status')).toContainText('not a valid Ultra Coach');
	await page.getByRole('button', { name: 'Dismiss message' }).click();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('button', { name: 'This week', exact: true }).click();
	await page.screenshot({ path: 'test-results/desktop-light.png', fullPage: true });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
});

test('manifest and icons are served with installable dimensions', async ({ request }) => {
	const manifestResponse = await request.get('/manifest.webmanifest');
	expect(manifestResponse.status()).toBe(200);
	const manifest = (await manifestResponse.json()) as {
		display: string;
		icons: { src: string; sizes: string }[];
	};
	expect(manifest.display).toBe('standalone');
	for (const icon of manifest.icons) {
		const response = await request.get(icon.src);
		expect(response.status()).toBe(200);
		const image = await response.body();
		expect(`${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`).toBe(icon.sizes);
	}
});

test('race settings change the goal and training targets', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Set my baseline' }).click();
	await page.getByLabel('Goal / race name').fill('Mountain 50K');
	await page.getByLabel('Race distance').fill('31.1');
	await page.getByLabel('Race elevation gain').fill('6500');
	await page.getByLabel('Current weekly miles').fill('40');
	await page.getByLabel('Current weekly gain').fill('3500');
	await page.getByLabel('Recent longest run').fill('16');
	await page.getByLabel('Plan targets').selectOption('manual');
	await page.getByLabel('Desired peak').fill('70');
	await page.getByLabel('Running days').selectOption('4');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await expect(page.locator('.eyebrow')).toContainText('31.1 miles');
	await expect(page.locator('.eyebrow')).toContainText('6,500 ft');
	await expect(
		page.locator('.weekly-stats').getByText('40', { exact: false }).first()
	).toBeVisible();
	await page.reload();
	await expect(page.locator('.eyebrow')).toContainText('31.1 miles');
});

test('daily running and strength use automatic goal-based targets without entering a peak', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Set my baseline' }).click();
	await page.getByLabel('Running days').selectOption('7');
	await page.getByLabel('Strength days').selectOption('7');
	await page.getByLabel('Current weekly miles').fill('45');
	await page.getByLabel('Current weekly gain').fill('5000');
	await page.getByLabel('Recent longest run').fill('20');
	await page.getByLabel('Peak run / hike hours available').fill('22');
	await expect(page.getByLabel('Desired peak')).toHaveCount(0);
	await expect(page.getByLabel('Training recommendation')).toContainText('80');
	await expect(page.getByLabel('Training recommendation')).toContainText(
		'2 main + 5 light support'
	);
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await expect(page.locator('.schedule .session-mark.run')).toHaveCount(7);
	await expect(page.locator('.schedule .session-mark.strength')).toHaveCount(7);
	await page.getByRole('button', { name: 'The full build', exact: true }).click();
	await expect(page.locator('.season-summary')).toContainText('80 mi');
	await page.reload();
	await page.getByRole('button', { name: 'Plan settings', exact: true }).click();
	await expect(page.getByLabel('Strength days')).toHaveValue('7');
	await expect(page.getByLabel('Running days')).toHaveValue('7');
	await expect(page.getByLabel('Plan targets')).toHaveValue('suggested');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/daily-plan-settings-mobile.png', fullPage: true });
});

test('Strava sync deduplicates records, avoids manual double counting, and reflects source deletions', async ({
	page
}) => {
	let syncCount = 0;
	await page.route('**/api/strava/status', (route) =>
		route.fulfill({ json: { isConfigured: true, isConnected: true, athleteId: 7 } })
	);
	const activity = {
		id: 'strava-123',
		date: '2026-12-08',
		title: 'COROS ridge loop',
		kind: 'run',
		miles: 5.1,
		gain: 1200,
		minutes: 65
	};
	await page.route('**/api/strava/activities', (route) => {
		syncCount++;
		return route.fulfill({
			json: {
				athleteId: 7,
				activities: syncCount === 1 ? [activity, activity] : [],
				syncedAt: new Date().toISOString()
			}
		});
	});
	await page.goto('/');
	await expect(page.getByText('5.1 mi logged', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Add notes', exact: true }).first().click();
	await page.getByLabel('Notes').fill('Legs felt good on the descents.');
	await page.getByRole('button', { name: 'Save workout' }).click();
	await expect(page.getByText('5.1 mi logged', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('5.1 mi logged', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Training journal', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'COROS ridge loop' })).toHaveCount(1);
	await expect(page.getByText('Legs felt good on the descents.')).toBeVisible();
	await page.getByRole('button', { name: 'Sync now', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'COROS ridge loop' })).toHaveCount(0);
	await page.getByRole('button', { name: 'This week', exact: true }).click();
	await expect(page.getByText('0 mi logged', { exact: true })).toBeVisible();
});

test('Strava endpoints keep configuration private and reject invalid authorization and cross-origin writes', async ({
	request
}) => {
	const status = await request.get('/api/strava/status');
	expect(status.status()).toBe(200);
	expect(status.headers()['cache-control']).toContain('no-store');
	expect(await status.json()).toMatchObject({ isConnected: false });
	const unauthorized = await request.post('/api/strava/activities', {
		headers: { Origin: 'https://other.example' }
	});
	expect(unauthorized.status()).toBe(403);
	const callback = await request.get(
		'/api/strava/callback?state=forged&code=should-not-be-exchanged',
		{ maxRedirects: 0 }
	);
	expect(callback.status()).toBe(303);
	expect(callback.headers()['location']).toContain('authorization-failed');
});
