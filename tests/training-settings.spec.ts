import { chromium, webkit, expect, test } from '@playwright/test';
import { parseBackup } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} training settings group fields, disclose guidance, and save changes from every section`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
			await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
			await page.goto('/settings/training');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			for (const name of [
				'Race goal',
				'Current training',
				'Weekly routine',
				'Terrain & treadmill',
				'Plan targets'
			])
				await expect(page.getByRole('group', { name, exact: true })).toBeVisible();
			const targets = page.getByRole('group', { name: 'Plan targets', exact: true });
			await expect(page.getByLabel('Training recommendation')).toBeHidden();
			await expect(page.getByLabel('Suggested plan summary')).toBeVisible();
			await targets.getByText('How targets are calculated', { exact: true }).click();
			await expect(page.getByLabel('Training recommendation')).toBeVisible();
			await targets.getByText('How targets are calculated', { exact: true }).click();
			await page
				.getByRole('group', { name: 'Race goal', exact: true })
				.getByLabel('Goal / race name')
				.fill('Mountain hundred');
			await page
				.getByRole('group', { name: 'Current training', exact: true })
				.getByLabel('Current weekly miles')
				.fill('35');
			await page
				.getByRole('group', { name: 'Weekly routine', exact: true })
				.getByLabel('Running days / week')
				.selectOption('6');
			await page
				.getByRole('group', { name: 'Weekly routine', exact: true })
				.getByLabel('Available kettlebells')
				.fill('16 kg, 24 kg');
			await page
				.getByRole('group', { name: 'Terrain & treadmill', exact: true })
				.getByLabel('Treadmill maximum incline')
				.fill('15');
			await targets.getByLabel('Plan targets').selectOption('manual');
			await targets.getByLabel('Desired peak').fill('65');
			await targets.getByLabel('Peak weekly gain').fill('9000');
			await expect(page.getByLabel('Suggested plan summary')).toHaveCount(0);
			await targets.getByText('Training-load assumptions', { exact: true }).click();
			const runIntensity = targets.getByLabel('Planned run intensity - % HR reserve', {
				exact: true
			});
			await expect(runIntensity).toHaveValue('55');
			await runIntensity.fill('60');
			await targets
				.getByLabel('Planned strength intensity - % HR reserve', { exact: true })
				.fill('45');
			for (const viewport of [
				{ width: 390, height: 844 },
				{ width: 1440, height: 1000 }
			]) {
				await page.setViewportSize(viewport);
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
					true
				);
				await expect(page.getByLabel('Race date', { exact: true })).toHaveCSS('height', '48px');
				await page.screenshot({
					path: `test-results/${engine}-training-sections-${viewport.width}.png`,
					fullPage: true
				});
			}
			await page.getByRole('button', { name: 'Save baseline & rebuild', exact: true }).click();
			await expect(page).toHaveURL(/\/$/);
			const saved = parseBackup(
				await page.evaluate(() => localStorage.getItem('ultra-coach.training.v1')!)
			);
			expect(saved.profile.raceName).toBe('Mountain hundred');
			expect(saved.profile.weeklyMiles).toBe(35);
			expect(saved.profile.runDays).toBe(6);
			expect(saved.profile.kettlebells).toBe('16 kg, 24 kg');
			expect(saved.profile.treadmillMaxIncline).toBe(15);
			expect(saved.profile.peakMiles).toBe(65);
			expect(saved.profile.peakGain).toBe(9000);
			expect(saved.profile.plannedRunHrr).toBe(60);
			expect(saved.profile.plannedStrengthHrr).toBe(45);
			await page.goto('/settings/training');
			await page.getByText('Training-load assumptions', { exact: true }).click();
			await expect(
				page.getByLabel('Planned run intensity - % HR reserve', { exact: true })
			).toHaveValue('60');
		} finally {
			await browser.close();
		}
	});
}
