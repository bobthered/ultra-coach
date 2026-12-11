<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Button,
		Circle,
		Div,
		H2,
		Line,
		P,
		Polyline,
		Section,
		Small,
		Span,
		Svg
	} from 'sveltewind/components';
	import type { Week } from '#lib/training/training.js';
	import { chartBarHeight, chartCoordinates } from './chart.js';
	let { weeks, selectedWeek = $bindable(0) }: { weeks: Week[]; selectedWeek?: number } = $props();
	type ChartType = 'bar' | 'line';
	const storageKey = 'ultra-coach.chart-type.v1';
	let chartType = $state<ChartType>('bar');
	let storageMessage = $state('');
	let plot = $state<HTMLDivElement | null>(null);
	let width = $state(800);
	let height = $state(144);
	const peak = $derived(Math.max(0, ...weeks.map((week) => week.miles)));
	const week = $derived(weeks[Math.min(selectedWeek, weeks.length - 1)]);
	const coordinates = $derived(
		chartCoordinates(
			weeks.map((week) => week.miles),
			peak,
			width,
			height
		)
	);
	const points = $derived(coordinates.map(({ x, y }) => `${x},${y}`).join(' '));
	const setChartType = (value: ChartType) => {
		chartType = value;
		try {
			localStorage.setItem(storageKey, value);
			storageMessage = '';
		} catch {
			storageMessage = 'Chart choice could not be saved on this device.';
		}
	};
	onMount(() => {
		try {
			const saved = localStorage.getItem(storageKey);
			if (saved === 'bar' || saved === 'line') chartType = saved;
		} catch {
			/* Keep the chart usable when browser storage is unavailable. */
		}
		const sync = (event: StorageEvent) => {
			if (event.key === storageKey && (event.newValue === 'bar' || event.newValue === 'line'))
				chartType = event.newValue;
		};
		window.addEventListener('storage', sync);
		return () => window.removeEventListener('storage', sync);
	});
	$effect(() => {
		if (!plot) return;
		const observer = new ResizeObserver(([entry]) => {
			width = Math.max(1, entry.contentRect.width);
			height = Math.max(1, entry.contentRect.height);
		});
		observer.observe(plot);
		return () => observer.disconnect();
	});
</script>

<Section
	class="build-chart mb-10 rounded-lg border border-gray-200 bg-white px-6 pt-6 pb-4 max-[480px]:px-4 max-[480px]:pt-5 dark:border-gray-700 dark:bg-gray-900"
	aria-labelledby="chart-title"
