<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Button,
		Circle,
		Details,
		Div,
		H2,
		Label,
		Line,
		Li,
		Ol,
		Option,
		P,
		Polyline,
		Rect,
		Section,
		Span,
		Strong,
		Summary,
		Svg
	} from 'sveltewind/components';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import { categoryColors } from './category-colors.js';
	import { formatDate, type Entry, type Week } from '#lib/training/training.js';
	import {
		planProgress,
		progressCategories,
		progressCategory,
		type ProgressMetric
	} from '#lib/training/progress.js';
	import type { HeartRateSettings } from '#lib/training/training-load.js';
	let {
		weeks,
		entries,
		today,
		settings
	}: {
		weeks: Week[];
		entries: Record<string, Entry>;
		today: string;
		settings?: HeartRateSettings;
	} = $props();
	const metrics = [
		{
			id: 'overall',
			label: 'Overall',
			unit: '%',
			stroke: 'stroke-gray-950 dark:stroke-white',
			dot: 'bg-gray-950 dark:bg-white',
			dash: ''
		},
		{
			id: 'miles',
			label: 'Mileage',
			unit: 'mi',
			stroke: 'stroke-blue-700 dark:stroke-blue-300',
			dot: 'bg-blue-700 dark:bg-blue-300',
			dash: ''
		},
		{
			id: 'gain',
			label: 'Climbing',
			unit: 'ft',
			stroke: 'stroke-fuchsia-700 dark:stroke-fuchsia-300',
			dot: 'bg-fuchsia-700 dark:bg-fuchsia-300',
			dash: '6 3'
		},
		{
			id: 'strength',
			label: 'Strength',
			unit: 'sessions',
			stroke: 'stroke-orange-800 dark:stroke-orange-300',
			dot: 'bg-orange-800 dark:bg-orange-300',
			dash: '2 3'
		},
		{
			id: 'load',
			label: 'Training Load',
			unit: 'TRIMP',
			stroke: 'stroke-teal-800 dark:stroke-teal-300',
			dot: 'bg-teal-800 dark:bg-teal-300',
			dash: '10 3 2 3'
		}
	] as const;
	const preferenceKey = 'ultra-coach.progress-series.v1';
	let visible = $state<ProgressMetric[]>(metrics.map((item) => item.id));
	let isPreferenceReady = $state(false);
	onMount(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(preferenceKey) ?? 'null');
			if (Array.isArray(saved) && saved.every((value) => metrics.some((item) => item.id === value)))
				visible = [...new Set(saved)] as ProgressMetric[];
		} catch {
			/* Use all lines if preferences cannot be read. */
		} finally {
			isPreferenceReady = true;
		}
	});
	const toggle = (id: ProgressMetric) => {
		visible = visible.includes(id) ? visible.filter((item) => item !== id) : [...visible, id];
		try {
			localStorage.setItem(preferenceKey, JSON.stringify(visible));
		} catch {
			/* The chart still works without persistence. */
		}
	};
	const series = $derived(
		metrics.map((metric) => ({
			...metric,
			points: planProgress(weeks, entries, today, metric.id, settings)
		}))
	);
	const shown = $derived(series.filter((item) => visible.includes(item.id)));
	let chosenWeek = $state<number | null>(null);
	const currentIndex = $derived(
		Math.max(
			0,
			weeks.findLastIndex((week) => week.start <= today)
		)
	);
	const selected = $derived(Math.min(chosenWeek ?? currentIndex, Math.max(0, weeks.length - 1)));
	let plot = $state<HTMLDivElement | null>(null);
	let width = $state(800);
	let height = $state(208);
	const ceiling = $derived(
		Math.max(
			200,
			Math.ceil(
				Math.max(0, ...shown.flatMap((item) => item.points.map((point) => point.percent ?? 0))) / 50
			) * 50
		)
	);
	const x = (index: number) => ((index + 0.5) / Math.max(1, weeks.length)) * width;
	const y = (percent: number) => 6 + (1 - percent / ceiling) * Math.max(0, height - 12);
	const segments = (points: ReturnType<typeof planProgress>) => {
		const result: string[][] = [];
		let segment: string[] = [];
		for (const [index, point] of points.entries()) {
			if (point.percent === null) {
				if (segment.length) result.push(segment);
				segment = [];
			} else segment.push(`${x(index)},${y(point.percent)}`);
		}
		if (segment.length) result.push(segment);
		return result.map((part) => part.join(' '));
	};
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const percentage = (value: number) => number(Math.floor(value * 10) / 10);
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
	class="mb-5 min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900"
	aria-labelledby="progress-title"
