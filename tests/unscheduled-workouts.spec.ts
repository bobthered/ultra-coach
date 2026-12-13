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
		} finally {
			await browser.close();
		}
	});
}
