import { chromium, webkit, expect, test } from '@playwright/test';
import { parseBackup } from '../src/lib/training/training.ts';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} settings sections are focused routes with saved values, client navigation, backups and offline reloads`, async ({
		baseURL
	}) => {
		test.setTimeout(90000);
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
			await page.goto('/settings');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(
				page.getByRole('heading', { level: 1, name: 'Settings', exact: true })
			).toBeVisible();
			const index = page.getByRole('region', { name: 'Settings', exact: true });
			await expect(index.getByRole('link')).toHaveCount(7);
			await expect(page.getByRole('spinbutton')).toHaveCount(0);
			await expect(page.getByRole('button', { name: 'Export backup', exact: true })).toHaveCount(0);
			await page.screenshot({
				path: `test-results/${engine}-settings-index-mobile.png`,
				fullPage: true
			});
			await page.evaluate(() => {
				Object.assign(window, { settingsDocumentMarker: 'same-document' });
				const event = new Event('beforeinstallprompt', { cancelable: true });
				Object.assign(event, {
					prompt: () => Promise.resolve(),
					userChoice: Promise.resolve({ outcome: 'dismissed' })
				});
				window.dispatchEvent(event);
			});
			const documentRequests: string[] = [];
			page.on('request', (request) => {
				if (request.resourceType() === 'document') documentRequests.push(request.url());
			});
			await index.getByRole('link', { name: 'Race & training baseline', exact: true }).click();
			await expect(page).toHaveURL(/\/settings\/training$/);
			await expect(page).toHaveTitle('Training settings · Ultra Coach');
			await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
			await expect(page.getByLabel('Resting heart rate')).toHaveCount(0);
			await page.getByLabel('Current weekly miles').fill('35');
			await page.getByRole('button', { name: 'Save baseline & rebuild', exact: true }).click();
			await expect(page).toHaveURL(/\/$/);
			await page.getByRole('link', { name: 'Settings', exact: true }).click();
			await index.getByRole('link', { name: 'Heart rate & training load', exact: true }).click();
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(
				'Heart rate & training load'
			);
			await expect(page.getByLabel('Current weekly miles')).toHaveCount(0);
			await page.getByLabel('Resting heart rate').fill('50');
			await page.getByLabel('Maximum heart rate').fill('190');
			await page.getByRole('button', { name: 'Save heart-rate settings', exact: true }).click();
			await expect(page.getByText('Heart-rate settings saved.', { exact: true })).toBeVisible();
			await page.getByRole('link', { name: 'All settings', exact: true }).click();
			await index.getByRole('link', { name: 'Strength workout settings', exact: true }).click();
			await page.getByLabel('Circuit rounds').fill('4');
			await page.getByLabel('Circuit rounds').press('Tab');
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Strength workout settings');
			await page.getByRole('link', { name: 'All settings', exact: true }).click();
			await index.getByRole('link', { name: 'Device & backup', exact: true }).click();
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Device & backup');
			await expect(page.getByRole('button', { name: 'Install app', exact: true })).toBeVisible();
			const download = page.waitForEvent('download');
			await page.getByRole('button', { name: 'Export backup', exact: true }).click();
			expect((await download).suggestedFilename()).toBe('ultra-coach-2026-12-08.json');
			const saved = parseBackup(
				await page.evaluate(() => localStorage.getItem('ultra-coach.training.v1')!)
			);
			expect(saved.profile.weeklyMiles).toBe(35);
			expect(saved.heartRateSettings?.maxHeartRate).toBe(190);
			expect(saved.strengthSettings?.A?.rounds).toBe(4);
			expect(
				await page.evaluate(
					() => (window as Window & { settingsDocumentMarker?: string }).settingsDocumentMarker
				)
			).toBe('same-document');
			expect(documentRequests).toEqual([]);
			await page.screenshot({
				path: `test-results/${engine}-settings-device-mobile.png`,
				fullPage: true
			});
			await context.setOffline(true);
			for (const route of [
				'training',
				'heart-rate',
				'strength',
				'device',
				'setup',
				'races',
				'account'
			]) {
				await page.goto(`/settings/${route}`);
				await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
				await expect(page.getByRole('link', { name: 'All settings', exact: true })).toBeVisible();
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
					true
				);
				if (route === 'training')
					await expect(page.getByLabel('Current weekly miles')).toHaveValue('35');
				if (route === 'heart-rate')
					await expect(page.getByLabel('Maximum heart rate')).toHaveValue('190');
				if (route === 'strength') await expect(page.getByLabel('Circuit rounds')).toHaveValue('4');
			}
			await page.goto('/settings#heart-rate-title');
			await expect(page).toHaveURL(/\/settings\/heart-rate$/);
			await expect(page.getByLabel('Resting heart rate')).toHaveValue('50');
		} finally {
			await browser.close();
		}
	});
}
