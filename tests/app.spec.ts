import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const shadeColor = (page: Page, property: string, shade: string) =>
	page.evaluate(
		({ property, shade }) => {
			const probe = document.createElement('span');
			probe.style.setProperty(property, `var(--color-${shade})`);
			document.body.append(probe);
			const color = getComputedStyle(probe).getPropertyValue(property);
			probe.remove();
			return color;
		},
		{ property, shade }
	);

test('logs actual work, persists it, and reloads the installed shell offline', async ({
	page,
	context
}) => {
	const errors: string[] = [];
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();

	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	await page.getByRole('link', { name: 'Set my baseline' }).click();
	await page.getByLabel('Plan start').fill('2026-12-07');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
	await page.getByLabel('Actual distance').fill('4.2');
	await page.getByLabel('Actual elevation gain').fill('350');
	await page.getByLabel('Duration').fill('55');
	await page.getByLabel('Notes').fill('Trail loop. Fuel sat well.');
	await page.getByRole('button', { name: 'Save workout' }).click();
	await expect(page.locator('.dashboard-week')).toContainText('4.2');
	await page.reload();
	await expect(page.locator('.dashboard-week')).toContainText('4.2');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
	await expect(page.locator('.dashboard-week')).toContainText('4.2');
	await page.getByRole('link', { name: 'Training journal', exact: true }).click();
	await expect(page.getByText('Trail loop. Fuel sat well.')).toBeVisible();
	await context.setOffline(false);
	expect(errors).toEqual([]);
});

