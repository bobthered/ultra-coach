import { chromium, webkit, expect, test } from '@playwright/test';

for (const engine of ['chromium', 'webkit'] as const) {
	test(`${engine} saved rounds agree across Day, Home, Week, previews, and guides`, async ({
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
			await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
			await page.addInitScript(() =>
				Object.defineProperty(navigator, 'standalone', { get: () => true })
			);
			await page.goto('/day?date=2026-12-08');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const day = page.getByTestId('day-workouts');
			const guide = page.getByRole('dialog');
			await day.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(guide.getByLabel('Sets / circuit rounds', { exact: true })).toHaveValue('2');
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.clock.fastForward(1000);
			await page
				.getByRole('navigation', { name: 'App navigation' })
				.getByRole('link', { name: 'Settings', exact: true })
				.click();
			await page.getByRole('link', { name: 'Strength workout settings', exact: true }).click();
			const settings = page.getByRole('region', { name: 'Strength workout settings' });
			await settings.getByLabel('Circuit rounds').fill('4');
			await settings.getByLabel('Circuit rounds').press('Tab');
			await page
				.getByRole('navigation', { name: 'App navigation' })
				.getByRole('link', { name: 'Day', exact: true })
				.click();
			await expect(day).toContainText('4 circuit rounds');
			await expect(day).toContainText('4 circuit rounds, 30');
			await expect(day.getByText(/4 sets$/)).toHaveCount(5);
			await expect(day).not.toContainText('2 sets per exercise');
			await day.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(guide.getByLabel('Sets / circuit rounds', { exact: true })).toHaveValue('4');
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page
				.getByRole('navigation', { name: 'App navigation' })
				.getByRole('link', { name: 'Home', exact: true })
				.click();

			await page.getByRole('button', { name: 'Explore sample plan' }).click();
			await expect(page.getByRole('region', { name: 'Today’s training' })).toContainText(
				'4 circuit rounds'
			);
			await page
				.getByRole('navigation', { name: 'App navigation' })
				.getByRole('link', { name: 'Week', exact: true })
				.click();
			const workout = page.locator('.session').filter({
				has: page.getByRole('heading', { name: 'Kettlebell A · climbing', exact: true })
			});
			await expect(workout).toContainText('4 circuit rounds');
			await workout.getByRole('button', { name: 'View exercises', exact: true }).click();
			await expect(guide).toContainText('4 circuit rounds');
			await guide.getByRole('button', { name: 'Close exercise preview', exact: true }).click();
			await page.goto('/day?date=2026-12-10');
			await expect(day).toContainText('2 circuit rounds');
			await page.goto('/day?date=2026-12-08');
			await day.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await guide.getByRole('button', { name: 'Begin Workout', exact: true }).click();
			await expect(guide.getByText('Round 1 / 4', { exact: true })).toBeVisible();
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.clock.fastForward(1000);
			await page.goto('/settings/strength');
			await expect(settings.getByLabel('Circuit rounds')).toHaveValue('4');
			await settings.getByLabel('Circuit rounds').fill('6');
			await settings.getByLabel('Circuit rounds').press('Tab');
			await page.goto('/day?date=2026-12-08');
			await expect(day).toContainText('6 circuit rounds');
			await day.getByRole('button', { name: 'Start guided workout', exact: true }).click();
			await expect(guide.getByText('Round 1 / 4', { exact: true })).toBeVisible();
			await guide.getByRole('button', { name: 'Save progress and close guide' }).click();
			await page.goto('/settings/strength');
			await expect(settings.getByLabel('Circuit rounds')).toHaveValue('6');
			await settings.getByLabel('Circuit rounds').fill('');
			await settings.getByLabel('Circuit rounds').press('Tab');
			await page.goto('/day?date=2026-12-08');
			await expect(day).toContainText('2 circuit rounds');
			await context.setOffline(true);
			await page.reload();
			await expect(page.getByRole('banner')).toContainText(/Offline[\s\S]*ready/);
			await expect(day).toContainText('2 circuit rounds');
			await context.setOffline(false);
		} finally {
			await browser.close();
		}
	});
}
