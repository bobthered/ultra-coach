import { test, expect, webkit } from '@playwright/test';
import { STORAGE_KEY, defaultProfile } from '../src/lib/training/training.ts';
import { decodeFitActivity } from '../src/lib/training/fit-import.ts';
import { fitFixture } from './fixtures/fit.ts';
for (const engine of ['chrome', 'webkit']) {
	test(
		'export complete prompt and handle blocked clipboard on ' + engine,
		async ({ browser, baseURL }) => {
			const mobile = engine === 'webkit' ? await webkit.launch({ channel: undefined }) : browser;
			try {
				const page = await mobile.newPage({ baseURL, viewport: { width: 390, height: 844 } });
				await page.clock.install({ time: new Date('2026-12-11T17:00:00Z') });
				const fit = await decodeFitActivity(fitFixture({ totalCalories: 345 }), 'private.fit');
				const data = {
					version: 1,
					profile: defaultProfile('2026-12-07'),
					entries: { '2026-12-10-activity-1': { ...fit.entry, notes: 'Hill intervals' } }
				};
				await page.addInitScript(
					({ key, raw }) => {
						localStorage.setItem(key, raw);
						const save = (text: string) => {
							sessionStorage.setItem('copied', text);
						};
						Object.defineProperty(navigator, 'clipboard', {
							configurable: true,
							value: {
								write: async (items: ClipboardItem[]) =>
									save(await (await items[0].getType('text/plain')).text()),
								writeText: save
							}
						});
					},
					{ key: STORAGE_KEY, raw: JSON.stringify(data) }
				);
				await page.goto('/journal');
				await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
				await page.evaluate(
					async ({ checksum, bytes }) =>
						new Promise<void>((resolve, reject) => {
							const request = indexedDB.open('ultra-coach-fit', 1);
							request.onupgradeneeded = () => request.result.createObjectStore('files');
							request.onsuccess = () => {
								const db = request.result;
								const transaction = db.transaction('files', 'readwrite');
								transaction.objectStore('files').put(new Uint8Array(bytes), checksum);
								transaction.oncomplete = () => {
									db.close();
									resolve();
								};
								transaction.onerror = () => reject(new Error('Could not store the test activity'));
							};
							request.onerror = () => reject(new Error('Could not open the test database'));
						}),
					{ checksum: fit.source.checksum, bytes: Array.from(fit.bytes) }
				);
				const button = page.getByRole('button', { name: 'Copy ChatGPT prompt' });
				await button.click();
				await expect(page.getByText(/Prompt copied/)).toBeVisible();
				const text = await page.evaluate(() => sessionStorage.getItem('copied'));
				expect(text).toContain('Hill intervals');
				expect(text).toContain('"totalCalories":345');
				expect(text).toContain('2026-12-11');
				expect(text).toContain(data.profile.raceDate);
				expect(text).not.toContain('private.fit');
				await page.getByRole('button', { name: /Copy part 1 of/ }).click();
				await expect
					.poll(() => page.evaluate(() => sessionStorage.getItem('copied')))
					.toMatch(/^Training analysis part 1/);
				await page.goto('/settings/device');
				await expect(page.getByText('Available offline', { exact: true }).first()).toBeVisible();
				await page.evaluate(() =>
					Object.defineProperty(navigator, 'clipboard', { value: undefined })
				);
				await button.click();
				const field = page.getByLabel('Training analysis prompt');
				await expect(field).toBeVisible();
				expect(await field.inputValue()).toEqual(text);
				await page.close();
			} finally {
				if (browser !== mobile) await mobile.close();
			}
		}
	);
}
