<script lang="ts">
	import {
		Button,
		Circle,
		Div,
		H2,
		Label,
		Line,
		Option,
		P,
		Polyline,
		Section,
		Span,
		Strong,
		Svg
	} from 'sveltewind/components';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import { addDays, formatDate, type Entry, type Week } from '#lib/training/training.js';
	import { planProgress, type ProgressMetric } from '#lib/training/progress.js';
	let { weeks, entries, today }: { weeks: Week[]; entries: Record<string, Entry>; today: string } =
		$props();
	let metric = $state<ProgressMetric>('miles');
	let chosenWeek = $state<number | null>(null);
	let plot = $state<HTMLDivElement | null>(null);
	let width = $state(800);
	let height = $state(208);
	const metrics = [
		{ id: 'miles', label: 'Mileage', unit: 'mi' },
		{ id: 'gain', label: 'Climbing', unit: 'ft' },
		{ id: 'strength', label: 'Strength', unit: 'sessions' }
	] as const;
	const unit = $derived(metrics.find((item) => item.id === metric)?.unit ?? 'mi');
	const progress = $derived(planProgress(weeks, entries, today, metric));
	const currentIndex = $derived(
		Math.max(
			0,
			weeks.findLastIndex((week) => week.start <= today)
		)
	);
	const selected = $derived(Math.min(chosenWeek ?? currentIndex, Math.max(0, progress.length - 1)));
	const point = $derived(progress[selected]);
	const ceiling = $derived(
		Math.max(150, Math.ceil(Math.max(0, ...progress.map((item) => item.percent ?? 0)) / 50) * 50)
	);
	const x = (index: number) => ((index + 0.5) / Math.max(1, progress.length)) * width;
	const y = (percent: number) => 6 + (1 - percent / ceiling) * Math.max(0, height - 12);
	const segments = $derived.by(() => {
		const result: string[][] = [];
		let segment: string[] = [];
		for (const [index, item] of progress.entries()) {
			if (item.percent === null) {
				if (segment.length) result.push(segment);
				segment = [];
			} else segment.push(`${x(index)},${y(item.percent)}`);
		}
		if (segment.length) result.push(segment);
		return result.map((points) => points.join(' '));
	});
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const amount = (value: number) =>
		`${number(value)} ${metric === 'strength' && value === 1 ? 'session' : unit}`;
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
	class="mb-10 rounded-lg border border-gray-200 bg-white p-5 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900"
	aria-labelledby="progress-title"
