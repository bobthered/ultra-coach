import { expect, test } from '@playwright/test';
import { STORAGE_KEY, parseBackup } from '../src/lib/training/training.ts';
test.use({ viewport: { width: 390, height: 844 } });
test('guided setup, replay, simultaneous races and history work without Atlas', async ({
	page,
	context
}) => {
	await page.route('**/api/training', (route) => route.fulfill({ json: { enabled: false } }));
	await page.clock.install({ time: new Date('2026-12-26T15:00:00Z') });
	const click = async (name: string) => page.getByRole('button', { name, exact: true }).click();
	const next = async () => click('Next');
	const finish = async () => {
		for (let i = 0; i < 26; i++) {
			if (await page.getByText('Review your plan', { exact: true }).isVisible()) break;
			await next();
		}
		await click('Save plan');
		await expect(page).toHaveURL(/\/$/);
	};
	await page.goto('/');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Get started' }).click();
	await page.getByLabel('Race name').fill('Hills 50');
	await next();
	await page.getByLabel('Race distance · miles').fill('50');
	await next();
	await page.getByLabel('Race date').fill('2027-06-09');
	await next();
	await page.getByLabel('Race elevation gain · ft').fill('6500');
	await next();
	for (let i = 0; i < 12; i++) await next();
	await page.getByLabel('Resting heart rate · bpm').fill('49');
	await next();
	await page.getByLabel('Maximum heart rate · bpm').fill('184');
	await next();
	await next();
	await expect(page.getByText(/Suggested peak/)).toBeVisible();
	await finish();
	const load = async () =>
		parseBackup(await page.evaluate((key) => localStorage.getItem(key)!, STORAGE_KEY));
	expect((await load()).heartRateSettings?.restingHeartRate).toBe(49);
	await page.goto('/settings/setup');
	await expect(page.getByLabel('Race name')).toHaveValue('Hills 50');
	await next();
	await expect(page.getByLabel('Race distance · miles')).toHaveValue('50');
	await page.goto('/settings/races');
	await page.getByRole('link', { name: 'Duplicate' }).click();
	await expect(page.getByLabel('Race name')).toHaveValue('Hills 50');
	await page.getByLabel('Race name').fill('Second start');
	await finish();
	expect((await load()).otherRaces?.[0].profile.raceName).toBe('Hills 50');
	await page.goto('/settings/races');
	await expect(page.getByText(/Overlapping plan$/)).toHaveCount(2);
	await click('Select race');
	await expect(page.getByRole('heading', { name: 'Hills 50' })).toBeVisible();
	await page.goto('/settings/account');
	await expect(page.getByText('Local training is ready')).toBeVisible();
	await context.setOffline(true);
	await page.goto('/settings/races');
	await expect(page.getByRole('heading', { name: 'Second start' })).toBeVisible();
	await page.getByRole('link', { name: 'Add race' }).click();
	await page.getByLabel('Race name').fill('Last season');
	await next();
	await next();
	await page.getByLabel('Race date').fill('2026-08-01');
	await finish();
	await page.goto('/settings/races');
	await expect(page.getByRole('heading', { name: 'Past races' })).toBeVisible();
	const history = await load();
	expect(history.otherRaces).toHaveLength(2);
	history.entries['2026-07-30-run'] = {
		title: 'Old hill workout',
		kind: 'run',
		date: '2026-07-30',
		minutes: 55,
		miles: 5,
		gain: 850,
		notes: 'Strong finish',
		status: 'done'
	};
	await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), {
		key: STORAGE_KEY,
		raw: JSON.stringify(history)
	});
	await page.reload();
	await page.getByText('Training history · 1 workout', { exact: true }).click();
	await page.getByRole('link', { name: /Old hill workout/ }).click();
	await expect(page.getByText('Strong finish')).toBeVisible();
	await page.getByRole('link', { name: 'Show all entries' }).click();
	await expect(page).toHaveURL(/\/journal$/);
});
test('local-only server declines private requests when not configured', async ({ request }) => {
	const response = await request.get('/api/training');
	const body = (await response.json()) as { enabled: boolean };
	test.skip(body.enabled === true, 'Local-only configuration check');
	expect(body).toEqual({ enabled: false });
	expect(response.headers()['cache-control']).toContain('no-store');
});
