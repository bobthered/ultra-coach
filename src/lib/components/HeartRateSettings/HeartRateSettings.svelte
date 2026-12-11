<script lang="ts">
	import { A, Button, Div, Form, H1, P, Section } from 'sveltewind/components';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { isHeartRateSettings, type HeartRateSettings } from '#lib/training/training-load.js';
	let {
		settings,
		onChange
	}: { settings?: HeartRateSettings; onChange: (settings: HeartRateSettings | undefined) => void } =
		$props();
	let restingHeartRate = $state<number | undefined>();
	let maxHeartRate = $state<number | undefined>();
	let error = $state('');
	let message = $state('');
	$effect(() => {
		restingHeartRate = settings?.restingHeartRate;
		maxHeartRate = settings?.maxHeartRate;
	});
</script>

<Section
	aria-labelledby="heart-rate-title"
	class="mb-10 rounded-lg border border-gray-200 bg-white p-6 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900"
>
	<H1 class="text-[24px]" id="heart-rate-title">Heart rate & training load</H1>
	<P class="mt-2 mb-5 text-[14px] text-gray-600 dark:text-gray-400">
		Copy resting and maximum HR from your COROS profile. Use your personal values; the app does not
		guess from age. Log average HR and duration to estimate cardiovascular load with Banister TRIMP.
	</P>
	<Form
		class="space-y-5"
		onsubmit={(event) => {
			event.preventDefault();
			const next = { restingHeartRate, maxHeartRate };
			if (!isHeartRateSettings(next)) {
				error =
					'Use resting HR from 25–150 bpm and max HR from 80–250 bpm, higher than resting HR.';
				message = '';
				return;
			}
			error = '';
			onChange(next);
			message = 'Heart-rate settings saved.';
		}}
	>
		<Div class="grid gap-5 min-[480px]:grid-cols-2">
			<NumberInput
				label="Resting heart rate · bpm"
				min="25"
				max="150"
				step="1"
				bind:value={restingHeartRate}
				required
			/>
			<NumberInput
				label="Maximum heart rate · bpm"
				min="80"
				max="250"
				step="1"
				bind:value={maxHeartRate}
				required
			/>
		</Div>
		{#if error}<P role="alert" class="text-[14px] text-red-700 dark:text-red-400">{error}</P>{/if}
		<Div class="flex flex-wrap gap-3">
			<Button type="submit" class="rounded-md bg-yellow-400 px-4 font-medium text-gray-950">
				Save heart-rate settings
			</Button>
			{#if settings}<Button
					type="button"
					class="rounded-md border border-gray-200 px-4 dark:border-gray-700"
					onclick={() => {
						onChange(undefined);
						error = '';
						message = 'Current HR settings cleared. Saved workout references are retained.';
					}}
				>
					Clear HR settings
				</Button>{/if}
		</Div>
		{#if message}<P role="status" class="text-[14px] text-gray-600 dark:text-gray-400">
				{message}
			</P>{/if}
	</Form>
	<P class="mt-5 text-[13px] text-gray-600 dark:text-gray-400">
		Uses the published 0.64 / 1.92 exponential weighting. Session-average HR smooths intervals, and
		HR does not capture all muscular or downhill stress. Pack weight and strength records remain
		separate. <A
			href="https://www.firstbeat.com/en/science-and-physiology/training-load-and-trimp/"
			target="_blank"
			rel="noreferrer"
			class="underline"
		>
			TRIMP method and limits
		</A>
	</P>
</Section>
