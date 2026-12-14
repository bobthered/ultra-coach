<script lang="ts">
	import { Div, H2, P, Section, Strong } from 'sveltewind/components';
	import type { Week } from '#lib/training/training.js';
	let { week }: { week: Week } = $props();
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<Section
	aria-label="Weekly plan targets"
	class="mb-6 rounded-[22px] border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
>
	<H2 class="mb-4 text-[17px]">Week {week.index + 1} · Plan targets</H2>
	<Div class="grid grid-cols-2 gap-4 min-[700px]:grid-cols-4">
		{#each [{ label: 'Mileage', value: `${number(week.miles)} mi` }, { label: 'Climbing', value: `${number(week.gain)} ft` }, { label: 'Strength', value: `${week.sessions.filter((session) => session.kind === 'strength').length} sessions` }, { label: 'Training load', value: `${number(week.plannedLoad ?? 0)} TRIMP` }] as item (item.label)}<Div>
				<P class="text-[13px] text-gray-600 dark:text-gray-400">{item.label}</P><Strong
					class="mt-1 block text-[20px] font-medium"
				>
					{item.value}
				</Strong>
			</Div>{/each}
	</Div>
	<P class="mt-3 text-[13px] text-gray-600 dark:text-gray-400">
		{week.loadGoalSource === 'override'
			? 'Saved HR load target.'
			: 'HR load estimated from duration and intensity.'} Race week includes race day.
	</P>
</Section>