test('mobile layouts, dark appearance, plan browsing, and invalid imports', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Training dashboard' })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/mobile-dark.png', fullPage: true });
	await page.getByRole('link', { name: 'Kettlebell strength', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Own the descent' })).toBeVisible();
	await page.getByRole('link', { name: 'The full build', exact: true }).click();
	await expect(page.getByRole('table')).toBeVisible();
	await page.goto('/settings/device');
	await page.locator('input[type=file]').setInputFiles({
		name: 'bad.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{"version":2}')
	});
	await expect(page.getByRole('status')).toContainText('not a valid Ultra Coach');
	await page.getByRole('button', { name: 'Dismiss message' }).click();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('link', { name: 'This week', exact: true }).click();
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

test('race settings change the goal and training targets', async ({ page }) => {
	await page.goto('/');

	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	await page.getByRole('link', { name: 'Set my baseline' }).click();
	await page.getByLabel('Goal / race name').fill('Mountain 50K');
	await page.getByLabel('Race distance').fill('31.1');
	await page.getByLabel('Race elevation gain').fill('6500');
	await page.getByLabel('Current weekly miles').fill('40');
	await page.getByLabel('Current weekly gain').fill('3500');
	await page.getByLabel('Recent longest run').fill('16');
	await page.getByLabel('Plan targets').selectOption('manual');
	await page.getByLabel('Desired peak').fill('70');
	await page.getByLabel('Running days').selectOption('4');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await expect(page.locator('.eyebrow')).toContainText('31.1 miles');
	await expect(page.locator('.eyebrow')).toContainText('6,500 ft');
	await expect(
		page.locator('.dashboard-week').getByText('40', { exact: false }).first()
	).toBeVisible();
	await page.reload();
	await expect(page.locator('.eyebrow')).toContainText('31.1 miles');
});

test('daily running and strength use automatic goal-based targets without entering a peak', async ({
	page
}) => {
	await page.goto('/');

	await page.getByRole('button', { name: 'Explore sample plan' }).click();
	await page.getByRole('link', { name: 'Set my baseline' }).click();
	await page.getByLabel('Running days').selectOption('7');
	await page.getByLabel('Strength days').selectOption('7');
	await page.getByLabel('Current weekly miles').fill('45');
	await page.getByLabel('Current weekly gain').fill('5000');
	await page.getByLabel('Recent longest run').fill('20');
	await page.getByLabel('Peak run / hike hours available').fill('22');
	await expect(page.getByLabel('Desired peak')).toHaveCount(0);
	await expect(page.getByLabel('Training recommendation')).toContainText('80');
	await expect(page.getByLabel('Training recommendation')).toContainText(
		'2 main + 5 light support'
	);
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await page.getByRole('link', { name: 'This week', exact: true }).click();
	await expect(page.locator('.schedule .session-mark.run')).toHaveCount(7);
	await expect(page.locator('.schedule .session-mark.strength')).toHaveCount(7);
	await page.getByRole('link', { name: 'The full build', exact: true }).click();
	await expect(page.locator('.season-summary')).toContainText('80 mi');
	await page.reload();
	await page.getByRole('link', { name: 'Settings', exact: true }).click();
	await page.getByRole('link', { name: 'Race & training baseline', exact: true }).click();
	await expect(page.getByLabel('Strength days')).toHaveValue('7');
	await expect(page.getByLabel('Running days')).toHaveValue('7');
	await expect(page.getByLabel('Plan targets')).toHaveValue('suggested');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/daily-plan-settings-mobile.png', fullPage: true });
});

for (const mode of ['standalone', 'ios'] as const) {
	test(`${mode} installed mode uses bottom navigation with reachable settings`, async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.addInitScript((mode) => {
			if (mode === 'ios') Object.defineProperty(navigator, 'standalone', { value: true });
			else {
				const nativeMatchMedia = window.matchMedia.bind(window);
				window.matchMedia = (query) => {
					const media = nativeMatchMedia(query);
					if (query === '(display-mode: standalone)')
						Object.defineProperty(media, 'matches', { value: true });
					return media;
				};
			}
		}, mode);
		const apiRequests: string[] = [];
		page.on('request', (request) => {
			if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
		});
		await page.goto('/');
		const navigation = page.getByRole('navigation', { name: 'App navigation' });
		await expect(navigation).toBeVisible();
		await expect(page.locator('.sidebar')).toBeHidden();
		await expect(navigation.getByRole('link')).toHaveCount(7);
		await navigation.getByRole('link', { name: 'Day', exact: true }).click();
		await expect(page.getByRole('heading', { name: 'Daily training', exact: true })).toBeVisible();
		await expect(navigation.getByRole('link', { name: 'Week', exact: true })).toHaveCSS(
			'font-size',
			'11px'
		);
		await expect(page.getByRole('button', { name: 'Current week', exact: true })).toBeHidden();
		await navigation.getByRole('link', { name: 'Build', exact: true }).click();
		await expect(page.getByRole('table')).toBeVisible();
		await expect(navigation.getByRole('link', { name: 'Build', exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await navigation.getByRole('link', { name: 'Strength', exact: true }).click();
		await expect(page.getByRole('heading', { name: 'Own the descent' })).toBeVisible();
		await navigation.getByRole('link', { name: 'Journal', exact: true }).click();
		await expect(navigation.getByRole('link', { name: 'Journal', exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await navigation.getByRole('link', { name: 'Settings', exact: true }).click();
		await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
		await page.getByRole('link', { name: 'Race & training baseline', exact: true }).click();
		await expect(page.getByLabel('Race date')).toBeVisible();
		await expect(navigation.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await navigation.getByRole('link', { name: 'Week', exact: true }).click();
		await expect(page.getByLabel('Race date')).toBeHidden();
		await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
		const bar = await navigation.boundingBox();
		expect(bar!.y + bar!.height).toBe(844);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
		).toBe(true);
		await page.screenshot({ path: `test-results/${mode}-bottom-navigation.png` });
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.screenshot({ path: `test-results/${mode}-bottom-navigation-dark.png` });
		expect(apiRequests).toEqual([]);
	});
}

test('browser tabs retain navigation without an app bar', async ({ page }) => {
	await page.goto('/week');
	await expect(page).toHaveTitle(/Ultra Coach/);
	await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute(
		'href',
		'/manifest.webmanifest'
	);
	await expect(page.locator('head meta[name="theme-color"]')).toHaveAttribute('content', '#e8c532');
	await expect(page.locator('.sidebar')).toBeVisible();
	await expect(page.getByRole('navigation', { name: 'App navigation' })).toBeHidden();
	await expect(page.locator('.session:not(.rest-session) h3').first()).toHaveCSS(
		'font-weight',
		'600'
	);
	await expect(page.locator('.rest-session h3').first()).toHaveCSS('font-weight', '400');
	await expect(page.locator('.session + .session').first()).toHaveCSS('border-top-style', 'dashed');
	await expect(page.getByRole('button', { name: 'Log workout', exact: true }).first()).toHaveCSS(
		'flex-direction',
		'row'
	);
	const activeView = page.locator('.sidebar [aria-current="page"]');
	await activeView.hover();
	await expect(activeView).toHaveCSS(
		'background-color',
		await shadeColor(page, 'background-color', 'yellow-50')
	);
});

test('warm gray shades and yellow states follow light and dark appearance', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/week');
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 248, 245)');
	await expect(page.locator('.build-chart')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
	await expect(page.locator('.eyebrow')).toHaveCSS(
		'color',
		await shadeColor(page, 'color', 'gray-600')
	);
	await page.getByRole('button', { name: /^Week 4:/ }).click();
	const selectedBar = page.locator('.chart-bar.is-selected > span');
	await expect(selectedBar).toHaveCSS(
		'background-color',
		await shadeColor(page, 'background-color', 'yellow-400')
	);
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(23, 25, 22)');
	await expect(page.locator('.build-chart')).toHaveCSS(
		'background-color',
		await shadeColor(page, 'background-color', 'gray-900')
	);
	await expect(page.locator('.build-chart')).toHaveCSS(
		'border-top-color',
		await shadeColor(page, 'border-top-color', 'gray-700')
	);
	await expect(page.locator('.eyebrow')).toHaveCSS(
		'color',
		await shadeColor(page, 'color', 'gray-400')
	);
	await expect(selectedBar).toHaveCSS(
		'background-color',
		await shadeColor(page, 'background-color', 'yellow-400')
	);
	const activeView = page.locator('.sidebar [aria-current="page"]');
	await activeView.hover();
	await expect(activeView).toHaveCSS(
		'background-color',
		await shadeColor(page, 'background-color', 'yellow-950')
	);
	await page.getByRole('link', { name: 'Settings', exact: true }).click();
	await page.getByRole('link', { name: 'Race & training baseline', exact: true }).click();
	await page.getByLabel('Current weekly miles').focus();
	await expect(page.getByLabel('Current weekly miles')).toHaveCSS(
		'outline-color',
		await shadeColor(page, 'outline-color', 'yellow-300')
	);
});

const routes = [
	{ path: '/', title: 'Dashboard · Ultra Coach', heading: 'Training dashboard' },
	{ path: '/week', title: 'This week · Ultra Coach', heading: 'This week' },
	{ path: '/day', title: 'Day · Ultra Coach', heading: 'Daily training' },
	{ path: '/build', title: 'The full build · Ultra Coach', heading: 'Training plan' },
	{
		path: '/strength',
		title: 'Kettlebell strength · Ultra Coach',
		heading: 'Kettlebell strength'
	},
	{ path: '/journal', title: 'Training journal · Ultra Coach', heading: 'Training journal' },
	{ path: '/settings', title: 'Settings · Ultra Coach', heading: 'Settings' },
	{
		path: '/settings/training',
		title: 'Training settings \u00b7 Ultra Coach',
		heading: 'Race & training baseline'
	},
	{
		path: '/settings/heart-rate',
		title: 'Heart rate settings \u00b7 Ultra Coach',
		heading: 'Heart rate & training load'
	},
	{
		path: '/settings/strength',
		title: 'Strength settings \u00b7 Ultra Coach',
		heading: 'Strength workout settings'
	},
	{
		path: '/settings/device',
		title: 'Device settings \u00b7 Ultra Coach',
		heading: 'Device & backup'
	}
];

test('each route serves its own HTML and clean title, with client-side navigation and history', async ({
	page,
	request
}) => {
	for (const route of routes) {
		const response = await request.get(route.path);
		expect(response.status()).toBe(200);
		const html = await response.text();
		const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1];
		expect(title).toBe(route.title);
		expect(html.replaceAll('&amp;', '&')).toContain(route.heading);
	}
	await page.goto('/');
	await page.evaluate(() => {
		(window as Window & { documentMarker?: string }).documentMarker = 'previous';
	});
	const documentRequests: string[] = [];
	page.on('request', (request) => {
		if (request.resourceType() === 'document') documentRequests.push(request.url());
	});
	await page.getByRole('link', { name: 'The full build', exact: true }).click();
	await expect(page).toHaveURL(/\/build$/);
	await expect(page).toHaveTitle('The full build · Ultra Coach');
	expect(
		await page.evaluate(() => (window as Window & { documentMarker?: string }).documentMarker)
	).toBe('previous');
	await page.getByRole('link', { name: 'Kettlebell strength', exact: true }).click();
	await expect(page).toHaveURL(/\/strength$/);
	await page.goBack();
	await expect(page).toHaveTitle('The full build · Ultra Coach');
	await page.goForward();
	await expect(page).toHaveTitle('Kettlebell strength · Ultra Coach');
	await page.getByRole('link', { name: 'Training journal', exact: true }).click();
	await expect(page).toHaveTitle('Training journal · Ultra Coach');
	await page.getByRole('link', { name: 'Settings', exact: true }).click();
	await expect(page).toHaveTitle('Settings · Ultra Coach');
	await page.getByRole('link', { name: 'This week', exact: true }).click();
	await expect(page).toHaveTitle('This week · Ultra Coach');
	expect(
		await page.evaluate(() => (window as Window & { documentMarker?: string }).documentMarker)
	).toBe('previous');
	expect(documentRequests).toEqual([]);
	await page.goto('/week?week=3');
	await expect(page.locator('.week-selector h2')).toContainText('Week 03');
});

test('every prerendered page is available offline before it has been visited', async ({
	page,
	context
}) => {
	await page.goto('/');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	await page.reload();
	await context.setOffline(true);
	for (const route of routes.slice(1)) {
		await page.goto(route.path);
		await expect(page).toHaveTitle(route.title);
		await expect(page.getByRole('heading', { name: route.heading, exact: true })).toBeVisible();
	}
	await context.setOffline(false);
});

test('treadmill settings and explicitly estimated ascent survive page navigation and reload', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
	await page.goto('/settings/training');
	await page.evaluate(() => {
		(window as Window & { documentMarker?: string }).documentMarker = 'settings';
	});
	await page.getByLabel('Plan start').fill('2026-12-07');
	await page.getByLabel('Weekday running surface').selectOption('treadmill');
	await page.getByLabel('Treadmill maximum incline').fill('10');
	await page.getByRole('button', { name: 'Save baseline & rebuild' }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(
		await page.evaluate(() => (window as Window & { documentMarker?: string }).documentMarker)
	).toBe('settings');
	await page.getByRole('link', { name: 'This week', exact: true }).click();
	await expect(page.locator('.schedule')).toContainText('Treadmill: aim for about');
	await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
	await expect(page.getByRole('tab', { name: 'Treadmill', exact: true })).toHaveAttribute(
		'aria-selected',
		'true'
	);
	await page.getByLabel('Actual distance').fill('5');
	await page.getByLabel('Average incline').fill('5');
	await page.getByRole('button', { name: 'Use incline estimate' }).click();
	await expect(page.getByLabel('Actual elevation gain')).toHaveValue('1318');
	await page.getByLabel('Duration').fill('60');
	await page.getByRole('button', { name: 'Save workout' }).click();
	await page.getByRole('link', { name: 'Training journal', exact: true }).click();
	await expect(page.locator('.journal-totals')).toContainText('Treadmill');
	await expect(page.locator('.journal-totals')).toContainText('estimated ascent');
	await page.reload();
	await page.getByRole('button', { name: 'Edit', exact: true }).click();
	await expect(page.getByLabel('Average incline')).toHaveValue('5');
	await expect(page.getByLabel('Actual elevation gain')).toHaveValue('1318');
	await page.keyboard.press('Escape');
	await page.goto('/settings/training');
	await expect(page.getByLabel('Treadmill maximum incline')).toHaveValue('10');
});

test('Day shows today, other dates, full exercises, and shared logging without a refresh', async ({
	page
}) => {
	await page.clock.install({ time: new Date('2026-12-09T17:00:00Z') });
	await page.goto('/day');
	await expect(page).toHaveTitle('Day · Ultra Coach');
	await expect(page.getByLabel('Training date')).toHaveValue('2026-12-09');
	await page.evaluate(() => {
		(window as Window & { dayMarker?: string }).dayMarker = 'same document';
	});
	await page.getByRole('link', { name: 'Tomorrow', exact: true }).click();
	await expect(page).toHaveURL(/\/day\?date=2026-12-10$/);
	await expect(page.getByText('Kettlebell split squat', { exact: true })).toBeVisible();
	await expect(page.getByText('Controlled step-down', { exact: true })).toBeVisible();
	await expect(page.getByTestId('day-workouts')).toContainText('2 sets');
	await page.getByRole('link', { name: 'Friday', exact: true }).click();
	await expect(page.getByLabel('Training date')).toHaveValue('2026-12-11');
	await page.goBack();
	await expect(page.getByLabel('Training date')).toHaveValue('2026-12-10');
	await page.getByLabel('Training date').fill('2026-12-12');
	await expect(page).toHaveURL(/\/day\?date=2026-12-12$/);
	await expect(
		page.getByRole('heading', { name: 'Long trail run / hike', exact: true })
	).toBeVisible();
	await page.getByRole('link', { name: 'Today', exact: true }).click();
	await page.getByRole('link', { name: 'Previous day', exact: true }).click();
	const strength = page
		.getByTestId('day-workouts')
		.getByRole('article')
		.filter({ has: page.getByRole('heading', { name: 'Kettlebell A', exact: false }) });
	await expect(strength.getByText('Kettlebell deadlift', { exact: true })).toBeVisible();
	await strength.getByRole('button', { name: 'Log workout', exact: true }).click();
	await page.getByLabel('Duration').fill('35');
	await page.getByLabel('Notes').fill('Day route strength log');
	await page.getByRole('button', { name: 'Save workout', exact: true }).click();
	await expect(strength).toContainText('Recorded: 35 min');
	expect(await page.evaluate(() => (window as Window & { dayMarker?: string }).dayMarker)).toBe(
		'same document'
	);
	await page.getByRole('link', { name: 'Training journal', exact: true }).click();
	await expect(page.getByText('Day route strength log')).toBeVisible();
	await page.goto('/day?date=2027-06-01');
	await expect(
		page.getByRole('heading', { name: 'No workouts scheduled for this date', exact: true })
	).toBeVisible();
	await page.goto('/day?date=2026-02-30');
	await expect(page.getByText('That date is invalid. Showing today instead.')).toBeVisible();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByRole('link', { name: 'Tomorrow', exact: true }).click();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await page.screenshot({ path: 'test-results/day-mobile.png', fullPage: true });
});
