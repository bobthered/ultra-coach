import { fitFixture } from './fixtures/fit.ts';
import { chromium, webkit, expect, test } from '@playwright/test';
import { parseBackup, STORAGE_KEY, type TrainingData } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} logs and edits unscheduled workouts on any date`, async ({ baseURL }) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
			await page.goto('/day?date=2026-12-09');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(
				page.getByRole('button', { name: 'Start guided workout', exact: true })
			).toHaveCount(0);
			await page.getByRole('button', { name: 'Add workout', exact: true }).click();
			const creator = page.getByRole('dialog', { name: 'Add workout', exact: true });
			await expect(creator.getByLabel('Workout date')).toHaveValue('2026-12-09');
			await creator.getByLabel('Workout name').fill('Extra lifting');
			await creator.getByRole('button', { name: 'Continue to log' }).click();
			const log = page.getByRole('dialog', { name: 'Extra lifting', exact: true });
			await log.getByLabel('Duration').fill('35');
			await log.getByLabel('Notes', { exact: true }).fill('Squats 3 x 8 at 25 lb');
			await log.getByRole('button', { name: 'Save workout' }).click();
			await page.reload();
			const card = page
				.getByRole('article')
				.filter({ has: page.getByRole('heading', { name: 'Extra lifting', exact: true }) });
			await expect(card).toContainText('Recorded: 35 min');
			await card.getByRole('button', { name: 'Edit workout', exact: true }).click();
			await log.getByLabel('Duration').fill('40');
			await log.getByRole('button', { name: 'Save workout' }).click();
			await page.goto('/journal');
			const journalCard = page
				.getByRole('article')
				.filter({ has: page.getByRole('heading', { name: 'Extra lifting', exact: true }) });
			await journalCard.getByRole('button', { name: 'Edit', exact: true }).click();
			await expect(log.getByLabel('Duration')).toHaveValue('40');
			await log.getByRole('button', { name: 'Close workout log' }).click();

			for (const workoutType of ['run', 'walk', 'ruck', 'other']) {
				await page.getByRole('button', { name: 'Add workout', exact: true }).click();
				await creator.getByLabel('Workout date').fill('2026-11-01');
				await creator.getByLabel('Workout type').selectOption(workoutType);
				await creator.getByLabel('Workout name').fill(`Extra ${workoutType}`);
				await creator.getByRole('button', { name: 'Continue to log' }).click();
				const extraLog = page.getByRole('dialog', { name: `Extra ${workoutType}`, exact: true });
				await extraLog.getByLabel('Duration').fill('20');
				if (workoutType !== 'other') {
					await extraLog.getByLabel('Actual distance').fill('2');
					if (workoutType === 'ruck') await extraLog.getByLabel('Pack weight').fill('20');
				}
				await extraLog.getByRole('button', { name: 'Save workout' }).click();
			}
			const raw = await page.evaluate((key) => localStorage.getItem(key)!, STORAGE_KEY);
			const stored: TrainingData = parseBackup(raw);
			expect(Object.keys(stored.entries)).toHaveLength(5);
			expect(
				Object.values(stored.entries).find((entry) => entry.title === 'Extra lifting')
			).toMatchObject({ kind: 'strength', minutes: 40, notes: 'Squats 3 x 8 at 25 lb' });
			expect(
				Object.values(stored.entries).find((entry) => entry.title === 'Extra other')
			).toMatchObject({ kind: 'other', minutes: 20 });
			await context.setOffline(true);
			await page.goto('/day?date=2026-11-01');
			await expect(page.getByRole('heading', { name: 'Extra other', exact: true })).toBeVisible();
			await expect(page.getByRole('heading', { name: 'Extra ruck', exact: true })).toBeVisible();
			await page.screenshot({ path: `test-results/${engine}-unscheduled-day.png`, fullPage: true });
		} finally {
			await browser.close();
		}
	});

	test(`${engine} starts a suggested strength routine on an unscheduled day`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
			await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
			await page.goto('/day?date=2026-12-09');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Add workout', exact: true }).click();
			const creator = page.getByRole('dialog', { name: 'Add workout', exact: true });
			await creator.getByLabel('Strength routine').selectOption('A');
			await expect(creator.getByText(/Goblet squat/)).toBeVisible();
			await page.screenshot({ path: `test-results/${engine}-workout-creator.png` });
			await creator.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(
				page.getByRole('heading', { name: 'Prepare workout', exact: true })
			).toBeVisible();
			await page.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.reload();
			await page.getByRole('button', { name: 'Resume guided workout', exact: true }).click();
			const stored = await page.evaluate(
				(key) => JSON.parse(localStorage.getItem(key)!) as TrainingData,
				STORAGE_KEY
			);
			expect(stored.guidedDraft?.session).toMatchObject({
				date: '2026-12-09',
				workout: 'A',
				kind: 'strength'
			});
			expect(Object.keys(stored.entries)).toHaveLength(0);
			expect(Object.keys(stored.addedWorkouts ?? {})).toHaveLength(0);
		} finally {
			await browser.close();
		}
	});
}

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} preserves full strength features after adding, logging and reloading`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
			await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
			await page.goto('/day?date=2026-12-09');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Add workout', exact: true }).click();
			const creator = page.getByRole('dialog', { name: 'Add workout', exact: true });
			await expect(creator.getByText('Import activity from COROS', { exact: true })).toBeVisible();
			await creator.getByLabel('Strength routine').selectOption('B');
			await creator.getByLabel('Sets / circuit rounds', { exact: true }).fill('3');
			await creator.getByLabel('Workout name').fill('Unscheduled full strength');
			await creator.getByRole('button', { name: 'Add to day', exact: true }).click();
			await page.reload();
			const card = page.getByRole('article').filter({
				has: page.getByRole('heading', { name: 'Unscheduled full strength', exact: true })
			});
			await expect(card.getByText('Kettlebell split squat', { exact: true })).toBeVisible();
			await expect(card).toContainText('3 circuit rounds');
			await card.getByRole('button', { name: 'Log workout', exact: true }).click();
			const log = page.getByRole('dialog', { name: 'Unscheduled full strength', exact: true });
			await expect(log.getByText('Import activity from COROS', { exact: true })).toBeVisible();
			await log.getByLabel('Duration').fill('25');
			await log.getByRole('button', { name: 'Save workout' }).click();
			await page.reload();
			await expect(card.getByText('Kettlebell split squat', { exact: true })).toBeVisible();
			await expect(
				card.getByRole('button', { name: 'Start guided workout', exact: true })
			).toBeVisible();
			await page.goto('/week');
			const saved = page.locator('.session').filter({
				has: page.getByRole('heading', { name: 'Unscheduled full strength', exact: true })
			});
			await saved.getByRole('button', { name: 'View exercises', exact: true }).click();
			await expect(
				page.getByRole('dialog').getByText('Kettlebell split squat', { exact: true })
			).toBeVisible();
			await page.getByRole('dialog').getByRole('button', { name: /Close/ }).click();
			await page.goto('/journal');
			await page
				.getByRole('article')
				.filter({ hasText: 'Unscheduled full strength' })
				.getByRole('button', { name: 'Edit', exact: true })
				.click();
			await log.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(
				page.getByRole('heading', { name: 'Prepare workout', exact: true })
			).toBeVisible();
			await expect(page.getByLabel('Sets / circuit rounds', { exact: true })).toHaveValue('3');
			await page.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.goto('/');
			await page.getByRole('button', { name: 'Explore sample plan' }).click();
			await expect(
				page.getByRole('heading', { name: 'Unscheduled full strength', exact: true })
			).toBeVisible();
		} finally {
			await browser.close();
		}
	});

	test(`${engine} imports COROS into an added run with all run options and supports direct import`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-12T17:00:00Z') });
			await page.goto('/day?date=2026-12-10');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Add workout', exact: true }).click();
			const creator = page.getByRole('dialog', { name: 'Add workout', exact: true });
			await creator.getByLabel('Workout type').selectOption('run');
			await creator.getByRole('tab', { name: 'Treadmill', exact: true }).click();
			await creator.getByLabel('Target distance').fill('4');
			await creator.getByLabel('Target elevation').fill('800');
			await creator.getByLabel('Workout name').fill('Extra treadmill run');
			await creator.getByRole('button', { name: 'Add to day', exact: true }).click();
			await page.reload();
			const card = page
				.getByRole('article')
				.filter({ has: page.getByRole('heading', { name: 'Extra treadmill run', exact: true }) });
			await expect(card).toContainText('4 mi');
			await card.getByRole('button', { name: 'Log workout', exact: true }).click();
			const log = page.getByRole('dialog', { name: 'Extra treadmill run', exact: true });
			await expect(log.getByRole('tab', { name: 'Treadmill', exact: true })).toHaveAttribute(
				'aria-selected',
				'true'
			);
			await expect(log.getByLabel('Actual distance')).toHaveValue('0');
			await expect(log.getByLabel('Average incline')).toBeVisible();
			await expect(log.getByRole('tab', { name: 'Ruck', exact: true })).toBeVisible();
			await log.getByText('Import activity from COROS', { exact: true }).click();
			await log.getByLabel('Choose FIT activity file', { exact: true }).setInputFiles({
				name: 'extra-run.fit',
				mimeType: 'application/octet-stream',
				buffer: Buffer.from(fitFixture())
			});
			const review = log.getByRole('form', { name: 'Review FIT activity' });
			await expect(review.getByLabel('Imported distance')).toHaveValue('3.423');
			await review.getByRole('button', { name: 'Import activity', exact: true }).click();
			await expect(log).toHaveCount(0);
			const stored = parseBackup(
				await page.evaluate((key) => localStorage.getItem(key)!, STORAGE_KEY)
			);
			const [id] = Object.keys(stored.addedWorkouts!);
			expect(stored.entries[id].importedActivity?.fileName).toBe('extra-run.fit');
			expect(stored.addedWorkouts?.[id]).toMatchObject({
				surface: 'treadmill',
				miles: 4,
				gain: 800
			});
			expect(Object.keys(stored.entries)).toHaveLength(1);
			await page.getByRole('button', { name: 'Add workout', exact: true }).click();
			await creator.getByText('Import activity from COROS', { exact: true }).click();
			await creator.getByLabel('Choose FIT activity file', { exact: true }).setInputFiles({
				name: 'extra-strength.fit',
				mimeType: 'application/octet-stream',
				buffer: Buffer.from(fitFixture({ sport: 'fitnessEquipment', subSport: 'strengthTraining' }))
			});
			await expect(creator.getByLabel('Record against')).toHaveValue('');
			await creator
				.getByRole('form', { name: 'Review FIT activity' })
				.getByRole('button', { name: 'Import activity', exact: true })
				.click();
			await expect(creator).toHaveCount(0);
			await context.setOffline(true);
			await page.reload();
			await expect(card).toContainText('Recorded: 30 min');
			await card.getByRole('button', { name: 'Edit workout', exact: true }).click();
			await expect(log.getByLabel('Actual distance')).toHaveValue('3.423');
			await expect(log.getByText('FIT charts & data', { exact: true }).first()).toBeVisible();
			await page.screenshot({
				path: `test-results/${engine}-added-run-import.png`,
				fullPage: true
			});
		} finally {
			await browser.close();
		}
	});
}

test('only an explicit Add to day schedules a workout, and unlogged extras can be removed', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
	await page.goto('/day?date=2026-12-09');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	const click = async (name: string) => page.getByRole('button', { name, exact: true }).click();
	const card = page.getByTestId('day-workouts').getByText('Extra bells', { exact: true });
	const creator = page.getByRole('dialog', { name: 'Add workout' });
	await click('Add workout');
	await creator.getByLabel('Workout name').fill('Extra bells');
	await creator.getByLabel('Workout name').press('Enter');
	await click('Close workout log');
	await expect(card).toHaveCount(0);
	await click('Add workout');
	await creator.getByLabel('Workout name').fill('Extra bells');
	await click('Add to day');
	await expect(card).toBeVisible();
	page.once('dialog', (d) => void d.accept());
	await click('Remove from day');
	await expect(card).toHaveCount(0);
	await page.reload();
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await expect(card).toHaveCount(0);
});
