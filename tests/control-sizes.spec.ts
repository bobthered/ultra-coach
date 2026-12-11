import { chromium, webkit, expect, test, type Page } from '@playwright/test';

const expectDefaultControls = async (page: Page) => {
	const mismatches = await page
		.locator('input:not([type="file"]):not([type="hidden"]), select, button')
		.evaluateAll((controls) =>
			controls
				.filter((control) => {
					const box = control.getBoundingClientRect();
					return box.width > 0 && box.height > 0 && Math.abs(box.height - 48) > 0.5;
				})
				.map((control) => ({
					label:
						control.getAttribute('aria-label') ?? control.textContent?.trim() ?? control.tagName,
					height: control.getBoundingClientRect().height
				}))
		);
	expect(mismatches).toEqual([]);
};

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} default controls are 3rem on desktop and mobile without shrinking chart graphics`, async ({
		baseURL
	}) => {
		test.setTimeout(90000);
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			for (const viewport of [
				{ width: 1440, height: 1000 },
				{ width: 390, height: 844 }
			]) {
				const page = await browser.newPage({
					baseURL,
					viewport,
					isMobile: viewport.width < 720,
					hasTouch: viewport.width < 720
				});
				await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
				for (const colorScheme of ['light', 'dark'] as const) {
					await page.emulateMedia({ colorScheme });
					await page.goto('/settings/training');
					await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
					await expectDefaultControls(page);
					await expect(page.getByLabel('Plan start', { exact: true })).toHaveCSS('height', '48px');
					await expect(page.getByLabel('Race date', { exact: true })).toHaveCSS('height', '48px');
				}
				await page.goto('/day?date=2026-12-08');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await expectDefaultControls(page);
				await page.screenshot({ path: `test-results/${engine}-controls-${viewport.width}.png` });
				await page.getByRole('button', { name: 'Start guided workout', exact: true }).click();
				const guide = page.getByRole('dialog');
				await expect(
					guide.getByRole('button', { name: 'Begin Workout', exact: true })
				).toBeVisible();
				await expectDefaultControls(page);
				await guide.getByRole('button', { name: 'Begin Workout', exact: true }).click();
				await expectDefaultControls(page);
				await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
				await page.goto('/week');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await expectDefaultControls(page);
				const bars = page.locator('.chart-bar > span');
				const tallest = await bars.evaluateAll((elements) =>
					Math.max(...elements.map((element) => element.getBoundingClientRect().height))
				);
				const plot = await page.locator('.chart-plot').boundingBox();
				expect(tallest).toBeGreaterThan(100);
				expect(Math.abs(tallest - (plot?.height ?? 0))).toBeLessThan(2);
				await page
					.getByRole('group', { name: 'Chart type', exact: true })
					.getByRole('button', { name: 'Line', exact: true })
					.click();
				await expectDefaultControls(page);
				await page.locator('.chart-plot').scrollIntoViewIfNeeded();
				const circle = page.getByTestId('build-line-chart').locator('circle').nth(3);
				const cx = Number(await circle.getAttribute('cx'));
				const cy = Number(await circle.getAttribute('cy'));
				const chart = await page.locator('.chart-plot').boundingBox();
				await page.mouse.click((chart?.x ?? 0) + cx, (chart?.y ?? 0) + cy);
				await expect(page.locator('.chart-caption')).toContainText('Week 4');
				await page.close();
			}
		} finally {
			await browser.close();
		}
	});
}
