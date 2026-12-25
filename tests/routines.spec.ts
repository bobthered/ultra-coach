import { parseBackup, STORAGE_KEY, defaultProfile } from '../src/lib/training/training.ts';
import { test, expect, webkit } from '@playwright/test';
for (const engine of ['chrome', 'webkit']) {
	test(
		'switch a saved five-movement EMOM to one round per minute on ' + engine,
		async ({ browser, baseURL }) => {
			const mobile = engine === 'webkit' ? await webkit.launch({ channel: undefined }) : browser;
			try {
				const page = await mobile.newPage({ baseURL, viewport: { width: 390, height: 760 } });
				await page.clock.install();
				const names = ['Row', 'Overhead Press', 'Goblet squat', 'Swing', 'Push-up'];
				const routine = {
					id: 'routine-bells',
					name: '20 Minute - EMOM',
					format: 'emom',
					rounds: 20,
					restSeconds: 60,
					exerciseRestSeconds: 30,
					weightUnit: 'lb',
					movements: names.map((name, i) => ({
						name,
						mode: 'reps',
						target: 4,
						weight: i < 4 ? 35 : undefined,
						isPerSide: false
					}))
				};
				await page.addInitScript(
					({ key, value }) => {
						if (!localStorage.getItem(key)) localStorage.setItem(key, value);
					},
					{
						key: STORAGE_KEY,
						value: JSON.stringify({
							version: 1,
							profile: defaultProfile('2026-12-07'),
							entries: {},
							routines: [routine]
						})
					}
				);
				await page.goto('/strength');
				const click = async (name: string) =>
					page.getByRole('button', { name, exact: true }).click();
				await expect(page.getByText(/100 min .*20 rounds/)).toBeVisible();
				await click('Edit');
				const dialog = page.getByRole('dialog');
				await dialog.getByRole('tab', { name: 'Whole round' }).click();
				await click('Save workout');
				await page.reload();
				await expect(page.getByText(/Whole round .*20 min .*20 rounds/)).toBeVisible();
				await click('Start workout');
				await click('Begin Workout');
				const list = dialog.getByRole('list', { name: 'Movements this minute' });
				for (const name of names)
					await expect(list.getByText(name, { exact: true })).toBeInViewport({ ratio: 1 });
				await expect(list.getByText('4 reps')).toHaveCount(5);
				await expect(list.getByText('35 lb')).toHaveCount(4);
				await page.clock.fastForward(22000);
				await click('Complete round');
				await expect(dialog.getByLabel('Rest time remaining')).toHaveText(/00:3[678]/);
				await page.clock.fastForward(39000);
				await expect(dialog.getByText('Minute 2 of 20')).toBeVisible();
				await page.clock.fastForward(1139000);
				await expect(dialog.getByText(/Workout saved to your journal/)).toContainText('00:20:00');
				await page.close();
			} finally {
				if (mobile !== browser) await mobile.close();
			}
		}
	);
	test('save and run an EMOM on mobile ' + engine, async ({ browser, baseURL }) => {
		const mobile = engine === 'webkit' ? await webkit.launch({ channel: undefined }) : browser;
		try {
			const page = await mobile.newPage({ baseURL, viewport: { width: 390, height: 844 } });
			await page.clock.install();
			await page.goto('/strength');
			const click = async (name: string) => page.getByRole('button', { name, exact: true }).click();
			await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
			await click('New workout');
			const dialog = page.getByRole('dialog');
			await dialog.getByLabel('Workout name').fill('Two minute bells');
			await dialog.getByRole('tab', { name: 'EMOM' }).click();
			await dialog.getByLabel('Rounds', { exact: true }).fill('1');
			await dialog.getByLabel('Repetitions', { exact: true }).fill('12');
			await click('Add exercise');
			await dialog.getByRole('combobox').last().selectOption({ label: 'Light farmer carry' });
			await dialog.getByLabel('Seconds', { exact: true }).fill('25');
			await click('Save workout');
			await expect(page.getByText('Two minute bells', { exact: true })).toBeVisible();
			await page.reload();
			await click('Edit');
			await expect(dialog.getByLabel('Seconds', { exact: true })).toHaveValue('25');
			await click('Save workout');
			await click('Start workout');
			const stored = await page.evaluate((key) => localStorage.getItem(key)!, STORAGE_KEY);
			expect(Object.keys(parseBackup(stored).addedWorkouts ?? {})).toHaveLength(0);
			await click('Begin Workout');
			await expect(dialog.getByText('12 reps', { exact: true })).toBeVisible();
			await page.clock.fastForward(20000);
			await click('Complete');
			await expect(dialog.getByLabel('Rest time remaining')).toHaveText(/00:(39|40)/);
			await expect(dialog.getByText('Light farmer carry', { exact: true })).toBeVisible();
			await page.clock.fastForward(41000);
			await expect(dialog.getByText('Minute 2 of 2')).toBeVisible();
			await page.clock.fastForward(26000);
			await expect(dialog.getByText(/Final minute/)).toBeVisible();
			await page.clock.fastForward(34000);
			await expect(dialog.getByText(/Workout saved to your journal/)).toContainText('00:02:00');
			await click('Save progress and close guide');
			await page.reload();
			await expect(page.getByText('Two minute bells', { exact: true })).toBeVisible();
			await click('Add workout');
			await dialog
				.getByRole('combobox')
				.filter({ has: page.getByText('Two minute bells') })
				.selectOption({ label: 'Two minute bells' });
			await expect(dialog.getByText(/EMOM.*Goblet squat/)).toBeVisible();
			await dialog.getByLabel('Workout name (optional)').fill('Extra bells');
			await click('Add to day');
			await expect(
				page.getByTestId('day-workouts').getByText('Extra bells', { exact: true })
			).toBeVisible();
			await page.close();
		} finally {
			if (mobile !== browser) await mobile.close();
		}
	});
}

