import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';

// Serve two deployment versions using the real built worker and app assets.
const deploymentServer = async () => {
	const upstream = 'http://127.0.0.1:5189';
	const originalWorker = await (await fetch(`${upstream}/service-worker.js`)).text();
	const { version } = (await (await fetch(`${upstream}/_app/version.json`)).json()) as {
		version: string;
	};
	if (!originalWorker.includes(version))
		throw new Error('Build version not found in service worker.');
	const deployment = { number: 1 };
	const server = createServer((request, response) => {
		void (async () => {
			const url = request.url ?? '/';
			if (url.split('?')[0] === '/service-worker.js') {
				response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
				response.end(
					originalWorker.replaceAll(version, `${version}-deployment-${deployment.number}`)
				);
				return;
			}
			const result = await fetch(`${upstream}${url}`, {
				headers: { 'Accept-Encoding': 'identity' }
			});
			for (const [key, value] of result.headers)
				if (
					![
						'content-length',
						'content-encoding',
						'transfer-encoding',
						'connection',
						'etag',
						'cache-control'
					].includes(key)
				)
					response.setHeader(key, value);
			response.statusCode = result.status;
			response.setHeader('Cache-Control', 'no-store');
			if (result.headers.get('content-type')?.includes('text/html')) {
				const html = await result.text();
				response.end(
					html.replace(
						'</head>',
						`<meta name="test-deployment" content="${deployment.number}"></head>`
					)
				);
			} else response.end(Buffer.from(await result.arrayBuffer()));
		})().catch((error: unknown) => {
			response.statusCode = 500;
			response.end(String(error));
		});
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	return {
		deployment,
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		close: () =>
			new Promise<void>((resolve, reject) => {
				server.close((error) => {
					if (error) reject(error);
					else resolve();
				});
				server.closeAllConnections();
			})
	};
};

test('a second deployment automatically activates and reloads while preserving saved logs', async ({
	page
}) => {
	const server = await deploymentServer();
	try {
		await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
		await page.goto(server.url);
		await page.getByRole('button', { name: 'Explore sample plan' }).click();
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
		await page.getByLabel('Actual distance').fill('4.2');
		await page.getByLabel('Duration').fill('55');
		await page.getByLabel('Notes').fill('Keep after deployment');
		await page.getByRole('button', { name: 'Save workout', exact: true }).click();
		await page.goto(`${server.url}/settings/device`);
		server.deployment.number = 2;
		await page.getByRole('button', { name: 'Check for updates', exact: true }).click();
		await expect(page.locator('meta[name="test-deployment"]')).toHaveAttribute('content', '2', {
			timeout: 20000
		});
		await page.goto(server.url);
		await page.getByRole('button', { name: 'Explore sample plan' }).click();
		await expect(page.getByRole('progressbar', { name: 'Mileage' })).toHaveAttribute(
			'value',
			'4.2'
		);
		await page.getByRole('link', { name: 'Training journal', exact: true }).click();
		await expect(page.getByText('Keep after deployment')).toBeVisible();
	} finally {
		await server.close();
	}
});

test('resume checks download an update but defer reload until an open workout is saved', async ({
	page
}) => {
	const server = await deploymentServer();
	try {
		await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
		await page.goto(server.url);
		await page.getByRole('button', { name: 'Explore sample plan' }).click();
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
		await page.getByLabel('Actual distance').fill('3');
		await page.getByLabel('Duration').fill('40');
		await page.getByLabel('Notes').fill('Unfinished work survives update');
		await page.clock.fastForward(61_000);
		server.deployment.number = 2;
		await page.evaluate(() => window.dispatchEvent(new Event('focus')));
		await expect(page.locator('button').filter({ hasText: /^Update app$/ })).toBeDisabled({
			timeout: 20000
		});
		await expect(page.locator('meta[name="test-deployment"]')).toHaveAttribute('content', '1');
		await expect(page.getByLabel('Notes')).toHaveValue('Unfinished work survives update');
		await page.getByRole('button', { name: 'Save workout', exact: true }).click();
		await expect(page.locator('meta[name="test-deployment"]')).toHaveAttribute('content', '2', {
			timeout: 20000
		});
		await page.getByRole('link', { name: 'Training journal', exact: true }).click();
		await expect(page.getByText('Unfinished work survives update')).toBeVisible();
	} finally {
		await server.close();
	}
});

test('guided strength defers deployment reload and preserves its draft after closing', async ({
	page
}) => {
	const server = await deploymentServer();
	try {
		await page.clock.install({ time: new Date('2026-12-08T17:00:00Z') });
		await page.goto(server.url);
		await page.getByRole('button', { name: 'Explore sample plan' }).click();
		await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Start guided workout' }).click();
		await page.getByRole('button', { name: 'Begin Workout', exact: true }).click();
		await page.getByLabel('Weight per kettlebell', { exact: true }).fill('25');
		await page.getByLabel('Weight per kettlebell', { exact: true }).press('Tab');
		await page.clock.fastForward(61_000);
		server.deployment.number = 2;
		await page.evaluate(() => window.dispatchEvent(new Event('focus')));
		await expect(page.locator('button').filter({ hasText: /^Update app$/ })).toBeDisabled({
			timeout: 20000
		});
		await expect(page.locator('meta[name="test-deployment"]')).toHaveAttribute('content', '1');
		await expect(page.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');
		await page.getByRole('button', { name: 'Save progress and close guide' }).click();
		await expect(page.locator('meta[name="test-deployment"]')).toHaveAttribute('content', '2', {
			timeout: 20000
		});
		await page.getByRole('button', { name: 'Resume guided workout' }).click();
		await expect(page.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');
	} finally {
		await server.close();
	}
});