>
	<Div class="mb-4 flex flex-wrap items-start justify-between gap-4">
		<Div>
			<H2 id="progress-title">Progress against the plan</H2><P
				class="mt-1 max-w-160 text-[14px] text-gray-600 dark:text-gray-400"
			>
				100% is on plan. This week's target includes sessions scheduled through today.
			</P>
		</Div>
		<Div
			role="group"
			aria-label="Progress metric"
			class="flex flex-wrap gap-1 rounded-lg border border-gray-200 p-1 dark:border-gray-700"
		>
			{#each metrics as item (item.id)}<Button
					type="button"
					aria-pressed={metric === item.id}
					onclick={() => (metric = item.id)}
					class={`min-h-11 rounded-md px-3 text-[14px] font-medium ${metric === item.id ? 'bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'}`}
				>
					{item.label}
				</Button>{/each}
		</Div>
	</Div>
	<Div class="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-gray-600 dark:text-gray-400">
		<Span class="inline-flex items-center gap-2">
			<Span class="w-6 border-t-2 border-dashed border-gray-500 dark:border-gray-400" />Goal: 100%
		</Span>
		<Span class="inline-flex items-center gap-2">
			<Span class="w-6 border-t-2 border-yellow-500 dark:border-yellow-400" />Actual logged
		</Span>
	</Div>
	<Div class="flex gap-2">
		<Div
			class="flex w-10 shrink-0 flex-col justify-between py-1 font-mono text-[12px] text-gray-600 dark:text-gray-400"
		>
			<Span>{ceiling}%</Span><Span>{ceiling / 2}%</Span><Span>0%</Span>
		</Div>
		<Div
			bind:element={plot}
			class="relative h-52 min-w-0 flex-1 border-b border-gray-200 dark:border-gray-700"
		>
			<Svg
				data-testid="plan-progress-chart"
				viewBox={`0 0 ${width} ${height}`}
				preserveAspectRatio="none"
				aria-hidden="true"
				class="absolute inset-0 h-full w-full overflow-visible"
			>
				<Line
					x1="0"
					x2={width}
					y1={y(ceiling / 2)}
					y2={y(ceiling / 2)}
					class="stroke-gray-200 dark:stroke-gray-700"
					stroke-width="1"
				/>
				<Line
					data-testid="progress-goal"
					x1="0"
					x2={width}
					y1={y(100)}
					y2={y(100)}
					class="stroke-gray-500 dark:stroke-gray-400"
					stroke-width="2"
					stroke-dasharray="6 5"
				/>
				{#if point}<Line
						x1={x(selected)}
						x2={x(selected)}
						y1="0"
						y2={height}
						class="stroke-gray-300 dark:stroke-gray-600"
						stroke-width="1"
						stroke-dasharray="2 4"
					/>{/if}
				{#each segments as points, index (index)}<Polyline
						data-testid="progress-actual"
						{points}
						fill="none"
						class="stroke-yellow-600 dark:stroke-yellow-400"
						stroke-width="2.5"
						stroke-linejoin="round"
						stroke-linecap="round"
					/>{/each}
				{#each progress as item, index (item.week.start)}{#if item.percent !== null}<Circle
							data-testid="progress-point"
							cx={x(index)}
							cy={y(item.percent)}
							r={selected === index ? 5 : 3}
							class="fill-yellow-500 stroke-white dark:fill-yellow-400 dark:stroke-gray-900"
							stroke-width="1.5"
						/>{/if}{/each}
			</Svg>
		</Div>
	</Div>
	<Div class="mt-2 mb-5 ml-12 flex justify-between text-[12px] text-gray-600 dark:text-gray-400">
		<Span>Week 1</Span><Span>Week {weeks.length}</Span>
	</Div>
	<Div
		class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-4 border-t border-gray-200 pt-4 max-[480px]:grid-cols-1 dark:border-gray-700"
	>
		<Label>
			Inspect week<Select
				aria-label="Progress week"
				value={String(selected)}
				onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
					(chosenWeek = Number(event.currentTarget.value))}
			>
				{#each weeks as week, index (week.start)}<Option value={String(index)}>
						Week {index + 1} - {formatDate(week.start)} - {week.phase}
					</Option>{/each}
			</Select>
		</Label>
		{#if point}<Div aria-live="polite" data-testid="progress-summary">
				<P>
					<Strong class="text-[27px] font-medium tabular-nums">
						{point.percent === null
							? point.actual === null
								? 'Upcoming'
								: point.fullPlanned > 0
									? 'No target due yet'
									: 'No target'
							: `${number(point.percent)}%`}
					</Strong><Span class="ml-2 text-[13px] text-gray-600 dark:text-gray-400">
						{point.week.start > today
							? 'Not started'
							: today <= addDays(point.week.start, 6)
								? 'Week in progress'
								: 'Week ended'}
					</Span>
				</P>
				<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
					{point.actual === null ? 'No actual progress yet' : `${amount(point.actual)} logged`} / {amount(
						point.planned
					)} planned{point.week.start <= today && today <= addDays(point.week.start, 6)
						? ` through ${formatDate(today)}`
						: ''}
				</P>
				{#if point.week.start <= today && today <= addDays(point.week.start, 6)}<P
						class="mt-1 text-[13px] text-gray-600 dark:text-gray-400"
					>
						Full-week goal: {amount(point.fullPlanned)}
					</P>{/if}
			</Div>{/if}
	</Div>
	<P class="mt-4 text-[12px] leading-relaxed text-gray-600 dark:text-gray-400">
		Targets follow scheduled sessions through today; past weeks use their full targets. Future weeks
		stay blank. Race results and personal notes are excluded.
	</P>
</Section>
