import { chromium, webkit, devices, expect, test } from '@playwright/test';
import type { TrainingData } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} prepares a circuit, times work and recovery, and logs completion automatically`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({
				baseURL,
				viewport: { width: 390, height: 844 },
				isMobile: true,
				hasTouch: true,
				userAgent: devices['iPhone 13'].userAgent
			});
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
			await page.clock.pauseAt(new Date('2026-12-08T17:00:01Z'));
			await page.addInitScript(() =>
				Object.defineProperty(navigator, 'standalone', { get: () => true })
			);
			await page.goto('/day?date=2026-12-08');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Start guided workout' }).click();
			const guide = page.getByRole('dialog');
			await expect(
				guide.getByRole('heading', { name: 'Prepare workout', exact: true })
			).toBeVisible();
			await expect(guide.getByRole('button', { name: /1\. Goblet squat/ })).toBeVisible();
			await expect(guide.getByRole('button', { name: /5\. Suitcase carry/ })).toBeVisible();
			await guide.getByLabel('Sets / circuit rounds', { exact: true }).fill('3');
			await guide.getByLabel('Sets / circuit rounds', { exact: true }).press('Tab');
			await expect(guide.getByText(/Guided strength/)).toContainText('3');
			await guide.getByLabel('Sets / circuit rounds', { exact: true }).fill('2');
			await guide.getByLabel('Rest between exercises').fill('5');
			await guide.getByLabel('Rest between sets / rounds').fill('10');
			await guide.getByRole('button', { name: /1\. Goblet squat/ }).click();
			await guide.getByLabel('Goblet squat weight', { exact: true }).fill('25');
			await guide.getByLabel('Goblet squat weight', { exact: true }).press('Tab');
			await guide.getByLabel('Goblet squat reps').fill('11');
			await guide.getByRole('button', { name: 'Back to plan', exact: true }).click();
			await guide.getByRole('button', { name: /5\. Suitcase carry/ }).click();
			await guide.getByLabel('Suitcase carry duration').fill('52');
			await guide.getByRole('button', { name: 'Back to plan', exact: true }).click();
			await expect(guide.getByRole('button', { name: /5\. Suitcase carry/ })).toContainText(
				'52 sec / side'
			);
			await guide.evaluate((element) => {
				element.scrollTop = 0;
			});
			await page.screenshot({ path: `test-results/${engine}-guided-setup.png` });
			await page.clock.fastForward(120000);
			await expect(guide.getByLabel('Workout elapsed time', { exact: true })).toHaveCount(0);
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.reload();
			await page.getByRole('button', { name: 'Resume guided workout', exact: true }).click();
			await expect(guide.getByLabel('Sets / circuit rounds', { exact: true })).toHaveValue('2');
			await expect(guide.getByLabel('Rest between exercises')).toHaveValue('5');
			await page.clock.fastForward(60000);
			await guide.getByRole('button', { name: 'Begin Workout', exact: true }).click();
			await expect(guide.getByText('11 reps', { exact: true })).toBeVisible();
			await expect(guide.getByLabel('Workout elapsed time', { exact: true })).toHaveText(
				'00:00:00'
			);
			await context.setOffline(true);
			await page.clock.fastForward(60000);
			await guide.getByRole('button', { name: 'Complete', exact: true }).click();
			await expect(guide.getByLabel('Rest time remaining', { exact: true })).toHaveText('00:05');
			await expect(guide.getByText('Kettlebell step-up', { exact: true })).toBeVisible();
			await page.screenshot({ path: `test-results/${engine}-guided-rest.png` });
			await page.clock.fastForward(5000);
			await guide.getByRole('button', { name: 'Next set', exact: true }).click();
			await page.clock.fastForward(10000);
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.clock.fastForward(120000);
			await page.reload();
			await page.getByRole('button', { name: 'Resume guided workout', exact: true }).click();
			await expect(guide.getByLabel('Workout elapsed time', { exact: true })).toHaveText(
				'00:01:15'
			);
			await page.clock.fastForward(10000);
			await guide.getByRole('button', { name: 'Complete', exact: true }).click();
			await guide.getByRole('button', { name: 'Skip rest', exact: true }).click();
			for (let index = 2; index < 16; index++) {
				if ([6, 7, 14, 15].includes(index)) {
					await expect(guide.getByLabel('Exercise time remaining')).toHaveText('00:52');
				}
				if (index === 8) {
					await guide.getByRole('button', { name: 'Workout settings' }).click();
					await guide.getByLabel('Goblet squat reps').fill('9');
					await guide.getByRole('button', { name: 'Back to exercise' }).click();
					await expect(guide.getByText('9 reps', { exact: true })).toBeVisible();
				}
				await page.clock.fastForward(1000);
				await guide.getByRole('button', { name: 'Complete', exact: true }).click();
				if (index === 7) {
					await expect(guide.getByLabel('Rest time remaining', { exact: true })).toHaveText(
						'00:10'
					);
					await expect(guide.getByText('Rest between rounds', { exact: true })).toBeVisible();
				}
				if (index < 15) await guide.getByRole('button', { name: 'Skip rest', exact: true }).click();
			}
			await expect(guide.getByRole('status')).toContainText('Workout saved to your journal.');
			await expect(guide.getByLabel('Workout elapsed time', { exact: true })).toHaveText(
				'00:01:39'
			);
			await page.clock.fastForward(60000);
			await expect(guide.getByLabel('Workout elapsed time', { exact: true })).toHaveText(
				'00:01:39'
			);
			const stored = await page.evaluate(
				() => JSON.parse(localStorage.getItem('ultra-coach.training.v1') ?? '{}') as TrainingData
			);
			expect(Object.keys(stored.entries)).toEqual(['2026-12-08-strengthA']);
			expect(stored.entries['2026-12-08-strengthA'].minutes).toBe(2);
			expect(stored.entries['2026-12-08-strengthA'].guided?.elapsedMs).toBe(99000);
			expect(stored.entries['2026-12-08-strengthA'].guided?.records).toHaveLength(16);
			expect(stored.strengthSettings?.A?.rounds).toBe(2);
			expect(stored.strengthSettings?.A?.targets).toEqual({
				'Goblet squat': 9,
				'Suitcase carry': 52
			});
			expect(
				stored.entries['2026-12-08-strengthA'].guided?.records
					.filter((record) => record.exercise === 'Goblet squat')
					.map((record) => record.actual)
			).toEqual([11, 9]);
			await page.clock.resume();
			await page.reload();
			await page
				.getByRole('navigation', { name: 'App navigation' })
				.getByRole('link', { name: 'Journal', exact: true })
				.click();
			await expect(page.getByText(/Total workout time: 00:01:39/)).toBeVisible();
			await expect(
				page.getByRole('button', { name: 'Resume guided workout', exact: true })
			).toHaveCount(0);
			await context.setOffline(false);
		} finally {
			await browser.close();
		}
	});
}
