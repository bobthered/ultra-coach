import { chromium, webkit, expect, test } from '@playwright/test';
import { defaultProfile, STORAGE_KEY, parseBackup } from '../src/lib/training/training.ts';
import { fitFixture } from './fixtures/fit.ts';
const bytes = Array.from(fitFixture());
for (const engine of ['chromium', 'webkit'] as const)
	test(`${engine} reviews, pastes and imports FIT activities, preserves edits, and blocks duplicates offline`, async ({
		baseURL
	}) => {
		const browser = await (engine === 'chromium' ? chromium : webkit).launch({
			channel: engine === 'chromium' ? 'chrome' : undefined
		});
		try {
			const context = await browser.newContext({
				baseURL,
				viewport: { width: 390, height: 844 },
				timezoneId: 'America/New_York'
			});
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-12T17:00:00Z') });
			await page.addInitScript(
				({ key, profile }) => {
					if (!localStorage.getItem(key))
						localStorage.setItem(
							key,
							JSON.stringify({
								version: 1,
								profile,
								entries: {},
								heartRateSettings: { restingHeartRate: 50, maxHeartRate: 190 }
							})
						);
				},
				{ key: STORAGE_KEY, profile: { ...defaultProfile('2026-12-07'), isConfirmed: true } }
			);
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			const region = page.getByRole('region', { name: 'Import activity from COROS', exact: true });
			await region.getByText('Import activity from COROS', { exact: true }).click();
			const picker = region.getByLabel('Choose FIT activity file', { exact: true });
			const upload = async () =>
				picker.setInputFiles({
					name: 'sample.fit',
					mimeType: 'application/octet-stream',
					buffer: Buffer.from(bytes)
				});
			await upload();
			const form = region.getByRole('form', { name: 'Review FIT activity' });
			await expect(form.getByLabel('Imported distance')).toHaveValue('3.423');
			await expect(form.getByLabel('Imported duration')).toHaveValue('30');
			await expect(form.getByLabel('Imported average heart rate')).toHaveValue('130');
			await expect(form.getByLabel('Activity date')).toHaveValue('2026-12-10');
			await expect(form).toContainText('incline was not exported');
			await expect(form.getByLabel('Average incline')).toHaveValue('');
			await form.getByLabel('Average incline').fill('5');
			await expect(form.getByLabel('Imported climbing')).toHaveValue('903');
			await form.getByLabel('Average incline').clear();
			await expect(form.getByLabel('Imported climbing')).toHaveValue('0');
			await expect(form).toContainText('32.9 TRIMP');
			await form.getByRole('button', { name: 'Cancel import' }).click();
			await expect(page.locator('.journal-entry')).toHaveCount(0);
			await region.getByLabel('Paste copied FIT activity').evaluate((element, bytes) => {
				const transfer = new DataTransfer();
				transfer.items.add(
					new File([new Uint8Array(bytes)], 'copied.fit', { type: 'application/octet-stream' })
				);
				element.dispatchEvent(
					new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true })
				);
			}, bytes);
			await expect(form).toBeVisible();
			await form.getByRole('button', { name: 'Cancel import' }).click();
			await page.goto('/day?date=2026-12-10');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await page.getByRole('button', { name: 'Log workout', exact: true }).first().click();
			const workout = page.getByRole('dialog');
			await workout.getByText('Import activity from COROS', { exact: true }).click();
			const preview = workout.getByRole('form', { name: 'Review FIT activity' });
			await workout.getByLabel('Paste copied FIT activity').evaluate((element, encoded) => {
				const transfer = new DataTransfer();
				transfer.setData('text/plain', encoded);
				element.dispatchEvent(
					new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true })
				);
			}, Buffer.from(bytes).toString('base64'));
			await expect(preview.getByLabel('Record against')).toHaveValue('2026-12-10-run');
			await preview.getByLabel('Imported climbing').fill('600');
			await preview.getByLabel('Import notes').fill('Incline climbing entered from treadmill.');
			await preview.getByText('FIT charts & data', { exact: true }).click();
			await expect(
				preview.getByRole('img', { name: 'Pace over elapsed time in min/mi' })
			).toBeVisible();
			await preview.getByText('All decoded FIT fields', { exact: true }).click();
			await expect(preview.getByLabel('Decoded FIT records')).toContainText('avgHeartRate');
			await preview.getByRole('button', { name: 'Import activity', exact: true }).click();
			await expect(workout).toHaveCount(0);
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(page.locator('.journal-entry')).toHaveCount(1);
			const logged = page.locator('.journal-entry');
			await expect(logged).toContainText('600 ft gain');
			await expect(logged).toContainText('Imported FIT / clipboard.fit');
			await logged.getByText('FIT charts & data', { exact: true }).click();
			await logged.getByRole('button', { name: 'Load saved FIT data' }).click();
			await expect(
				logged.getByRole('img', { name: 'Pace over elapsed time in min/mi' })
			).toBeVisible();
			await logged.getByRole('button', { name: 'Edit', exact: true }).click();
			const dialog = page.getByRole('dialog');
			await expect(dialog.getByLabel('Average incline')).toHaveValue('');
			await dialog.getByLabel('Notes').fill('Edited after import.');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await page.goto('/');
			await expect(page.getByTestId('dashboard-load')).toContainText('32.9');
			await expect(page.locator('.dashboard-week')).toContainText('600');
			await page.goto('/journal');
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await expect(logged).toContainText('Edited after import.');
			await region.getByText('Import activity from COROS', { exact: true }).click();
			await upload();
			await expect(region.getByRole('alert')).toContainText('Already imported');
			await expect(
				form.getByRole('button', { name: 'Import activity', exact: true })
			).toBeDisabled();
			const stored = parseBackup(
				await page.evaluate(() => localStorage.getItem('ultra-coach.training.v1')!)
			);
			expect(Object.keys(stored.entries)).toEqual(['2026-12-10-run']);
			expect(stored.entries['2026-12-10-run'].importedActivity?.fileName).toBe('clipboard.fit');
			expect(stored.entries['2026-12-10-run'].treadmillIncline).toBeUndefined();
			await form.getByRole('button', { name: 'Cancel import' }).click();
			await context.setOffline(true);
			await page.reload();
			await expect(page.getByRole('banner')).toContainText(/Offline[\s\S]*ready/);
			await region.getByText('Import activity from COROS', { exact: true }).click();
			await picker.setInputFiles({
				name: 'second.fit',
				mimeType: 'application/octet-stream',
				buffer: Buffer.from(
					fitFixture({
						startTime: new Date('2026-12-11T15:58:40Z'),
						sport: 'training',
						subSport: 'strengthTraining'
					})
				)
			});
			await expect(form).toBeVisible();
			await form.getByRole('button', { name: 'Import activity', exact: true }).click();
			await expect(logged).toHaveCount(2);
			await page.goto('/day?date=2026-12-11');
			await expect(page.getByRole('banner')).toContainText(/Offline[\s\S]*ready/);
			const strength = page.getByRole('article').filter({
				has: page.getByRole('heading', { name: 'COROS strength workout', exact: true })
			});
			await expect(strength).toContainText('Recorded strength activity');
			await expect(
				strength.getByRole('button', { name: 'Start guided workout', exact: true })
			).toHaveCount(0);
			await strength.getByRole('button', { name: 'Edit workout', exact: true }).click();
			await page
				.getByRole('dialog')
				.getByRole('button', { name: 'Save workout', exact: true })
				.click();
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await page.goto('/journal');
			await expect(page.getByRole('banner')).toContainText(/Offline[\s\S]*ready/);
			await region.getByText('Import activity from COROS', { exact: true }).click();
			await region.getByLabel('Paste copied FIT activity').evaluate((element) => {
				const transfer = new DataTransfer();
				transfer.setData('text/plain', 'example.fit');
				element.dispatchEvent(
					new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true })
				);
			});
			await expect(region.getByRole('alert')).toContainText('filename alone cannot be imported');
			await picker.setInputFiles({
				name: 'bad.fit',
				mimeType: 'application/octet-stream',
				buffer: Buffer.from('not a FIT file')
			});
			await expect(region.getByRole('alert')).toContainText('not a valid');
			await picker.setInputFiles({
				name: 'incline.fit',
				mimeType: 'application/octet-stream',
				buffer: Buffer.from(
					fitFixture({ startTime: new Date('2026-12-09T15:58:40Z'), avgGrade: 5.25 })
				)
			});
			const climbing = form.getByLabel('Imported climbing');
			await expect(form.getByLabel('Average incline')).toHaveValue('5.25');
			await expect(climbing).toHaveValue('948');
			await form.getByRole('tab', { name: 'Outdoors' }).click();
			await expect(climbing).toHaveValue('0');
			await form.getByRole('tab', { name: 'Treadmill' }).click();
			await expect(climbing).toHaveValue('948');
			await form.getByLabel('Imported distance').fill('2');
			await expect(climbing).toHaveValue('554');
			await climbing.fill('700');
			await form.getByLabel('Imported distance').fill('3.423');
			await expect(climbing).toHaveValue('700');
			await form.getByLabel('Average incline').fill('6');
			await expect(climbing).toHaveValue('1082');
			await form.getByRole('button', { name: 'Import activity', exact: true }).click();
			const uphill = page.locator('.journal-entry').filter({ hasText: 'incline.fit' });
			await expect(uphill).toContainText('1,082 ft gain · estimated ascent');
			await uphill.getByRole('button', { name: 'Edit', exact: true }).click();
			await expect(dialog.getByLabel('Average incline')).toHaveValue('6');
			await expect(dialog.getByLabel('Actual elevation gain')).toHaveValue('1082');
			await dialog.getByRole('button', { name: 'Save workout', exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await page.goto('/');
			await expect(page.locator('.dashboard-week')).toContainText('1,682');
		} finally {
			await browser.close();
		}
	});
