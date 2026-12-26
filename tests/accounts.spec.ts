import { test, expect, type Page } from '@playwright/test';
import { STORAGE_KEY, defaultProfile } from '../src/lib/training/training.ts';
import { randomUUID } from 'node:crypto';
test.skip(
	process.env.MONGODB_DB !== 'ultra_test' ||
		!process.env.MONGODB_URI?.startsWith('mongodb://127.0.0.1:'),
	'Requires a disposable local MongoDB replica set'
);
test('two devices exchange a plan, resolve conflicts and return to local use', async ({
	browser,
	baseURL
}) => {
	test.setTimeout(75000);
	const email = randomUUID() + '@example.com';
	const password = randomUUID();
	const first = await browser.newPage({ baseURL });
	const second = await browser.newPage({ baseURL });
	const login = async (page: Page, isNew = false) => {
		await page.goto('/settings/account');
		await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
		if (isNew) await page.getByRole('tab', { name: 'Create account' }).click();
		await page.getByLabel('Email', { exact: true }).fill(email);
		await page.getByLabel('Password', { exact: true }).fill(password);
		await page
			.getByRole('button', { name: isNew ? 'Create account' : 'Sign in', exact: true })
			.click();
		await expect(page.getByText(email)).toBeVisible({ timeout: 12000 });
	};
	const profile = { ...defaultProfile('2026-12-26'), raceName: 'Test hills', isConfirmed: true };
	await first.goto('/');
	await first.evaluate(({ key, raw }) => localStorage.setItem(key, raw), {
		key: STORAGE_KEY,
		raw: JSON.stringify({
			version: 1,
			profile,
			entries: {},
			otherRaces: [{ id: 'another', profile: { ...profile, raceName: 'Spring' } }]
		})
	});
	await login(first, true);
	await first.getByRole('button', { name: 'Back up this device' }).click();
	await expect(first.getByText('Up to date')).toBeVisible();
	const snapshot = await first.request.get('/api/training');
	const remote = (await snapshot.json()) as {
		user: { id: string };
		revision: number;
		payload: string;
	};
	expect(remote.payload).toContain('Spring');
	const headers = { origin: baseURL!, 'x-account-id': remote.user.id, 'if-match': '0' };
	expect(
		(await first.request.put('/api/training', { headers, data: remote.payload })).status()
	).toBe(409);
	expect(
		(await second.request.put('/api/training', { headers, data: remote.payload })).status()
	).toBe(401);
	await login(second);
	await second.getByRole('button', { name: 'Use account copy' }).click();
	await expect(second.getByText('Up to date')).toBeVisible();
	await second.goto('/settings/races');
	await expect(second.getByRole('heading', { name: 'Spring' })).toBeVisible();
	await second.getByRole('button', { name: 'Select race' }).click();
	await expect(second).toHaveURL(/\/$/);
	await expect
		.poll(async () =>
			((await first.request.get('/api/training')).json() as Promise<{ revision: number }>).then(
				(s) => s.revision
			)
		)
		.toBe(2);
	await first.getByRole('button', { name: 'Sync now' }).click();
	await expect(first.getByRole('heading', { name: 'Spring' })).toBeVisible();
	const offlineEdit = async (page: Page, miles: string) => {
		await page.goto('/settings/training');
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		await page.context().setOffline(true);
		await page.getByLabel('Current weekly miles').fill(miles);
		await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
		await expect(page).toHaveURL(/\/$/);
	};
	await offlineEdit(first, '30');
	await offlineEdit(second, '40');
	await second.context().setOffline(false);
	await second.goto('/settings/account');
	await expect(second.getByText('Up to date')).toBeVisible({ timeout: 12000 });
	await first.context().setOffline(false);
	await first.goto('/settings/account');
	await expect(first.getByText('Two copies have changed. Choose which to keep.')).toBeVisible();
	const miles = () =>
		first.evaluate(
			(key) =>
				(JSON.parse(localStorage.getItem(key)!) as { profile: { weeklyMiles: number } }).profile
					.weeklyMiles,
			STORAGE_KEY
		);
	expect(await miles()).toBe(30);
	first.once('dialog', (dialog) => dialog.accept());
	await first.getByRole('button', { name: 'Use account copy' }).click();
	await expect(first.getByText('Up to date')).toBeVisible();
	expect(await miles()).toBe(40);
	await first.getByRole('button', { name: 'Sign out & keep on device' }).click();
	await expect(first.getByText('Device only', { exact: true })).toBeVisible();
	await first.reload();
	await expect(first.getByRole('heading', { name: 'Spring' })).toBeVisible();
	await expect(first.getByLabel('Email', { exact: true })).toBeVisible();
	await first.close();
	await second.close();
});
