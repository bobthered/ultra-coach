import { test, expect, webkit } from '@playwright/test';
for (const engine of ['chrome', 'webkit']) {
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