>
	<H2 class="scroll-mt-[calc(4rem+env(safe-area-inset-top))]" id="progress-title">
		Progress against the plan
	</H2>
	<P class="mt-1 mb-4 text-[14px] text-gray-600 dark:text-gray-400">
		Toggle any combination of lines. Each uses its own target due through today; 100% is the plan.
	</P>
	<Div
		role="group"
		aria-label="Progress metric"
		class="mb-4 grid grid-cols-2 gap-2 min-[640px]:grid-cols-5"
	>
		{#each metrics as item (item.id)}<Button
				type="button"
				disabled={!isPreferenceReady}
				aria-pressed={visible.includes(item.id)}
				onclick={() => toggle(item.id)}
				class={`flex items-center justify-center gap-2 rounded-xl border px-2 text-[14px] font-medium ${item.id === 'load' ? 'max-[639px]:col-span-2' : ''} ${visible.includes(item.id) ? 'border-gray-400 bg-gray-50 dark:border-gray-500 dark:bg-gray-800' : 'border-gray-200 text-gray-500 dark:border-gray-700 dark:text-gray-400'}`}
			>
				<Span
					class={`h-2 w-4 shrink-0 rounded-sm ${item.dot} ${visible.includes(item.id) ? '' : 'opacity-30'}`}
					aria-hidden="true"
				/>{item.label}
			</Button>{/each}
	</Div>
	<P
		data-testid="progress-goal-zone"
		class="mb-3 rounded-xl border-l-4 border-green-600 bg-green-50 px-3 py-2 text-[14px] font-medium text-green-950 dark:border-green-300 dark:bg-green-950 dark:text-green-100"
	>
		Goal zone: Optimized · 100% to under 150%
	</P>
	<P class="mb-3 text-[13px] text-gray-600 dark:text-gray-400">
		Dashed reference: full plan, 100%. Colors identify metrics; bands describe plan completion.
	</P>
	<Div class="flex gap-2">
		<Div
			class="flex w-10 shrink-0 flex-col justify-between py-1 font-mono text-[12px] text-gray-600 dark:text-gray-400"
		>
			<Span>{ceiling}%</Span><Span>{ceiling / 2}%</Span><Span>0%</Span>
		</Div><Div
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
				{#each progressCategories as item, index (item.id)}<Rect
						data-testid={`progress-${item.id}-band`}
						data-min={item.minimum}
						data-max={index === 0 ? ceiling : progressCategories[index - 1].minimum}
						x="0"
						y={y(index === 0 ? ceiling : progressCategories[index - 1].minimum)}
						{width}
						height={y(item.minimum) -
							y(index === 0 ? ceiling : progressCategories[index - 1].minimum)}
						class={categoryColors[item.id].band}
						stroke-width={item.id === 'optimized' ? 2 : 0}
					/>{/each}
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
				{#if weeks[selected]}<Line
						x1={x(selected)}
						x2={x(selected)}
						y1="0"
						y2={height}
						class="stroke-gray-300 dark:stroke-gray-600"
						stroke-width="1"
						stroke-dasharray="2 4"
					/>{/if}
				{#each shown as item (item.id)}
					{#each segments(item.points) as points, index (`${item.id}-${index}`)}<Polyline
							data-testid="progress-actual"
							data-metric={item.id}
							{points}
							fill="none"
							class={item.stroke}
							stroke-width={item.id === 'overall' ? 3 : 2.5}
							stroke-dasharray={item.dash}
							stroke-linejoin="round"
							stroke-linecap="round"
						/>{/each}
					{#each item.points as point, index (point.week.start)}{#if point.percent !== null}<Circle
								data-testid="progress-point"
								data-metric={item.id}
								cx={x(index)}
								cy={y(point.percent)}
								r={selected === index ? 5 : 3}
								class={`${item.stroke} fill-white dark:fill-gray-900`}
								stroke-width="2"
							/>{/if}{/each}
				{/each}
			</Svg>
		</Div>
	</Div>
	<Div class="mt-2 mb-4 ml-12 flex justify-between text-[12px] text-gray-600 dark:text-gray-400">
		<Span>Week 1</Span><Span>Week {weeks.length}</Span>
	</Div>
	{#if !shown.length}<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
			Turn on a metric to show its line. Your plan and weekly totals are still shown below.
		</P>{/if}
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
	<Div
		data-testid="progress-summary"
		aria-live="polite"
		class="mt-4"
		aria-label="Overall progress breakdown"
	>
		{#each series as item (item.id)}
			{@const point = item.points[selected]}
			{#if point}{@const category = progressCategory(point.percent)}
				<Div
					data-metric={item.id}
					class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-gray-200 py-3 text-[14px] dark:border-gray-700"
				>
					<Span class="flex items-center gap-2 font-medium">
						<Span class={`h-2 w-3 shrink-0 rounded-sm ${item.dot}`} />{item.label}
					</Span>
					<Strong class="text-right text-[20px] font-medium tabular-nums">
						{point.percent === null
							? point.isPartial
								? 'Incomplete HR'
								: point.week.start > today
									? 'Upcoming'
									: point.planned > 0
										? 'Unavailable'
										: 'Nothing due'
							: `${percentage(point.percent)}%`}
					</Strong>
					{#if item.id !== 'overall'}<P class="text-[13px] text-gray-600 dark:text-gray-400">
							{point.actual === null ? 'Unknown' : number(point.actual)} / {number(point.planned)}
							{item.unit} due - Full-week goal: {number(point.fullPlanned)}
							{item.unit}{point.isPartial ? ' - known load only; missing HR' : ''}
						</P>{:else}<P class="text-[13px] text-gray-600 dark:text-gray-400">
							Multiplies the uncapped percentages for all targets due so far. A zero in any due
							metric makes Overall zero.
						</P>{/if}
					{#if category}<Span
							data-testid="progress-category"
							class={`self-start justify-self-end rounded-xl border px-2 py-1 text-[13px] ${categoryColors[category.id].badge}`}
						>
							{category.label}
						</Span>{/if}
				</Div>{/if}
		{/each}
	</Div>
	<Details class="mt-4 border-t border-gray-200 pt-3 text-[13px] dark:border-gray-700">
		<Summary class="min-h-12 content-center text-gray-600 dark:text-gray-400">
			Progress categories
		</Summary><Ol class="mt-2 grid gap-2 min-[700px]:grid-cols-2">
			{#each progressCategories as item (item.id)}<Li
					class={`flex flex-wrap justify-between gap-2 rounded-xl px-2 py-1 ${item.id === 'optimized' ? 'border border-green-500 bg-green-50 dark:border-green-400 dark:bg-green-950' : 'border border-transparent'}`}
				>
					<Span class="font-medium">
						{item.label}{item.id === 'optimized' ? ' - Goal zone' : ''}
					</Span><Span>{item.range}</Span>
				</Li>{/each}
		</Ol>
	</Details>
	<P class="mt-4 text-[12px] leading-relaxed text-gray-600 dark:text-gray-400">
		Training-load targets are estimates from scheduled time and HR intensity; weekly overrides use a
		linear seven-day pace. Missing measured HR creates gaps rather than zero-load estimates,
		including in Overall. Categories describe plan completion, not physiological readiness.
		Mileage/climbing exclude race results; HR load includes race stress.
	</P>
</Section>
