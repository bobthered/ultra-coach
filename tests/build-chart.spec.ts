import { chromium, webkit, expect, test } from '@playwright/test';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} chart type persists across navigation, reload, and offline use`, async ({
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
				hasTouch: true
			});
			const page = await context.newPage();
			await page.goto('/week');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const types = page.getByRole('group', { name: 'Chart type', exact: true });
			await expect(types.getByRole('button', { name: 'Bar', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await page.getByRole('button', { name: /^Week 4:/ }).click();
			await types.getByRole('button', { name: 'Line', exact: true }).click();
			await expect(page.getByTestId('build-line-chart')).toBeVisible();
			await expect(page.locator('.chart-caption')).toContainText('Week 4');
			await expect(page.getByRole('button', { name: /^Week 4:/ })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await expect(page.locator('.chart-bar')).toHaveCount(0);
			await expect(page.getByTestId('build-line-chart').locator('polyline')).toHaveAttribute(
				'points',
				/\d+,\d+/
			);
			await page.getByRole('button', { name: /^Week 2:/ }).focus();
			await page.keyboard.press('Enter');
			await expect(page.locator('.chart-caption')).toContainText('Week 2');
			await page.getByRole('link', { name: 'The full build', exact: true }).click();
			await expect(page).toHaveURL(/\/build$/);
			await expect(page.getByRole('table')).toBeVisible();
			await expect(types.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await expect(page.getByTestId('build-line-chart')).toBeVisible();
			await page.reload();
			await expect(types.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await page.emulateMedia({ colorScheme: 'dark' });
			await page.getByRole('button', { name: /^Week 3:/ }).click();
			await expect(page.locator('.season-table tr.is-selected')).toContainText('03');
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
			).toBe(true);
			await page
				.locator('.build-chart')
				.screenshot({ path: `test-results/${engine}-line-chart-mobile.png` });
			await page.setViewportSize({ width: 1440, height: 1000 });
			await expect
				.poll(async () => {
					const plot = await page.locator('.chart-plot').boundingBox();
					const viewBox = await page.getByTestId('build-line-chart').getAttribute('viewBox');
					return Math.abs(Number(viewBox?.split(' ')[2]) - (plot?.width ?? 0));
				})
				.toBeLessThan(2);
			await page
				.locator('.build-chart')
				.screenshot({ path: `test-results/${engine}-line-chart-desktop.png` });
			await context.setOffline(true);
			await page.reload();
			await expect(types.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await types.getByRole('button', { name: 'Bar', exact: true }).click();
			await page.reload();
			await expect(types.getByRole('button', { name: 'Bar', exact: true })).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await expect(page.getByTestId('build-line-chart')).toHaveCount(0);
			await expect(page.locator('.chart-bar').first()).toBeVisible();
			await context.setOffline(false);
		} finally {
			await browser.close();
		}
	});
}

test('invalid preferences fall back to bars and storage failures keep the toggle usable', async ({
	page
}) => {
	await page.addInitScript(() => localStorage.setItem('ultra-coach.chart-type.v1', 'invalid'));
	await page.goto('/week');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	const types = page.getByRole('group', { name: 'Chart type', exact: true });
	await expect(types.getByRole('button', { name: 'Bar', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.evaluate(() => {
		Storage.prototype.setItem = () => {
			throw new Error('Storage unavailable');
		};
	});
	await types.getByRole('button', { name: 'Line', exact: true }).click();
	await expect(page.getByTestId('build-line-chart')).toBeVisible();
	await expect(page.getByRole('status')).toContainText('Chart choice could not be saved');
});
