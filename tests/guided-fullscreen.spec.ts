import { chromium, webkit, expect, test, type Page } from '@playwright/test';

const expectScreenFit = async (page: Page) => {
	const guide = page.getByRole('dialog');
	const layout = await guide.evaluate((element) => {
		const bounds = element.getBoundingClientRect();
		const controls = [...element.querySelectorAll('button, input, img')];
		const overlaps = controls.flatMap((child, index) => {
			const a = child.getBoundingClientRect();
			return controls
				.slice(index + 1)
				.filter((other) => {
					const b = other.getBoundingClientRect();
					return (
						Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
						Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
					);
				})
				.map(
					(other) =>
						`${child.textContent?.trim() || child.tagName} / ${other.textContent?.trim() || other.tagName}`
				);
		});
		const outside = [
			...element.querySelectorAll('button, input, img, h2, h3, p, label, li, strong, span')
		]
			.filter((child) => {
				const box = child.getBoundingClientRect();
				return (
					box.width > 0 &&
					box.height > 0 &&
					(box.top < bounds.top - 1 ||
						box.left < bounds.left - 1 ||
						box.bottom > bounds.bottom + 1 ||
						box.right > bounds.right + 1)
				);
			})
			.map(
				(child) => child.textContent?.trim() || child.getAttribute('aria-label') || child.tagName
			);
		return {
			x: bounds.x,
			y: bounds.y,
			width: bounds.width,
			height: bounds.height,
			contentHeight: element.firstElementChild?.getBoundingClientRect().height,
			innerHeight: element.clientHeight,
			viewportWidth: window.innerWidth,
			viewportHeight: window.innerHeight,
			isScrollable: element.scrollHeight > element.clientHeight + 1,
			outside,
			overlaps
		};
	});
	if (layout.viewportWidth < 1024) {
		expect(layout.x).toBe(0);
		expect(layout.y).toBe(0);
		expect(layout.width).toBe(layout.viewportWidth);
		expect(layout.height).toBe(layout.viewportHeight);
	} else {
		expect(layout.width).toBeLessThanOrEqual(1024);
		expect(layout.height).toBeLessThanOrEqual(800);
		expect(layout.x).toBeGreaterThanOrEqual(32);
		expect(layout.y).toBeGreaterThanOrEqual(32);
		expect(Math.abs(layout.x * 2 + layout.width - layout.viewportWidth)).toBeLessThanOrEqual(1);
		expect(Math.abs(layout.y * 2 + layout.height - layout.viewportHeight)).toBeLessThanOrEqual(1);
	}
	expect(layout.contentHeight).toBe(layout.innerHeight);
	expect(layout.isScrollable, JSON.stringify(layout)).toBe(false);
	expect(layout.outside, JSON.stringify(layout)).toEqual([]);
	expect(layout.overlaps, JSON.stringify(layout)).toEqual([]);
	await expect(guide.getByRole('button', { name: 'Save progress and close guide' })).toBeInViewport(
		{ ratio: 1 }
	);
};

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} guide fills mobile screens and uses a centered desktop dialog without scrolling`, async ({
		baseURL
	}) => {
		test.setTimeout(120000);
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			for (const viewport of [
				{ width: 320, height: 568 },
				{ width: 390, height: 844 },
				{ width: 844, height: 390 },
				{ width: 1440, height: 900 },
				{ width: 1280, height: 720 }
			]) {
				const context = await browser.newContext({
					baseURL,
					viewport,
					colorScheme: 'dark',
					reducedMotion: 'reduce'
				});
				const page = await context.newPage();
				await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
				await page.goto('/day?date=2026-12-08');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await page.getByRole('button', { name: 'Start guided workout', exact: true }).click();
				const guide = page.getByRole('dialog');
				await expectScreenFit(page);
				await guide.getByLabel('Sets / circuit rounds', { exact: true }).fill('1');
				await guide.getByRole('button', { name: /1\. Goblet squat/ }).click();
				await expectScreenFit(page);
				await guide.getByRole('button', { name: 'Back to plan', exact: true }).click();
				await guide.getByRole('button', { name: 'Begin Workout', exact: true }).click();
				await expectScreenFit(page);
				await page.screenshot({
					path: `test-results/${engine}-${viewport.width}-guided-fullscreen.png`
				});
				await guide.getByRole('button', { name: 'Workout settings', exact: true }).click();
				await expectScreenFit(page);
				await guide.getByRole('button', { name: 'Back to exercise', exact: true }).click();
				await guide.getByRole('button', { name: 'Complete', exact: true }).click();
				await expectScreenFit(page);
				await guide.getByRole('button', { name: 'Skip rest', exact: true }).click();
				while (await guide.getByRole('button', { name: 'Complete', exact: true }).count()) {
					await expectScreenFit(page);
					if (await guide.getByRole('button', { name: 'Start timer', exact: true }).count()) {
						await guide.getByRole('button', { name: 'Start timer', exact: true }).click();
						await expectScreenFit(page);
						await guide.getByRole('button', { name: 'Pause timer', exact: true }).click();
						await expectScreenFit(page);
						await guide.getByRole('button', { name: 'Reset timer', exact: true }).click();
					}
					await guide.getByRole('button', { name: 'Complete', exact: true }).click();
					if (await guide.getByRole('button', { name: 'Skip rest', exact: true }).count())
						await guide.getByRole('button', { name: 'Skip rest', exact: true }).click();
				}
				await expectScreenFit(page);
				await guide.getByRole('button', { name: 'Next', exact: true }).click();
				await expectScreenFit(page);
				await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
				await expect(guide).toHaveCount(0);
				if (viewport.width === 320 || viewport.height === 390) {
					await page.goto('/day?date=2026-12-10');
					await page.getByRole('button', { name: 'Start guided workout', exact: true }).click();
					await expectScreenFit(page);
					await guide.getByLabel('Sets / circuit rounds', { exact: true }).fill('1');
					await guide.getByRole('button', { name: 'Begin Workout', exact: true }).click();
					while (await guide.getByRole('button', { name: 'Complete', exact: true }).count()) {
						await expectScreenFit(page);
						await guide.getByRole('button', { name: 'Complete', exact: true }).click();
						if (await guide.getByRole('button', { name: 'Skip rest', exact: true }).count())
							await guide.getByRole('button', { name: 'Skip rest', exact: true }).click();
					}
					await expectScreenFit(page);
				}
				await context.close();
			}
		} finally {
			await browser.close();
		}
	});
}
