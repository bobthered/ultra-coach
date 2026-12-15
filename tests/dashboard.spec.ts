import { chromium, webkit, expect, test } from '@playwright/test';
import {
	buildPlan,
	defaultProfile,
	STORAGE_KEY,
	type TrainingData
} from '../src/lib/training/training.ts';
import { withPlanLoad } from '../src/lib/training/plan-load.ts';

const today = '2026-12-08';
const profile = {
	...defaultProfile('2026-12-07'),
	raceName: 'Mountain hundred',
	isConfirmed: true
};
const weeks = withPlanLoad(buildPlan(profile), profile);
const run = weeks[0].sessions.find((session) => session.date === today && session.kind === 'run')!;
const data: TrainingData = {
	version: 1,
	profile,
	heartRateSettings: { restingHeartRate: 50, maxHeartRate: 190 },
	entries: {
		[run.id]: {
			date: today,
			title: run.title,
			kind: 'run',
			status: 'done',
			miles: 4,
			gain: 300,
			minutes: 60,
			averageHeartRate: 145,
			notes: ''
		}
	}
};

for (const engine of ['chromium', 'webkit'] as const)
	test(`${engine} dashboard stays compact and drills into detailed routes without reloading`, async ({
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
			await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
			await page.addInitScript(
				({ key, value }) => {
					if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
				},
				{ key: STORAGE_KEY, value: data }
			);
			await page.goto('/');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const bento = page.getByTestId('dashboard-bento');
			await expect(bento.locator(':scope > *')).toHaveCount(6);
			await expect(page.getByTestId('plan-progress-chart')).toHaveCount(0);
			await expect(page.getByTestId('load-history-chart')).toHaveCount(0);
			await expect(bento.locator('input, select, table')).toHaveCount(0);
			await expect(page.getByTestId('dashboard-load')).toContainText('95.9');
			await expect(page.locator('.dashboard-week')).toContainText('4');
			const days = page.locator('.dashboard-week [title*="mi logged"]');
			await expect(days).toHaveCount(7);
			await expect(days.nth(1)).toHaveAttribute('aria-current', 'date');
			await expect(days.nth(1)).toHaveAttribute(
				'title',
				`4.0 mi logged / ${run.miles.toFixed(1)} mi planned`
			);
			await expect(days.nth(5)).toHaveAttribute('title', /^0\.0 mi logged \/ [1-9]/);
			await expect(page.getByRole('region', { name: 'Today’s training' })).toContainText(
				'Recorded'
			);
			for (const [width, scheme] of [
				[390, 'light'],
				[1440, 'dark']
			] as const) {
				await page.setViewportSize({ width, height: 1000 });
				await page.emulateMedia({ colorScheme: scheme });
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
					true
				);
				const bounds = await bento.boundingBox();
				await bento.screenshot({ path: `test-results/${engine}-dashboard-${width}.png` });
				expect(bounds!.height).toBeLessThan(width === 390 ? 1100 : 700);
			}
			await page.setViewportSize({ width: 390, height: 844 });
			await page.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expect(page.getByRole('button', { name: 'Begin Workout', exact: true })).toBeVisible();
			await page
				.getByRole('button', { name: 'Save progress and close guide', exact: true })
				.click();
			for (const [label, destination] of [
				['View week', '/week'],
				['View progress charts', '/build#progress-title'],
				['View training load history', '/build#training-load-title'],
				['View race plan', '/build'],
				['View training journal', '/journal'],
				['Open Day', '/day']
			]) {
				await page.goto('/');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await page.evaluate(() => (document.documentElement.dataset.navigationCheck = 'dashboard'));
				const link = page.getByRole('link', { name: label, exact: true });
				await link.focus();
				await link.press('Enter');
				await expect(page).toHaveURL(new URL(destination, baseURL).href);
				expect(await page.evaluate(() => document.documentElement.dataset.navigationCheck)).toBe(
					'dashboard'
				);
			}
			await context.setOffline(true);
			await page.goto('/');
			await expect(bento).toBeVisible();
			await expect(bento.locator('img').first()).toBeVisible();
			await expect
				.poll(() =>
					bento
						.locator('img')
						.evaluateAll((images) =>
							images.every((image) => image instanceof HTMLImageElement && image.naturalWidth > 0)
						)
				)
				.toBe(true);
			await expect(page.getByTestId('dashboard-load')).toContainText('95.9');
			await page.getByRole('link', { name: 'View progress charts', exact: true }).click();
			await expect(page.getByTestId('plan-progress-chart')).toBeVisible();
		} finally {
			await browser.close();
		}
	});
