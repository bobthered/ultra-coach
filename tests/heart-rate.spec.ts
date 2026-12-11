import { chromium, webkit, expect, test } from '@playwright/test';
import { defaultProfile, parseBackup, type TrainingData } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} replaces legacy RPE with HR load, preserves history, and permits missing HR offline`, async ({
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
			await page.addInitScript((profile) => {
				if (!localStorage.getItem('ultra-coach.training.v1'))
					localStorage.setItem(
						'ultra-coach.training.v1',
						JSON.stringify({
							version: 1,
							profile,
							entries: {
								'2026-12-11-activity-1': {
									date: '2026-12-11',
									title: 'Legacy walk',
									kind: 'run',
									activityMode: 'walk',
									status: 'done',
									miles: 3,
									gain: 700,
									minutes: 60,
									averageHeartRate: 145,
									rpe: 7,
									notes: 'Keep this note'
								}
							}
						})
					);
			}, defaultProfile('2026-12-07'));
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const legacy = page
				.locator('.journal-entry')
				.filter({ has: page.getByRole('heading', { name: 'Legacy walk', exact: true }) });
			await expect(legacy).toContainText('HR load: unavailable');
			await expect(legacy).not.toContainText('RPE');
			await page.goto('/settings/heart-rate');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByLabel('Resting heart rate').fill('140');
			await page.getByLabel('Maximum heart rate').fill('100');
			await page.getByRole('button', { name: 'Save heart-rate settings', exact: true }).click();
			await expect(page.getByRole('alert')).toContainText('higher than resting HR');
			await page.getByLabel('Resting heart rate').fill('50');
			await page.getByLabel('Maximum heart rate').fill('190');
			await page.getByRole('button', { name: 'Save heart-rate settings', exact: true }).click();
			await expect(page.getByText('Heart-rate settings saved.', { exact: true })).toBeVisible();
			await page.goto('/journal');
			await expect(legacy).toContainText('95.9 TRIMP');
			await legacy.getByRole('button', { name: 'Edit', exact: true }).click();
			const dialog = page.getByRole('dialog');
			await expect(dialog.getByLabel(/Effort|RPE/)).toHaveCount(0);
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await page.goto('/settings/heart-rate');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByLabel('Maximum heart rate').fill('200');
			await page.getByRole('button', { name: 'Save heart-rate settings', exact: true }).click();
			await expect(page.getByText('Heart-rate settings saved.', { exact: true })).toBeVisible();
			await page.goto('/journal');
			await expect(legacy).toContainText('95.9 TRIMP');
			await expect(legacy).toContainText('Keep this note');
			await page.goto('/day');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Log walk / ruck', exact: true }).click();
			await dialog.getByRole('tab', { name: 'Walk', exact: true }).click();
			await dialog.getByLabel('Duration').fill('30');
			await expect(dialog.getByTestId('session-load-preview')).toContainText('unavailable');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			const raw = await page.evaluate(() => localStorage.getItem('ultra-coach.training.v1')!);
			const data: TrainingData = parseBackup(raw);
			expect(data.heartRateSettings?.maxHeartRate).toBe(200);
			expect(data.entries['2026-12-11-activity-1'].heartRateReference?.maxHeartRate).toBe(190);
			expect(Object.values(data.entries).every((entry) => !('rpe' in entry))).toBe(true);
			expect(
				Object.values(data.entries).filter((entry) => entry.averageHeartRate === undefined)
			).toHaveLength(1);
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await context.setOffline(true);
			await page.reload();
			await expect(legacy).toContainText('95.9 TRIMP');
			await expect(
				page.locator('.journal-entry').filter({ hasText: 'HR load: unavailable' })
			).toHaveCount(1);
		} finally {
			await browser.close();
		}
	});
}
