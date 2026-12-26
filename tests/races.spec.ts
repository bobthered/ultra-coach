import { expect, test } from '@playwright/test';
import { STORAGE_KEY, defaultProfile, parseBackup } from '../src/lib/training/training.ts';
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
	await expect(page.getByText('Spring trail ultra')).toHaveCount(0);
	await page.getByRole('link', { name: 'Create an online account' }).click();
	await expect(page.getByText('Local training is ready')).toBeVisible();
	await page.getByRole('link', { name: 'Use a local account' }).click();
	await page.getByLabel('Race name').fill('Hills 50');
	await next();
	await expect(page.getByLabel('Race distance · miles')).toHaveValue('');
	await page.getByLabel('Race distance · miles').fill('50');
	await next();
	await page.getByLabel('Race date').fill('2027-06-09');
	await next();
	await page.getByLabel('Race elevation gain · ft').fill('6500');
	await next();
	await next();
	await next();
	for (const [label, value] of [
		['Current weekly miles', '32'],
		['Current weekly gain · ft', '900'],
		['Longest recent run · miles', '14']
	]) {
		await page.getByLabel(label).fill(value);
		await next();
	}
	for (let i = 0; i < 7; i++) await next();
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
	await page.getByLabel('Race distance · miles').fill('30');
	await next();
	await page.getByLabel('Race date').fill('2026-08-01');
	await next();
	await page.getByLabel('Race elevation gain · ft').fill('1500');
	await next();
	await next();
	await next();
	await page.getByLabel('Current weekly miles').fill('25');
	await next();
	await page.getByLabel('Current weekly gain · ft').fill('500');
	await next();
	await page.getByLabel('Longest recent run · miles').fill('10');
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

test('fresh browser storage starts local setup even with a race saved in another context', async ({
	page,
	browser,
	baseURL
}) => {
	await page.goto('/');
	await page.evaluate(
		({ key, profile }) =>
			localStorage.setItem(key, JSON.stringify({ version: 1, entries: {}, profile })),
		{
			key: STORAGE_KEY,
			profile: {
				...defaultProfile('2026-12-26'),
				isConfirmed: true,
				raceName: 'Saved private race'
			}
		}
	);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Saved private race' })).toBeVisible();
	const fresh = await browser.newPage({ baseURL });
	try {
		await fresh.goto('/');
		await expect(fresh.getByText('Saved private race')).toHaveCount(0);
		await fresh.getByRole('link', { name: 'Use a local account' }).click();
		await expect(fresh.getByLabel('Race name')).toHaveValue('');
		expect(await fresh.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
	} finally {
		await fresh.close();
	}
});

test('new online accounts continue to the same blank race setup', async ({ page }) => {
	let isRegistered = false;
	const user = { id: 'test-user', email: 'test@example.com' };
	await page.route('**/api/auth/sign-up/email', async (route) => {
		isRegistered = true;
		await route.fulfill({ json: { user } });
	});
	await page.route('**/api/training', (route) =>
		route.fulfill({
			json: !isRegistered
				? { enabled: true, user: null }
				: route.request().method() === 'PUT'
					? { enabled: true, user, revision: 1, payload: route.request().postData() }
					: { enabled: true, user, revision: 0, payload: null }
		})
	);
	await page.goto('/');
	await page.getByRole('link', { name: 'Create an online account' }).click();
	await page.getByLabel('Email', { exact: true }).fill(user.email);
	await page.getByLabel('Password', { exact: true }).fill('example-test-password');
	await page.getByRole('button', { name: 'Create account', exact: true }).click();
	await expect(page.getByLabel('Race name')).toHaveValue('');
});
