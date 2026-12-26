import { expect, test } from '@playwright/test';
import type { TrainingData } from '../src/lib/training/training.ts';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.beforeEach(async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	await page.addInitScript(() =>
		Object.defineProperty(navigator, 'standalone', { get: () => true })
	);
});

test('touch launches a visible guide from Home, Day, and Week in the installed app', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Goblet squat', exact: true })).toBeInViewport();
	await page.getByRole('button', { name: 'Save progress and close guide' }).tap();
	await page
		.getByRole('navigation', { name: 'App navigation' })
		.getByRole('link', { name: 'Day', exact: true })
		.tap();
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.getByRole('button', { name: 'Save progress and close guide' }).tap();
	await page
		.getByRole('navigation', { name: 'App navigation' })
		.getByRole('link', { name: 'Week', exact: true })
		.tap();
	await page.getByRole('button', { name: 'Start guide', exact: true }).first().tap();
	await expect(page.getByRole('dialog')).toBeVisible();
});

test('starting a different workout visibly offers to resume or replace saved progress', async ({
	page
}) => {
	await page.goto('/day?date=2026-12-08');
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	await page.getByLabel('Weight per kettlebell', { exact: true }).fill('15');
	await page.getByLabel('Weight per kettlebell', { exact: true }).press('Tab');
	await page.getByRole('button', { name: 'Save progress and close guide' }).tap();
	await page.goto('/day?date=2026-12-10');
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Resume your saved workout?' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Resume your saved workout?' })).toBeInViewport();
	await page.getByRole('button', { name: 'Resume saved workout', exact: true }).tap();
	await expect(page.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('15');
	await page.getByRole('button', { name: 'Save progress and close guide' }).tap();
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await page.getByRole('button', { name: 'Discard saved progress & start new', exact: true }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	await expect(
		page.getByRole('heading', { name: 'Kettlebell split squat', exact: true })
	).toBeInViewport();
	await expect(page.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('');
	await page.screenshot({ path: 'test-results/mobile-guide-launch.png' });
});

test('Settings configures circuits; five-pound controls and recorded inputs carry into the next session', async ({
	page
}) => {
	await page.goto('/settings/strength');
	const settings = page.getByRole('region', { name: 'Strength workout settings' });
	await settings.getByLabel('Rest between rounds / sets').fill('17');
	await settings.getByLabel('Rest between exercises').fill('43');
	await settings.getByLabel('Circuit rounds').fill('2');
	await settings.getByLabel('Goblet squat reps').fill('10');
	await settings.getByLabel('Suitcase carry duration').fill('45');
	await settings.getByLabel('Goblet squat weight', { exact: true }).fill('25');
	await settings.getByLabel('Goblet squat weight', { exact: true }).press('Tab');
	const load = settings
		.getByTestId('weight-control')
		.filter({ has: page.getByLabel('Goblet squat weight', { exact: true }) });
	await load.getByRole('button', { name: 'Increase weight by 5 lb', exact: true }).tap();
	await expect(settings.getByLabel('Goblet squat weight', { exact: true })).toHaveValue('30');
	await load.getByRole('button', { name: 'Decrease weight by 5 lb', exact: true }).tap();
	await expect(settings.getByLabel('Goblet squat weight', { exact: true })).toHaveValue('25');
	await settings.getByLabel('Workout routine').selectOption('B');
	await settings.getByLabel('Kettlebell split squat weight', { exact: true }).fill('10');
	await settings.getByLabel('Kettlebell split squat weight', { exact: true }).press('Tab');
	await settings.getByLabel('Workout routine').selectOption('F');
	const carry = settings.getByLabel('Light farmer carry duration');
	await carry.fill('60');
	await carry.press('Tab');
	await page.reload();
	await expect(settings.getByLabel('Goblet squat reps')).toHaveValue('10');
	await expect(settings.getByLabel('Suitcase carry duration')).toHaveValue('45');
	await expect(settings.getByLabel('Goblet squat weight', { exact: true })).toHaveValue('25');
	await settings.getByLabel('Workout routine').selectOption('F');
	await expect(carry).toHaveValue('60');
	await page.goto('/strength');
	await expect(page.getByText('45 sec / side', { exact: true })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Strength workout settings' })).toHaveCount(0);
	await page.goto('/day?date=2026-12-08');
	await expect(page.getByText('10 reps · 2 sets', { exact: true })).toBeVisible();
	await expect(page.getByText('45 sec / side · 2 sets', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	const guide = page.getByRole('dialog');
	await expect(guide.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');
	await expect(guide.getByRole('button', { name: 'Add rep', exact: true })).toHaveCount(0);
	await guide.getByRole('button', { name: 'Increase weight by 5 lb', exact: true }).tap();
	await page.clock.fastForward(1000);
	await guide.getByRole('button', { name: 'Complete', exact: true }).tap();
	await expect(guide.getByLabel('Rest time remaining')).toHaveText('00:43');
	await expect(guide.getByText('Rest between exercises', { exact: true })).toBeVisible();
	await guide.getByRole('button', { name: 'Skip rest', exact: true }).tap();
	await expect(
		guide.getByRole('heading', { name: 'Kettlebell step-up', exact: true })
	).toBeVisible();
	for (let index = 1; index < 8; index++) {
		await guide.getByRole('button', { name: 'Complete', exact: true }).tap();
		if (index === 7) {
			await expect(guide.getByLabel('Rest time remaining')).toHaveText('00:17');
			await expect(guide.getByText('Rest between rounds', { exact: true })).toBeVisible();
		}
		await guide.getByRole('button', { name: 'Skip rest', exact: true }).tap();
	}
	await expect(guide.getByText('Round 2 / 2', { exact: true })).toBeVisible();
	await expect(guide.getByRole('heading', { name: 'Goblet squat', exact: true })).toBeVisible();
	await expect(guide.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('30');
	await guide.getByRole('button', { name: 'Increase weight by 5 lb', exact: true }).tap();
	while (await guide.getByRole('button', { name: 'Complete', exact: true }).count()) {
		await guide.getByRole('button', { name: 'Complete', exact: true }).tap();
		if (await guide.getByRole('button', { name: 'Skip rest', exact: true }).count())
			await guide.getByRole('button', { name: 'Skip rest', exact: true }).tap();
	}
	await page.clock.fastForward(1000);
	await guide.getByRole('button', { name: 'Edit workout details', exact: true }).tap();
	await page.getByLabel('Duration').fill('30');
	await page.getByRole('button', { name: 'Save workout', exact: true }).tap();
	await page.goto('/day?date=2026-12-15');
	await page.getByRole('button', { name: 'Start guided workout' }).tap();
	await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
	await expect(guide.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('35');
	await guide.getByRole('button', { name: 'Workout settings', exact: true }).click();
	await expect(guide.getByLabel('Rest between rounds / sets')).toHaveValue('17');
	await expect(guide.getByLabel('Rest between exercises')).toHaveValue('43');
	const stored = await page.evaluate(
		() => JSON.parse(localStorage.getItem('ultra-coach.training.v1') ?? '{}') as TrainingData
	);
	expect(stored.strengthSettings?.A?.weights['Goblet squat']).toBe(35);
	expect(stored.strengthSettings?.B?.weights['Kettlebell split squat']).toBe(10);
	expect(
		stored.entries['2026-12-08-strengthA'].guided?.records
			.filter((record) => record.exercise === 'Goblet squat')
			.map((record) => record.weight)
	).toEqual([30, 35]);
	await page.screenshot({ path: 'test-results/circuit-mobile.png' });
});
