import { expect, test } from '@playwright/test';
import type { TrainingData } from '../src/lib/training/training.ts';

test('guided rep work resumes offline and saves actual sets to the shared journal', async ({
	page,
	context
}) => {
	await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
	await page.goto('/day?date=2026-12-08');
	await page.getByRole('button', { name: 'Start guided workout' }).click();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	const guide = page.getByRole('dialog');
	await expect(guide.getByRole('heading', { name: 'Goblet squat', exact: true })).toBeVisible();
	await expect(guide.getByRole('img')).toHaveAttribute('src', /goblet-squat.gif$/);
	await guide.getByRole('button', { name: 'Pause demo' }).click();
	await expect(guide.getByRole('img')).toHaveAttribute('src', /goblet-squat.png$/);
	await page.screenshot({ path: 'test-results/guided-mobile-start.png' });
	await guide.getByRole('button', { name: 'Play demo' }).click();
	await expect(guide.getByRole('button', { name: 'Complete', exact: true })).toBeEnabled();
	await guide.getByLabel('Weight per kettlebell', { exact: true }).fill('25');
	await guide.getByLabel('Weight per kettlebell', { exact: true }).press('Tab');
	await expect(guide.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');
	await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
	await expect(page.getByRole('button', { name: 'Resume guided workout' })).toBeVisible();
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await context.setOffline(true);
	await page.reload();
	await page.getByRole('button', { name: 'Resume guided workout' }).click();
	await expect(guide.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');

	await guide.getByRole('button', { name: 'Workout settings', exact: true }).click();
	await guide.getByLabel('Rest between rounds / sets').fill('0');
	await guide.getByLabel('Rest between exercises').fill('0');
	await guide.getByLabel('Rest between rounds / sets').press('Tab');
	await guide.getByRole('button', { name: 'Back to exercise', exact: true }).click();
	await guide.getByRole('button', { name: 'Complete', exact: true }).click();
	await expect(
		guide.getByRole('heading', { name: 'Kettlebell step-up', exact: true })
	).toBeVisible();
	while (await guide.getByRole('button', { name: 'Skip set', exact: true }).count()) {
		await guide.getByRole('button', { name: 'Skip set', exact: true }).click();
	}
	await expect(guide.getByRole('heading', { name: 'Session review' })).toBeVisible();
	await guide.getByRole('button', { name: 'Edit workout details', exact: true }).click();
	await page.getByLabel('Duration').fill('25');
	await page.getByRole('button', { name: 'Save workout', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Resume guided workout' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Training journal', exact: true }).click();
	await expect(page.getByText(/Guided strength: 1\//)).toBeVisible();
	const stored = await page.evaluate(
		() => JSON.parse(localStorage.getItem('ultra-coach.training.v1') ?? '{}') as TrainingData
	);
	expect(stored.entries['2026-12-08-strengthA'].guided?.records[0].actual).toBe(6);
	expect(stored.entries['2026-12-08-strengthA'].minutes).toBe(25);
	expect(stored.guidedDraft).toBeNull();
	await context.setOffline(false);
});

test('timed holds pause, catch up, and change sides; mobile respects reduced motion', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
	await page.goto('/day?date=2026-12-08');
	await page.getByRole('button', { name: 'Start guided workout' }).click();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	const guide = page.getByRole('dialog');
	await expect(guide.getByRole('img')).toHaveAttribute('src', /goblet-squat.png$/);
	await guide.getByRole('button', { name: 'Workout settings', exact: true }).click();
	await guide.getByLabel('Rest between rounds / sets').fill('0');
	await guide.getByLabel('Rest between exercises').fill('0');
	await guide.getByLabel('Rest between rounds / sets').press('Tab');
	await guide.getByRole('button', { name: 'Back to exercise', exact: true }).click();
	while (!(await guide.getByRole('heading', { name: 'Suitcase carry', exact: true }).count()))
		await guide.getByRole('button', { name: 'Skip set', exact: true }).click();
	await expect(guide.getByLabel('Exercise time remaining')).toHaveText('00:30');
	await guide.getByRole('button', { name: 'Start timer', exact: true }).click();
	await page.clock.fastForward(10_000);
	await guide.getByRole('button', { name: 'Pause timer', exact: true }).click();
	await page.clock.fastForward(60_000);
	await expect(guide.getByLabel('Exercise time remaining')).toHaveText('00:20');
	await guide.getByRole('button', { name: 'Resume timer', exact: true }).click();
	await page.clock.fastForward(20_000);
	await expect(guide.getByRole('button', { name: 'Complete', exact: true })).toBeEnabled();
	await expect(
		guide.getByText('Timer finished. Confirm the set when you are ready.')
	).toBeVisible();
	await guide.getByRole('button', { name: 'Complete', exact: true }).click();
	await expect(guide.getByText('Round 1 / 2 · Right side', { exact: true })).toBeVisible();
	await expect(guide.getByLabel('Exercise time remaining')).toHaveText('00:30');
	await expect(guide.getByRole('button', { name: 'Start timer', exact: true })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/guided-mobile-dark.png' });
	await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
	await page.reload();
	await page.getByRole('button', { name: 'Resume guided workout' }).click();
	await expect(guide.getByLabel('Exercise time remaining')).toHaveText('00:30');
});

test('dashboard links to a separate weekly page and keeps legacy week bookmarks', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	await expect(
		page.getByRole('heading', { name: 'Training dashboard', exact: true })
	).toBeVisible();
	await expect(page.locator('.schedule')).toHaveCount(0);
	await page.getByRole('link', { name: 'View week', exact: true }).click();
	await expect(page).toHaveURL(/\/week$/);
	await expect(page.locator('.schedule')).toBeVisible();
	await expect(
		page.getByRole('button', { name: 'Start guide', exact: true }).first()
	).toBeVisible();
	await page.goto('/?week=3');
	await expect(page).toHaveURL(/\/week\?week=3$/);
});