test('custom circuit saves exercise order, weights and sides independently', async ({ page }) => {
	await page.goto('/strength');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	const click = async (name: string) => page.getByRole('button', { name, exact: true }).click();
	await click('New workout');
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Workout name').fill('Custom circuit');
	await click('Add exercise');
	await dialog.getByRole('combobox').last().selectOption({ label: 'Custom movement' });
	await dialog.getByLabel('Movement name').fill('Single arm swing');
	await dialog.getByText('Repeat on each side').last().click();
	await dialog.getByLabel('Weight', { exact: true }).last().fill('25');
	await click('Move 2 up');
	await click('Save workout');
	await click('Start workout');
	await click('Begin Workout');
	await expect(dialog.getByRole('heading', { name: 'Single arm swing' })).toBeVisible();
	await expect(dialog.getByText(/Left side/)).toBeVisible();
	await expect(dialog.getByLabel('Weight per kettlebell', { exact: true })).toHaveValue('25');
	await click('Complete');
	await expect(dialog.getByText(/right side/)).toBeVisible();
});

test('edit a built-in routine with nested sets, resume the guide and restore the original', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/strength');
	await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
	const click = async (name: string) => page.getByRole('button', { name, exact: true }).click();
	const dialog = page.getByRole('dialog');
	await click('Edit workout A');
	await dialog.getByLabel('Workout name').fill('Climb twice');
	await dialog.getByRole('button', { name: 'Group with next' }).first().click();
	await dialog.getByRole('button', { name: 'Wrap in set' }).first().click();
	await expect(dialog.getByLabel('Repeats', { exact: true })).toHaveCount(2);
	await dialog.getByLabel('Between repeats (sec)').first().fill('17');
	await dialog.getByLabel('Between repeats (sec)').last().fill('11');
	await dialog.getByLabel('Rounds', { exact: true }).fill('1');
	await dialog.getByLabel('Exercise rest (sec)').fill('0');
	await click('Save workout');
	await expect(page.getByRole('heading', { name: 'Climb twice' })).toBeVisible();
	await page.reload();
	await expect(page.getByText('17s between repeats')).toBeVisible();
	await expect(page.getByText('11s between repeats')).toBeVisible();
	await click('Start workout');
	await click('Begin Workout');
	await click('Complete');
	await click('Complete');
	await click('Skip rest');
	await click('Complete');
	await expect(dialog.getByLabel('Rest time remaining')).toHaveText(/00:1[01]/);
	await click('Save progress and close guide');
	await page.reload();
	await click('Resume guided workout');
	await expect(dialog.getByLabel('Rest time remaining')).toBeVisible();
	await click('Save progress and close guide');
	page.once('dialog', (d) => void d.accept());
	await click('Restore original');
	await expect(page.getByRole('heading', { name: 'Climb with strength' })).toBeVisible();
});
