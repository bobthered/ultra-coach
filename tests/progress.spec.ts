import { chromium, webkit, expect, test } from '@playwright/test';
import {
	buildPlan,
	defaultProfile,
	STORAGE_KEY,
	type Entry,
	type TrainingData
} from '../src/lib/training/training.ts';
import { withPlanLoad } from '../src/lib/training/plan-load.ts';

const today = '2026-12-16';
const profile = { ...defaultProfile('2026-12-07'), isConfirmed: true };
const reference = { restingHeartRate: 50, maxHeartRate: 190 };
const weeks = withPlanLoad(buildPlan(profile), profile);
const missing = weeks[1].sessions.find(
	(session) => session.kind === 'strength' && session.date <= today
)!;
const entries: Record<string, Entry> = {};
for (const week of weeks.slice(0, 2))
	for (const session of week.sessions.filter(
		(session) => session.date <= today && session.kind !== 'rest'
	))
		entries[session.id] = {
			date: session.date,
			title: session.title,
			kind: session.kind,
			status: 'done',
			miles: session.miles,
			gain: session.gain,
			minutes: Math.ceil(session.plannedMinutes!),
			averageHeartRate:
				session.id === missing.id ? undefined : Math.round(50 + (140 * session.plannedHrr!) / 100),
			heartRateReference: reference,
			notes: ''
		};
const data: TrainingData = { version: 1, profile, entries, heartRateSettings: reference };

for (const engine of ['chromium', 'webkit'] as const)
	test(`${engine} toggles independent progress lines against scheduled targets and preserves the selection offline`, async ({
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
			await page.clock.install({ time: new Date('2026-12-16T17:00:00Z') });
			await page.addInitScript(
				({ key, value }) => {
					if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
				},
				{ key: STORAGE_KEY, value: data }
			);
			await page.goto('/');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('link', { name: 'View progress charts', exact: true }).click();
			const chart = page.getByRole('region', { name: 'Progress against the plan', exact: true });
			const summary = chart.getByTestId('progress-summary');
			for (const label of ['Overall', 'Mileage', 'Climbing', 'Strength', 'Training Load'])
				await expect(chart.getByRole('button', { name: label, exact: true })).toHaveAttribute(
					'aria-pressed',
					'true'
				);
			for (const metric of ['overall', 'miles', 'gain', 'strength', 'load'])
				await expect(chart.locator(`polyline[data-metric="${metric}"]`)).toHaveCount(1);
			await expect(summary.locator('[data-metric="miles"]')).toContainText('100%');
			await expect(summary.locator('[data-metric="load"]')).toContainText('Incomplete HR');
			await expect(summary.locator('[data-metric="overall"]')).toContainText('Incomplete HR');
			await chart.getByRole('button', { name: 'Mileage', exact: true }).click();
			await chart.getByRole('button', { name: 'Climbing', exact: true }).click();
			await expect(chart.locator('polyline[data-metric="miles"]')).toHaveCount(0);
			await expect(chart.locator('polyline[data-metric="gain"]')).toHaveCount(0);
			await expect(chart.locator('polyline[data-metric="strength"]')).toHaveCount(1);
			await chart.getByRole('button', { name: 'Mileage', exact: true }).click();
			const goal = chart.getByTestId('progress-goal');
			expect(await goal.getAttribute('y1')).toBe(await goal.getAttribute('y2'));
			const fills = await chart
				.locator('rect[data-min]')
				.evaluateAll((bands) => bands.map((band) => getComputedStyle(band).fill));
			expect(new Set(fills).size).toBe(5);
			await page.emulateMedia({ colorScheme: 'dark' });
			await chart.screenshot({ path: `test-results/${engine}-progress-multi-mobile.png` });
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await page.reload();
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(chart.getByRole('button', { name: 'Climbing', exact: true })).toHaveAttribute(
				'aria-pressed',
				'false'
			);
			await expect(chart.getByRole('button', { name: 'Mileage', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await page.goto('/');
			await page.getByRole('link', { name: 'View progress charts', exact: true }).click();
			await expect(chart.getByRole('button', { name: 'Climbing', exact: true })).toHaveAttribute(
				'aria-pressed',
				'false'
			);
			await expect(
				page.getByRole('region', { name: 'Weekly plan targets', exact: true })
			).toContainText('TRIMP');
			await chart.getByLabel('Progress week', { exact: true }).selectOption('2');
			await expect(summary.locator('[data-metric="overall"]')).toContainText('Upcoming');
			for (const label of ['Overall', 'Mileage', 'Strength', 'Training Load'])
				await chart.getByRole('button', { name: label, exact: true }).click();
			await expect(chart.getByTestId('progress-actual')).toHaveCount(0);
			await expect(chart.getByText('Turn on a metric', { exact: false })).toBeVisible();
			await chart.getByRole('button', { name: 'Mileage', exact: true }).click();
			await chart.getByRole('button', { name: 'Training Load', exact: true }).click();
			await context.setOffline(true);
			await page.reload();
			await expect(page.getByRole('banner')).toContainText(/Offline[\s\S]*ready/);
			await expect(chart.getByRole('button', { name: 'Overall', exact: true })).toHaveAttribute(
				'aria-pressed',
				'false'
			);
			await expect(
				chart.getByRole('button', { name: 'Training Load', exact: true })
			).toHaveAttribute('aria-pressed', 'true');
			await context.setOffline(false);
			await page.goto(`/day?date=${missing.date}`);
			await expect(page.getByRole('banner')).toContainText(/Available offline|Offline[\s\S]*ready/);
			const strength = page
				.getByTestId('day-workouts')
				.getByRole('article')
				.filter({ has: page.getByRole('heading', { name: missing.title, exact: true }) });
			await strength.getByRole('button', { name: 'Edit workout', exact: true }).click();
			await page.getByLabel('Average heart rate').fill('145');
			await page.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await page.goto('/');
			// Mileage, climbing and strength are exactly on plan. Only load exceeds 100%.
			const dashboard = page.getByTestId('dashboard-progress').locator('strong');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(dashboard).toHaveText(/^1\d{2}(\.\d)?%$/);
			const overallPercent = await dashboard.innerText();
			await page.getByRole('link', { name: 'View progress charts', exact: true }).click();
			const loadPercent = await summary.locator('[data-metric="load"] strong').innerText();
			expect(parseFloat(loadPercent)).toBeGreaterThan(100);
			await expect(summary.locator('[data-metric="overall"] strong')).toHaveText(loadPercent);
			expect(overallPercent).toBe(loadPercent);
			await expect(chart.getByRole('button', { name: 'Overall', exact: true })).toHaveAttribute(
				'aria-pressed',
				'false'
			);
			await chart.getByRole('button', { name: 'Overall', exact: true }).click();
			await expect(chart.locator('circle[data-metric="overall"]')).toHaveCount(2);
			await expect(chart.locator('circle[data-metric="load"]')).toHaveCount(2);
			await page.setViewportSize({ width: 1440, height: 1000 });
			await chart.screenshot({ path: `test-results/${engine}-progress-multi-desktop.png` });
		} finally {
			await browser.close();
		}
	});
