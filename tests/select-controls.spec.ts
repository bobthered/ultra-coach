import { chromium, webkit, devices, expect, test } from '@playwright/test';

for (const engine of ['chromium', 'webkit'] as const) {
	for (const colorScheme of ['light', 'dark'] as const) {
		test(`${engine} ${colorScheme} mobile selects match input/button height and retain bindings`, async ({
			baseURL
		}) => {
			const browser = await (engine === 'chromium' ? chromium : webkit).launch({
				channel: engine === 'chromium' ? 'chrome' : undefined
			});
			try {
				const page = await browser.newPage({
					baseURL,
					viewport: { width: 390, height: 844 },
					isMobile: true,
					hasTouch: true,
					userAgent: devices['iPhone 13'].userAgent
				});
				await page.addInitScript(() =>
					Object.defineProperty(navigator, 'standalone', { get: () => true })
				);
				await page.emulateMedia({ colorScheme });
				await page.goto('/settings/training');
				await expect(page.getByLabel('Current weekly miles')).toBeVisible();
				for (const select of await page.getByRole('combobox').all()) {
					await expect(select).toHaveCSS('height', '48px');
					await expect(select).toHaveCSS('font-size', '16px');
					await expect(select).toHaveCSS('appearance', 'none');
					await expect(select).toHaveCSS('-webkit-appearance', 'none');
					await expect(select.locator('..').locator('svg')).toHaveCount(1);
				}
				await expect(page.getByLabel('Current weekly miles')).toHaveCSS('height', '48px');
				await expect(page.getByRole('button', { name: 'Save baseline & rebuild' })).toHaveCSS(
					'height',
					'48px'
				);
				await page.getByLabel('Running days / week').selectOption('7');
				await expect(page.getByLabel('Running days / week')).toHaveValue('7');
				await page.getByLabel('Goal focus').selectOption('strong');
				await expect(page.getByLabel('Goal focus')).toHaveValue('strong');
				await page.getByLabel('Goal focus').focus();
				await expect(page.getByLabel('Goal focus')).toHaveCSS('outline-style', 'solid');
				await page.getByLabel('Goal focus').scrollIntoViewIfNeeded();
				await page.screenshot({ path: `test-results/${engine}-select-${colorScheme}.png` });
				expect(
					await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
				).toBe(true);
				await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
				await page.goto('/settings/training');
				await expect(page.getByLabel('Running days / week')).toHaveValue('7');
				await expect(page.getByLabel('Goal focus')).toHaveValue('strong');
				await page.goto('/settings/strength');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await page.getByLabel('Weight unit').selectOption('kg');
				await expect(page.getByLabel('Weight unit')).toHaveValue('kg');
				await page.getByLabel('Workout routine').selectOption('B');
				await expect(
					page.getByLabel('Kettlebell split squat weight', { exact: true })
				).toBeVisible();
			} finally {
				await browser.close();
			}
		});
	}
}
