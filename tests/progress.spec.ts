import { chromium, webkit, expect, test } from '@playwright/test';
import {
	buildPlan,
	defaultProfile,
	STORAGE_KEY,
	type Entry,
	type TrainingData
} from '../src/lib/training/training.ts';

const profile = { ...defaultProfile('2026-12-07'), isConfirmed: true };
const weeks = buildPlan(profile);
const entry = (date: string, patch: Partial<Entry> = {}): Entry => ({
	date,
	title: 'Recorded training',
	kind: 'run',
	status: 'done',
	miles: 0,
	gain: 0,
	minutes: 60,
	rpe: 3,
	notes: '',
	...patch
});
const dueMiles =
	Math.round(
		weeks[1].sessions
			.filter((session) => session.kind === 'run' && session.date <= '2026-12-16')
			.reduce((sum, session) => sum + session.miles, 0) * 10
	) / 10;
const currentPercent = (((weeks[1].miles * 1.5) / dueMiles) * 100).toLocaleString('en-US', {
	maximumFractionDigits: 1
});
const data: TrainingData = {
	version: 1,
	profile,
	entries: {
		'2026-12-08-run': entry('2026-12-08', { miles: weeks[0].miles / 2, gain: weeks[0].gain / 4 }),
		'2026-12-15-run': entry('2026-12-15', {
			miles: weeks[1].miles * 1.5,
			gain: weeks[1].gain * 1.5
		}),
		'2026-12-08-strengthA': entry('2026-12-08', { kind: 'strength' }),
		'2026-12-14-strengthC': entry('2026-12-14', { kind: 'strength' }),
		'2026-12-15-strengthA': entry('2026-12-15', { kind: 'strength' }),
		'2026-12-16-strengthD': entry('2026-12-16', { kind: 'strength' }),
		'2026-12-16-activity-1': entry('2026-12-16', { isNoteOnly: true, miles: 100 }),
		'2026-12-16-activity-2': entry('2026-12-16', { status: 'skipped', miles: 100 }),
		'2026-12-22-run': entry('2026-12-22', { miles: 100 })
	}
};

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} plots actual adherence against a flat goal and updates from saved logs offline`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-16T17:00:00Z') });
			await page.addInitScript(
				({ key, value }) => {
					if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
				},
				{ key: STORAGE_KEY, value: data }
			);
			await page.goto('/');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const chart = page.getByRole('region', { name: 'Progress against the plan', exact: true });
			const summary = chart.getByTestId('progress-summary');
			await expect(summary).toContainText(`${currentPercent}%`);
			await expect(summary).toContainText('Week in progress');
			await expect(summary).toContainText(`/ ${dueMiles} mi planned through Dec 16`);
			await expect(summary).toContainText(`Full-week goal: ${weeks[1].miles} mi`);
			await expect(chart.getByTestId('progress-point')).toHaveCount(2);
			const goal = chart.getByTestId('progress-goal');
			await expect
				.poll(async () => await goal.getAttribute('y1'))
				.toEqual(await goal.getAttribute('y2'));
			const dots = chart.getByTestId('progress-point');
			expect(Number(await dots.nth(1).getAttribute('cy'))).toBeLessThan(
				Number(await goal.getAttribute('y1'))
			);
			await chart.getByLabel('Progress week', { exact: true }).selectOption('0');
			await expect(summary).toContainText('50%');
			await chart.getByRole('button', { name: 'Climbing', exact: true }).click();
			await expect(summary).toContainText('25%');
			await chart.getByRole('button', { name: 'Strength', exact: true }).click();
			await expect(summary).toContainText('1 session logged / 2 sessions planned');
			await chart.getByLabel('Progress week', { exact: true }).selectOption('2');
			await expect(summary).toContainText('Upcoming');
			await chart.getByLabel('Progress week', { exact: true }).selectOption('1');
			await expect(summary).toContainText('300%');
			await page.emulateMedia({ colorScheme: 'dark' });
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await chart.screenshot({ path: `test-results/${engine}-progress-mobile.png` });
			await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
			await page.getByLabel('Actual distance').fill('2');
			await page.getByLabel('Actual elevation gain').fill('100');
			await page.getByLabel('Duration').fill('20');
			await page.getByRole('button', { name: 'Save workout', exact: true }).click();
			await chart.getByRole('button', { name: 'Mileage', exact: true }).click();
			const percentage = (((weeks[1].miles * 1.5 + 2) / dueMiles) * 100).toLocaleString('en-US', {
				maximumFractionDigits: 1
			});
			await expect(summary).toContainText(`${percentage}%`);
			await page.reload();
			await expect(summary).toContainText(`${percentage}%`);
			await page.getByRole('link', { name: 'The full build', exact: true }).click();
			await expect(page).toHaveURL(/\/build$/);
			await expect(page.getByRole('table')).toBeVisible();
			await expect(summary).toContainText(`${percentage}%`);
			await page.setViewportSize({ width: 1440, height: 1000 });
			await chart.screenshot({ path: `test-results/${engine}-progress-desktop.png` });
			await context.setOffline(true);
			await page.reload();
			await expect(summary).toContainText(`${percentage}%`);
			await context.setOffline(false);
			await page.clock.fastForward(86_400_000);
			await expect(summary).toContainText('planned through Dec 17');
			const nextDayMiles =
				Math.round(
					weeks[1].sessions
						.filter((session) => session.kind === 'run' && session.date <= '2026-12-17')
						.reduce((sum, session) => sum + session.miles, 0) * 10
				) / 10;
			const nextDayPercent = (((weeks[1].miles * 1.5 + 2) / nextDayMiles) * 100).toLocaleString(
				'en-US',
				{ maximumFractionDigits: 1 }
			);
			await expect(summary).toContainText(`${nextDayPercent}%`);
		} finally {
			await browser.close();
		}
	});
}
