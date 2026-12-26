import { chromium, webkit, expect, test } from '@playwright/test';
import { addDays, defaultProfile, parseBackup, type Entry } from '../src/lib/training/training.ts';

const today = '2026-12-11';
const reference = { restingHeartRate: 50, maxHeartRate: 190 };
const run = (date: string, minutes: number): Entry => ({
	date,
	title: 'Repeat treadmill run',
	kind: 'run',
	status: 'done',
	miles: 5,
	gain: 0,
	minutes,
	averageHeartRate: 145,
	heartRateReference: reference,
	notes: '',
	surface: 'treadmill',
	treadmillIncline: 0
});

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} uses HR load for history, per-week goals, repeat-session comparisons and offline progress`, async ({
		baseURL
	}) => {
		test.setTimeout(90000);
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({
				baseURL,
				viewport: { width: 1440, height: 1000 },
				timezoneId: 'America/New_York'
			});
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-11T17:00:00Z') });
			const entries = Object.fromEntries(
				Array.from({ length: 28 }, (_, index) => {
					const date = addDays(today, index - 27);
					return [`${date}-run`, run(date, index >= 21 ? 60 : 30)];
				})
			);
			entries['2026-11-10-activity-1'] = run('2026-11-10', 60);
			entries['2026-11-13-activity-1'] = run('2026-11-13', 50);
			await page.addInitScript(
				(data) => {
					if (!localStorage.getItem('ultra-coach.training.v1'))
						localStorage.setItem('ultra-coach.training.v1', JSON.stringify(data));
				},
				{ version: 1, profile: defaultProfile(today), heartRateSettings: reference, entries }
			);
			await page.goto('/');
			await page.getByRole('button', { name: 'Explore sample plan' }).click();
			await page.getByRole('link', { name: 'View training load history', exact: true }).click();
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const history = page.getByRole('region', { name: 'Training load history', exact: true });
			await expect(history.getByTestId('load-recent')).toContainText('671.3');
			await expect(history.getByTestId('load-previous')).toContainText('335.3');
			await expect(history.getByTestId('load-previous')).toContainText('+100.2%');
			await expect(history.getByTestId('load-baseline')).toContainText('419.3');
			await history.getByRole('button', { name: 'Use 28-day average', exact: true }).click();
			await expect(history.getByLabel('Weekly HR-load goal')).toHaveValue('419');
			await expect(history.getByTestId('load-week-goal')).toHaveCount(1);
			await history.getByLabel('Weekly HR-load goal').fill('700');
			await history.getByRole('button', { name: 'Save load goal', exact: true }).click();
			await expect(history.getByTestId('load-week-summary')).toContainText('700 weekly goal');
			await expect(history.getByTestId('load-week-summary')).toContainText(
				'500 TRIMP due through today (5/7 days)'
			);
			await expect(history.getByTestId('load-week-summary')).toContainText('95.9%');
			await history.getByLabel('Load week', { exact: true }).fill('2026-12-14');
			await history.getByLabel('Load week', { exact: true }).press('Tab');
			await expect(history.getByTestId('load-week-summary')).toContainText('Upcoming');
			await expect(history.getByLabel('Weekly HR-load goal')).toBeEmpty();
			await history.getByLabel('Weekly HR-load goal').fill('350');
			await history.getByRole('button', { name: 'Save load goal', exact: true }).click();
			await expect(history.getByTestId('load-week-summary')).toContainText('350 weekly goal');
			await expect(history.getByTestId('load-week-summary')).toContainText(
				'0 TRIMP due through today (0/7 days)'
			);
			await history.getByRole('button', { name: 'This week', exact: true }).click();
			await expect(history.getByLabel('Weekly HR-load goal')).toHaveValue('700');
			await expect(history.getByText('Goal saved for Dec 14.', { exact: true })).toHaveCount(0);
			await history.getByText('Check endurance progress', { exact: true }).click();
			await history
				.getByLabel('Baseline session', { exact: true })
				.selectOption('2026-11-10-activity-1');
			await history
				.getByLabel('Comparison session', { exact: true })
				.selectOption('2026-11-13-activity-1');
			await expect(history.getByTestId('endurance-comparison')).toContainText('+20%');
			await expect(history.getByTestId('endurance-comparison')).toContainText('145 → 145 bpm');
			await history.screenshot({ path: `test-results/${engine}-load-desktop.png` });
			await page.setViewportSize({ width: 390, height: 844 });
			await page.emulateMedia({ colorScheme: 'dark' });
			await history.screenshot({ path: `test-results/${engine}-load-mobile.png` });
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await expect(history.getByLabel('Load week', { exact: true })).toHaveCSS('height', '48px');
			await page.goto('/build');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(history.getByLabel('Weekly HR-load goal')).toHaveValue('700');
			await context.setOffline(true);
			await page.reload();
			await expect(history.getByTestId('load-recent')).toContainText('671.3');
			await expect(history.getByLabel('Weekly HR-load goal')).toHaveValue('700');
			await history.getByLabel('Load week', { exact: true }).fill('2026-12-14');
			await history.getByLabel('Load week', { exact: true }).press('Tab');
			await expect(history.getByLabel('Weekly HR-load goal')).toHaveValue('350');
			await history.getByLabel('Weekly HR-load goal').fill('');
			await history.getByRole('button', { name: 'Save load goal', exact: true }).click();
			await expect(history.getByTestId('load-week-summary')).toContainText(
				'Estimated plan target.'
			);
			const backup = parseBackup(
				await page.evaluate(() => localStorage.getItem('ultra-coach.training.v1')!)
			);
			expect(backup.trainingLoadGoals).toEqual({ '2026-12-07': 700 });
			await context.setOffline(false);
			await page.goto('/day');
			await expect(page.getByText(/Available offline|Offline[\s\S]*ready/)).toBeVisible();
			await page.getByRole('button', { name: 'Log walk / ruck', exact: true }).click();
			const dialog = page.getByRole('dialog');
			await dialog.getByRole('tab', { name: 'Walk', exact: true }).click();
			await dialog.getByLabel('Duration').fill('30');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await page.goto('/');
			await page.getByRole('button', { name: 'Explore sample plan' }).click();
			await page.getByRole('link', { name: 'View training load history', exact: true }).click();
			await expect(history.getByTestId('load-recent')).toContainText('671.3');
			await expect(history.getByRole('status').filter({ hasText: 'Partial load' })).toContainText(
				'420 of 450 logged minutes'
			);
			await expect(
				history.getByRole('button', { name: 'Use 28-day average', exact: true })
			).toBeDisabled();
			await expect(history.getByTestId('load-previous')).not.toContainText('+100.2%');
		} finally {
			await browser.close();
		}
	});
}
