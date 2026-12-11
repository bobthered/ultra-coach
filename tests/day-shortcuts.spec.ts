import { chromium, webkit, expect, test } from '@playwright/test';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} Day shortcuts show consecutive dates and roll forward at local midnight`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const page = await browser.newPage({
				baseURL,
				viewport: { width: 390, height: 844 },
				timezoneId: 'America/New_York'
			});
			await page.clock.install({ time: new Date('2026-12-12T04:59:00Z') });
			await page.goto('/day');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const shortcuts = page.getByLabel('Quick dates', { exact: true });
			await expect(shortcuts.getByRole('link')).toHaveText(['Today', 'Tomorrow', 'Sunday']);
			await shortcuts.getByRole('link', { name: 'Tomorrow', exact: true }).click();
			await expect(page.getByLabel('Training date')).toHaveValue('2026-12-12');
			await shortcuts.getByRole('link', { name: 'Sunday', exact: true }).click();
			await expect(page).toHaveURL(/\/day\?date=2026-12-13$/);
			await expect(page.getByLabel('Training date')).toHaveValue('2026-12-13');
			await shortcuts.getByRole('link', { name: 'Today', exact: true }).click();
			await page.clock.fastForward(120000);
			await expect(shortcuts.getByRole('link')).toHaveText(['Today', 'Tomorrow', 'Monday']);
			await expect(page.getByLabel('Training date')).toHaveValue('2026-12-12');
			await shortcuts.getByRole('link', { name: 'Monday', exact: true }).click();
			await expect(page.getByLabel('Training date')).toHaveValue('2026-12-14');
			await page.clock.fastForward(86400000);
			await expect(shortcuts.getByRole('link')).toHaveText(['Today', 'Tomorrow', 'Tuesday']);
			await shortcuts.getByRole('link', { name: 'Tuesday', exact: true }).click();
			await expect(page.getByLabel('Training date')).toHaveValue('2026-12-15');
		} finally {
			await browser.close();
		}
	});
}
