import { chromium, webkit, expect, test } from '@playwright/test';
import { parseBackup, treadmillGain, type TrainingData } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} logs loaded incline walks, keeps overall at zero for missed strength, and preserves them offline`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({
				baseURL,
				viewport: { width: 390, height: 844 },
				timezoneId: 'America/New_York'
			});
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-11T17:00:00Z') });
			await page.goto('/settings/heart-rate');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByLabel('Resting heart rate').fill('50');
			await page.getByLabel('Maximum heart rate').fill('190');
			await page.getByRole('button', { name: 'Save heart-rate settings', exact: true }).click();
			await expect(page.getByText('Heart-rate settings saved.', { exact: true })).toBeVisible();
			await page.goto('/day');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Log walk / ruck', exact: true }).click();
			const dialog = page.getByRole('dialog');
			await expect(dialog.getByRole('tab', { name: 'Ruck', exact: true })).toHaveAttribute(
				'aria-selected',
				'true'
			);
			await expect(dialog.getByLabel('Effort', { exact: false })).toHaveCount(0);
			await dialog.getByLabel('Pack weight').fill('40');
			const packControl = dialog
				.getByTestId('number-input')
				.filter({ has: page.getByLabel('Pack weight') });
			await packControl.getByRole('button', { name: /Increase/ }).click();
			await expect(dialog.getByLabel('Pack weight')).toHaveValue('45');
			await packControl.getByRole('button', { name: /Decrease/ }).click();
			await expect(dialog.getByLabel('Pack weight')).toHaveValue('40');
			await dialog.getByLabel('Average heart rate').fill('145');
			await dialog.getByRole('tab', { name: 'Treadmill', exact: true }).click();
			await dialog.getByLabel('Actual distance').fill('3');
			const distanceControl = dialog
				.getByTestId('number-input')
				.filter({ has: page.getByLabel('Actual distance') });
			await distanceControl.getByRole('button', { name: /Increase/ }).click();
			await expect(dialog.getByLabel('Actual distance')).toHaveValue('3.1');
			await distanceControl.getByRole('button', { name: /Decrease/ }).click();
			await expect(dialog.getByLabel('Actual distance')).toHaveValue('3');
			await dialog.getByLabel('Average incline').fill('8');
			await dialog.getByRole('button', { name: 'Use incline estimate', exact: true }).click();
			await expect(dialog.getByLabel('Actual elevation gain')).toHaveValue(
				String(treadmillGain(3, 8))
			);
			await dialog.getByLabel('Duration').fill('60');

			await expect(dialog.getByLabel('Actual distance')).toHaveAttribute('type', 'number');
			await page.screenshot({ path: `test-results/${engine}-ruck-inputs.png` });
			await expect(dialog.getByTestId('session-load-preview')).toContainText('95.9 TRIMP');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			const walk = page
				.getByTestId('day-workouts')
				.getByRole('article')
				.filter({ has: page.getByRole('heading', { name: 'Walk / ruck', exact: true }) });
			await expect(walk).toContainText('40 lb pack');
			await expect(walk).toContainText('95.9 TRIMP');
			await walk.getByRole('button', { name: 'Edit workout', exact: true }).click();
			await expect(dialog.getByLabel('Pack weight')).toHaveValue('40');
			await dialog.getByRole('tab', { name: 'Outdoors', exact: true }).click();
			await dialog.getByLabel('Actual elevation gain').fill('700');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await page.goto('/');
			await page.getByRole('button', { name: 'Explore sample plan' }).click();
			await page.getByRole('link', { name: 'View progress charts', exact: true }).click();
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const chart = page.getByRole('region', { name: 'Progress against the plan', exact: true });
			await expect(chart.getByRole('button', { name: 'Overall', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			const breakdown = chart.getByLabel('Overall progress breakdown');
			await expect(breakdown).toContainText('0 / 2 sessions');
			const overall = parseFloat(
				await chart.getByTestId('progress-summary').locator('strong').first().innerText()
			);
			expect(overall).toBe(0);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await chart.screenshot({ path: `test-results/${engine}-overall-progress.png` });
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const journalEntry = page
				.locator('.journal-entry')
				.filter({ has: page.getByRole('heading', { name: 'Walk / ruck', exact: true }) });
			await expect(journalEntry).toContainText('40 lb pack');
			await expect(journalEntry).toContainText('95.9 TRIMP');
			await expect(journalEntry).toContainText('Avg HR: 145 bpm');
			await expect(journalEntry).toContainText('700 ft gain');
			await journalEntry.getByRole('button', { name: 'Edit', exact: true }).click();
			await expect(dialog.getByLabel('Pack weight')).toHaveValue('40');
			await dialog.getByRole('tab', { name: 'Ruck', exact: true }).focus();
			await dialog.getByRole('tab', { name: 'Ruck', exact: true }).press('ArrowLeft');
			await expect(dialog.getByRole('tab', { name: 'Walk', exact: true })).toHaveAttribute(
				'aria-selected',
				'true'
			);
			await expect(dialog.getByRole('tab', { name: 'Walk', exact: true })).toBeFocused();
			await expect(dialog.getByLabel('Pack weight')).toHaveCount(0);
			await dialog.getByLabel('Average heart rate').fill('125');
			await expect(dialog.getByTestId('session-load-preview')).toContainText('57.5 TRIMP');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(journalEntry).toContainText('57.5 TRIMP');
			const stored = await page.evaluate(
				() => JSON.parse(localStorage.getItem('ultra-coach.training.v1') ?? '{}') as TrainingData
			);
			const restored = parseBackup(JSON.stringify(stored));
			const entry = Object.values(restored.entries)[0];
			expect(entry.averageHeartRate).toBe(125);
			expect(entry.heartRateReference).toEqual({ restingHeartRate: 50, maxHeartRate: 190 });
			expect('rpe' in entry).toBe(false);
			expect(entry.activityMode).toBe('walk');
			expect(entry.packWeightLb).toBeUndefined();
			expect(entry.treadmillIncline).toBeUndefined();
			expect(entry.miles).toBe(3);
			await context.setOffline(true);
			await page.reload();
			await expect(journalEntry).toContainText('57.5 TRIMP');
			await page.goto('/day');
			await expect(walk).toContainText('57.5 TRIMP');
			await context.setOffline(false);
			await page.getByRole('button', { name: 'Log walk / ruck', exact: true }).click();
			await dialog.getByRole('button', { name: 'Mark skipped', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			const skippedData = await page.evaluate(
				() => JSON.parse(localStorage.getItem('ultra-coach.training.v1') ?? '{}') as TrainingData
			);
			expect(
				Object.values(parseBackup(JSON.stringify(skippedData)).entries).filter(
					(item) => item.status === 'skipped'
				)
			).toHaveLength(1);
		} finally {
			await browser.close();
		}
	});
}
