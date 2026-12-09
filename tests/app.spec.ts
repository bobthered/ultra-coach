import { expect, test } from '@playwright/test';

test('logs actual work, persists it, and reloads the installed shell offline', async ({
	page,
	context
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	await page.getByRole('button', { name: 'Set my baseline' }).click();
	await page.getByLabel('Plan start').fill('2026-12-07');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
	await page.getByLabel('Actual distance').fill('4.2');
	await page.getByLabel('Actual elevation gain').fill('350');
	await page.getByLabel('Duration').fill('55');
	await page.getByLabel('Notes').fill('Trail loop. Fuel sat well.');
	await page.getByRole('button', { name: 'Save workout' }).click();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	await expect(page.getByText('4.2 mi logged', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Training journal', exact: true }).click();
	await expect(page.getByText('Trail loop. Fuel sat well.')).toBeVisible();
	await context.setOffline(false);
	expect(errors).toEqual([]);
});

test('mobile layouts, dark appearance, plan browsing, and invalid imports', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'The work this week' })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/mobile-dark.png', fullPage: true });
	await page.getByRole('button', { name: 'Kettlebell strength', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Own the descent' })).toBeVisible();
	await page.getByRole('button', { name: 'The full build', exact: true }).click();
	await expect(page.getByRole('table')).toBeVisible();
	await page.locator('input[type=file]').setInputFiles({
		name: 'bad.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{"version":2}')
	});
	await expect(page.getByRole('status')).toContainText('not a valid Ultra Coach');
	await page.getByRole('button', { name: 'Dismiss message' }).click();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('button', { name: 'This week', exact: true }).click();
	await page.screenshot({ path: 'test-results/desktop-light.png', fullPage: true });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
});

test('manifest and icons are served with installable dimensions', async ({ request }) => {
	const manifestResponse = await request.get('/manifest.webmanifest');
	expect(manifestResponse.status()).toBe(200);
	const manifest = (await manifestResponse.json()) as {
		display: string;
		icons: { src: string; sizes: string }[];
	};
	expect(manifest.display).toBe('standalone');
	for (const icon of manifest.icons) {
		const response = await request.get(icon.src);
		expect(response.status()).toBe(200);
		const image = await response.body();
		expect(`${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`).toBe(icon.sizes);
	}
});
