<script lang="ts">
	import { Div, H2, P, Section, Span, Strong } from 'sveltewind/components';
	import type { Week } from '#lib/training/training.js';
	let { week }: { week: Week } = $props();
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<Section
	aria-label="Weekly plan targets"
	class="mb-6 rounded-[22px] bg-gray-950 bg-[url(/contours.svg)] bg-cover p-5 text-white dark:bg-gray-900"
>
	<H2 class="mb-4 text-[17px]">Week {week.index + 1} · Plan targets</H2>
	<Div class="grid grid-cols-2 gap-4 min-[700px]:grid-cols-4">
		{#each [{ label: 'Mileage', value: week.miles, unit: 'mi' }, { label: 'Climbing', value: week.gain, unit: 'ft' }, { label: 'Strength', value: week.sessions.filter((session) => session.kind === 'strength').length, unit: 'sessions' }, { label: 'Training load', value: week.plannedLoad ?? 0, unit: 'TRIMP' }] as item (item.label)}<Div>
				<P class="text-[13px] text-gray-300">{item.label}</P><Strong
					class="mt-1 block font-display text-[28px] leading-tight font-normal text-yellow-400 sm:text-3xl"
				>
					{number(item.value)}
					<Span class="font-sans text-[13px] font-semibold text-white">{item.unit}</Span>
				</Strong>
			</Div>{/each}
	</Div>
	<P class="mt-3 text-[13px] text-gray-300">
		{week.loadGoalSource === 'override'
			? 'Saved HR load target.'
			: 'HR load estimated from duration and intensity.'} Race week includes race day.
	</P>
</Section>
