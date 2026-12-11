import { chromium, webkit, devices, expect, test, type Locator } from '@playwright/test';

const expectContained = async (input: Locator) => {
	const bounds = await input.evaluate((element) => {
		const control = element.getBoundingClientRect();
		const container = element.closest('label')!.getBoundingClientRect();
		return {
			left: control.left,
			right: control.right,
			containerLeft: container.left,
			containerRight: container.right
		};
	});
	expect(bounds.left).toBeGreaterThanOrEqual(bounds.containerLeft - 1);
	expect(bounds.right).toBeLessThanOrEqual(bounds.containerRight + 1);
	await expect(input).toHaveCSS('box-sizing', 'border-box');
	await expect(input).toHaveCSS('appearance', 'none');
	await expect(input).toHaveCSS('height', '48px');
};

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} mobile dates stay within settings and Day controls at narrow widths`, async ({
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
			for (const width of [320, 390, 600]) {
				await page.setViewportSize({ width, height: 844 });
				for (const colorScheme of ['light', 'dark'] as const) {
					await page.emulateMedia({ colorScheme });
					await page.goto('/settings/training');
					await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
					for (const name of ['Plan start', 'Race date']) {
						const date = page.getByLabel(name, { exact: true });
						await expectContained(date);
						await date.fill('');
						await expectContained(date);
						await date.fill(name === 'Plan start' ? '2026-12-07' : '2027-04-23');
						await expectContained(date);
					}
					await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
					await page.goto('/settings/training');
					await expect(page.getByLabel('Plan start', { exact: true })).toHaveValue('2026-12-07');
					await expect(page.getByLabel('Race date', { exact: true })).toHaveValue('2027-04-23');
					await page.goto('/day?date=2026-12-08');
					await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
					const date = page.getByLabel('Training date', { exact: true });
					await expectContained(date);
					await date.fill('2026-12-12');
					await date.press('Tab');
					await expect(page).toHaveURL(/\/day\?date=2026-12-12$/);
					await expectContained(date);
					const input = await date.boundingBox();
					const previous = await page
						.getByRole('link', { name: 'Previous day', exact: true })
						.boundingBox();
					const next = await page
						.getByRole('link', { name: 'Next day', exact: true })
						.boundingBox();
					expect(input!.x).toBeGreaterThanOrEqual(previous!.x + previous!.width);
					expect(input!.x + input!.width).toBeLessThanOrEqual(next!.x);
					expect(
						await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
					).toBe(true);
					if (width === 390) {
						await date.scrollIntoViewIfNeeded();
						await page.screenshot({ path: `test-results/${engine}-date-${colorScheme}.png` });
					}
				}
			}
		} finally {
			await browser.close();
		}
	});
}