>
	<Div class="mb-6 flex flex-wrap items-center justify-between gap-4">
		<Div>
			<Span class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
				The bigger picture
			</Span><H2 id="chart-title">Mileage across the build</H2>
		</Div>
		<Div
			role="group"
			aria-label="Chart type"
			class="flex gap-1 rounded-lg border border-gray-200 p-1 dark:border-gray-700"
		>
			{#each ['bar', 'line'] as type (type)}<Button
					type="button"
					aria-pressed={chartType === type}
					onclick={() => setChartType(type as ChartType)}
					class={` rounded-md px-4 text-[14px] font-medium ${chartType === type ? 'bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'}`}
				>
					{type === 'bar' ? 'Bar' : 'Line'}
				</Button>{/each}
		</Div>
	</Div>
	<Div class="chart-layout flex gap-4 pb-6 max-[480px]:gap-2">
		<Div
			class="chart-axis flex w-9 shrink-0 flex-col justify-between font-mono text-[10px] text-gray-600 max-[720px]:text-[12px] max-[480px]:w-8 dark:text-gray-400"
		>
			<Span>{peak} mi</Span><Span>{Math.round(peak / 2)}</Span><Span>0</Span>
		</Div>
		<Div
			bind:element={plot}
			class="chart-plot [container-type:size] relative h-36 min-w-0 flex-1 border-b border-gray-200 [background:repeating-linear-gradient(_to_top,_transparent_0,_transparent_calc(50%_-_1px),_var(--color-gray-200)_50%_)] max-[720px]:h-32 min-[1600px]:h-44 dark:border-gray-700 dark:[background:repeating-linear-gradient(_to_top,_transparent_0,_transparent_calc(50%_-_1px),_var(--color-gray-700)_50%_)]"
		>
			{#if chartType === 'line'}
				<Svg
					data-testid="build-line-chart"
					viewBox={`0 0 ${width} ${height}`}
					preserveAspectRatio="none"
					aria-hidden="true"
					class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
				>
					<Polyline
						{points}
						fill="none"
						class="stroke-gray-500 dark:stroke-gray-400"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					{#if coordinates[selectedWeek]}<Line
							x1={coordinates[selectedWeek].x}
							x2={coordinates[selectedWeek].x}
							y1="0"
							y2={height}
							class="stroke-yellow-400"
							stroke-width="1"
							stroke-dasharray="3 4"
						/>{/if}
					{#each coordinates as point, index (index)}<Circle
							cx={point.x}
							cy={point.y}
							r={index === selectedWeek ? 5 : 3}
							class={index === selectedWeek
								? 'fill-yellow-400 stroke-gray-900 dark:stroke-gray-100'
								: 'fill-gray-500 dark:fill-gray-400'}
							stroke-width="1.5"
						/>{/each}
				</Svg>
			{/if}
			<Div
				class={`bars grid h-full auto-cols-fr grid-flow-col items-end ${chartType === 'bar' ? 'gap-2 max-[720px]:gap-1 max-[480px]:gap-[3px]' : ''}`}
			>
				{#each weeks as item (item.index)}<Button
						type="button"
						class={`${chartType === 'bar' ? 'chart-bar' : 'chart-point'} ${item.index === selectedWeek ? 'is-selected' : ''} ${item.phase === 'Recovery' ? 'is-recovery' : ''} relative flex min-w-0 flex-col items-stretch justify-end border-0 bg-transparent p-0 [&_>_small]:absolute [&_>_small]:top-[calc(100%_+_8px)] [&_>_small]:left-1/2 [&_>_small]:-translate-x-1/2 [&_>_small]:font-mono [&_>_small]:text-[11px] [&_>_small]:text-gray-600 [&_>_small]:dark:text-gray-400 ${chartType === 'bar' ? '[&_>_span]:absolute [&_>_span]:bottom-0 [&_>_span]:block [&_>_span]:min-h-[3px] [&_>_span]:w-full [&_>_span]:rounded-t-sm [&_>_span]:bg-gray-400 [&_>_span]:dark:bg-gray-500 [&.is-recovery_>_span]:bg-gray-300 [&.is-recovery_>_span]:dark:bg-gray-700 [&.is-selected_>_span]:bg-yellow-400 [&.is-selected_>_span]:dark:bg-yellow-400 [&.is-selected:hover_>_span]:bg-yellow-400 [&.is-selected:hover_>_span]:dark:bg-yellow-400 [&:hover_>_span]:bg-gray-900 [&:hover_>_span]:dark:bg-gray-100' : 'hover:bg-gray-100/40 focus-visible:bg-yellow-50/40 dark:hover:bg-gray-800/40 dark:focus-visible:bg-yellow-950/40'}`}
						aria-label={`Week ${item.index + 1}: ${item.miles} miles, ${item.phase}`}
						aria-pressed={item.index === selectedWeek}
						onclick={() => {
							selectedWeek = item.index;
						}}
					>
						{#if chartType === 'bar'}<Span class={chartBarHeight(item.miles, peak)} />{:else}<Span
								class="absolute inset-x-0 bottom-0 h-[100cqh] hover:bg-gray-100/40 dark:hover:bg-gray-800/40"
							/>{/if}<Small>
							{item.index === 0 || (item.index + 1) % 4 === 0 || item.index === weeks.length - 1
								? item.index + 1
								: ''}
						</Small>
					</Button>{/each}
			</Div>
		</Div>
	</Div>
	{#if week}<Div
			class="chart-caption mt-3 flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-3 text-[13px] dark:border-gray-700"
		>
			<Span>
				Week {selectedWeek + 1} · {week.phase} · {week.miles} mi · {week.gain.toLocaleString(
					'en-US'
				)} ft
			</Span><Span class="text-gray-600 dark:text-gray-400">
				Race mileage excluded · select a week to explore
			</Span>
		</Div>{/if}
	{#if storageMessage}<P role="status" class="mt-3 text-[13px] text-gray-600 dark:text-gray-400">
			{storageMessage}
		</P>{/if}
</Section>
