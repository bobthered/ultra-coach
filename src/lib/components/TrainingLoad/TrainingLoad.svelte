<script lang="ts">
	import {
		A,
		Button,
		Details,
		Div,
		Form,
		H2,
		Input,
		Label,
		Line,
		P,
		Rect,
		Section,
		Span,
		Strong,
		Summary,
		Svg,
		Table,
		Tbody,
		Td,
		Th,
		Thead,
		Tr
	} from 'sveltewind/components';
	import { resolve } from '$app/paths';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import EnduranceComparison from '#lib/components/EnduranceComparison/EnduranceComparison.svelte';
	import { loadHistory, weeklyLoadHistory } from '#lib/training/load-history.js';
	import {
		isTrainingLoadGoals,
		type HeartRateSettings,
		type TrainingLoadGoals
	} from '#lib/training/training-load.js';
	import { addDays, formatDate, type Entry, type Week } from '#lib/training/training.js';
	let {
		weeks = [],
		entries,
		today,
		settings,
		goals = {},
		onGoalsChange
	}: {
		weeks?: Week[];
		entries: Record<string, Entry>;
		today: string;
		settings?: HeartRateSettings;
		goals?: TrainingLoadGoals;
		onGoalsChange: (goals: TrainingLoadGoals) => void;
	} = $props();
	let selectedDate = $state('');
	const history = $derived(loadHistory(entries, today, settings));
	const series = $derived(
		weeklyLoadHistory(entries, today, selectedDate || today, goals, settings, weeks)
	);
	const week = $derived(series[11]);
	let goalDraft = $derived<number | undefined>(goals[week.start]);
	let error = $state('');
	let message = $state('');
	const inspectWeek = (date: string) => {
		selectedDate = date;
		error = '';
		message = '';
	};
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const load = (value: number | null) => (value === null ? '—' : number(value));
	const ceiling = $derived(
		Math.max(
			100,
			Math.ceil(Math.max(0, ...series.flatMap((item) => [item.total ?? 0, item.goal ?? 0])) / 100) *
				100
		)
	);
	const isVisibleData = $derived(series.some((item) => item.total !== null || item.goal !== null));
	let plot = $state<HTMLDivElement | null>(null);
	let width = $state(720);
	const height = 200;
	const y = (value: number) => 6 + (1 - value / ceiling) * (height - 12);
	$effect(() => {
		if (!plot) return;
		const observer = new ResizeObserver(
			([entry]) => (width = Math.max(1, entry.contentRect.width))
		);
		observer.observe(plot);
		return () => observer.disconnect();
	});
</script>

<Section
	aria-labelledby="training-load-title"
	class="mb-5 min-w-0 rounded-[22px] border border-gray-200 bg-white p-5 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900"
>
	<H2 class="scroll-mt-[calc(4rem+env(safe-area-inset-top))]" id="training-load-title">
		Training load history
	</H2>
	<P class="mt-1 mb-5 text-[14px] text-gray-600 dark:text-gray-400">
		Cardiovascular work over time · TRIMP from FIT heart-rate samples or average HR.
	</P>
	{#if !settings}<P class="mb-4 text-[14px] text-gray-600 dark:text-gray-400">
			To compare recorded load with the plan, set your resting/max HR in
			<A href={resolve('/settings/heart-rate')} class="underline">Heart rate settings</A>
			and log duration and average HR for each workout.
		</P>{/if}
	<Div class="mb-5 grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
		<Div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-950" data-testid="load-recent">
			<P class="text-[13px] text-gray-600 dark:text-gray-400">Last 7 days</P><P
				class="mt-1 text-[24px] tabular-nums"
			>
				<Strong>{load(history.recent.total)}</Strong>
			</P><P class="text-[12px] text-gray-600 dark:text-gray-400">
				TRIMP · {history.recent.measured}/{history.recent.workouts} workouts with HR
			</P>
		</Div>
		<Div class="rounded-xl bg-gray-50 p-3 dark:bg-gray-950" data-testid="load-previous">
			<P class="text-[13px] text-gray-600 dark:text-gray-400">Previous 7 days</P><P
				class="mt-1 text-[24px] tabular-nums"
			>
				<Strong>{load(history.previous.total)}</Strong>
			</P><P class="text-[12px] text-gray-600 dark:text-gray-400">
				{history.changePercent === null
					? 'Change needs comparable HR data and 14 days of history.'
					: `${history.changePercent > 0 ? '+' : ''}${number(history.changePercent)}% load change vs previous 7 days`}
			</P>
		</Div>
		<Div
			class="rounded-xl bg-gray-50 p-3 max-[639px]:col-span-2 dark:bg-gray-950"
			data-testid="load-baseline"
		>
			<P class="text-[13px] text-gray-600 dark:text-gray-400">28-day weekly average</P><P
				class="mt-1 text-[24px] tabular-nums"
			>
				<Strong>{load(history.weeklyAverage)}</Strong>
			</P><P class="text-[12px] text-gray-600 dark:text-gray-400">
				{history.weeklyAverage === null
					? history.historyDays < 28
						? `Building history · ${history.historyDays}/28 days since first workout`
						: 'No usable HR load in the last 28 days.'
					: `TRIMP/week · ${history.month.measured}/${history.month.workouts} workouts with HR${history.month.isPartial ? ' · partial data' : ''}`}
			</P>
		</Div>
	</Div>
	{#if history.recent.isPartial}<P
			role="status"
			class="mb-4 rounded-xl bg-yellow-50 p-3 text-[14px] text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
		>
			Partial load: {history.recent.measuredMinutes} of {history.recent.minutes} logged minutes have usable
			HR data in the last 7 days. Missing HR is not zero load.
		</P>{/if}
	<Div class="mb-5 flex flex-wrap items-end gap-3">
		<Label class="min-w-0 flex-1 max-[640px]:basis-full">
			Inspect load week<Input
				type="date"
				aria-label="Load week"
				value={selectedDate || today}
				onchange={(event) => inspectWeek(event.currentTarget.value)}
			/>
		</Label>
		<Button
			type="button"
			class="rounded-xl border border-gray-200 px-3 dark:border-gray-700"
			onclick={() => inspectWeek(addDays(week.start, -7))}
			aria-label="Previous load week"
		>
			Previous
		</Button>
		<Button
			type="button"
			class="rounded-xl border border-gray-200 px-3 dark:border-gray-700"
			onclick={() => inspectWeek(addDays(week.start, 7))}
			aria-label="Next load week"
		>
			Next
		</Button>
		<Button
			type="button"
			class="rounded-xl border border-gray-200 px-3 dark:border-gray-700"
			onclick={() => inspectWeek(today)}
		>
			This week
		</Button>
	</Div>
	{#if isVisibleData}
		<Div class="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-gray-600 dark:text-gray-400">
			<Span class="inline-flex items-center gap-2">
				<Span class="h-3 w-3 rounded-sm bg-yellow-400" />Known load
			</Span><Span class="inline-flex items-center gap-2">
				<Span class="h-3 w-3 rounded-sm bg-gray-400" />Partial HR data
			</Span><Span class="inline-flex items-center gap-2">
				<Span class="w-5 border-t-2 border-dashed border-violet-600 dark:border-violet-300" />Plan /
				weekly override
			</Span>
		</Div>
		<Div class="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-2" data-testid="load-history-chart">
			<Div
				class="flex h-50 flex-col justify-between py-1 text-[11px] text-gray-600 dark:text-gray-400"
			>
				<Span>{number(ceiling)}</Span><Span>{number(ceiling / 2)}</Span><Span>0</Span>
			</Div>
			<Div bind:element={plot} class="h-50 min-w-0">
				<Svg
					viewBox={`0 0 ${width} ${height}`}
					class="h-full w-full"
					role="img"
					aria-label="Twelve weeks of known HR training load and planned targets; exact values are in Weekly load data."
				>
					{#each [0, ceiling / 2, ceiling] as value (value)}<Line
							x1="0"
							x2={width}
							y1={y(value)}
							y2={y(value)}
							class="stroke-gray-200 dark:stroke-gray-700"
						/>{/each}
					{#each series as item, index (item.start)}
						{#if item.total !== null}<Rect
								data-testid="load-week-bar"
								data-week={item.start}
								data-load={item.total}
								x={((index + 0.2) * width) / 12}
								y={item.total === 0 ? height - 8 : y(item.total)}
								width={(width / 12) * 0.6}
								height={Math.max(2, y(0) - y(item.total))}
								rx="2"
								class={item.isPartial ? 'fill-gray-400 dark:fill-gray-500' : 'fill-yellow-400'}
							/>{/if}
						{#if item.goal !== null}<Line
								data-testid="load-week-goal"
								data-week={item.start}
								data-goal={item.goal}
								x1={((index + 0.05) * width) / 12}
								x2={((index + 0.95) * width) / 12}
								y1={y(item.goal)}
								y2={y(item.goal)}
								stroke-width="2"
								stroke-dasharray="4 3"
								class="stroke-violet-600 dark:stroke-violet-300"
							/>{/if}
					{/each}
				</Svg>
			</Div>
		</Div>
		<Div class="mt-2 mb-5 ml-13 flex justify-between text-[12px] text-gray-600 dark:text-gray-400">
			<Span>{formatDate(series[0].start)}</Span><Span>{formatDate(series[5].start)}</Span><Span>
				{formatDate(week.start)}
			</Span>
		</Div>
	{:else}<P
			class="mb-5 rounded-xl bg-gray-50 p-4 text-[14px] text-gray-600 dark:bg-gray-950 dark:text-gray-400"
		>
			No measured HR load or goals in these 12 weeks. Log duration and average HR, and configure
			your resting/max HR in <A href={resolve('/settings/heart-rate')} class="underline">
				Heart rate settings
			</A>, or set a weekly goal below.
		</P>{/if}
	<Div
		class="border-t border-gray-200 pt-5 dark:border-gray-700"
		data-testid="load-week-summary"
		aria-live="polite"
	>
		<P class="text-[14px] font-medium">
			{formatDate(week.start, { month: 'short', day: 'numeric', year: 'numeric' })} – {formatDate(
				week.end
			)}{week.start > today ? ' · Upcoming' : week.end >= today ? ' · Week in progress' : ''}
		</P>
		<P class="mt-2 text-[22px] tabular-nums">
			<Strong>{load(week.total)}</Strong><Span
				class="ml-2 text-[14px] text-gray-600 dark:text-gray-400"
			>
				known TRIMP{week.goal === null ? '' : ` / ${number(week.goal)} weekly goal`}
			</Span>
		</P>
		<P class="mt-1 text-[13px] text-gray-600 dark:text-gray-400">
			{week.goalSource === 'plan'
				? 'Estimated plan target. '
				: week.goalSource === 'override'
					? 'Weekly override. '
					: ''}{week.measured}/{week.workouts} logged workouts with usable HR{week.isPartial
				? ' · partial load'
				: ''}. {week.due === null
				? 'No plan target for this week.'
				: `${number(week.due)} TRIMP due through today (${week.daysDue}/7 days).${week.percent === null ? '' : ` Known load is ${number(week.percent)}% of that pace.`}`}
		</P>
		<Form
			class="mt-4"
			onsubmit={(event) => {
				event.preventDefault();
				const next = { ...goals };
				if (goalDraft === undefined) delete next[week.start];
				else next[week.start] = goalDraft;
				if (!isTrainingLoadGoals(next)) {
					error =
						'Choose a whole-number weekly goal from 1 to 10,000 TRIMP, or leave blank to remove it.';
					return;
				}
				onGoalsChange(next);
				error = '';
				message = `Goal ${goalDraft === undefined ? 'removed' : 'saved'} for ${formatDate(week.start)}.`;
			}}
		>
			<Div class="grid items-end gap-3 min-[640px]:grid-cols-[minmax(0,1fr)_auto]">
				<NumberInput
					label="Weekly HR-load goal · TRIMP"
					min="1"
					max="10000"
					step="1"
					increment={25}
					bind:value={goalDraft}
					placeholder="Use plan target"
				/><Button type="submit" class="rounded-xl bg-yellow-400 px-4 font-semibold text-gray-950">
					Save load goal
				</Button>
			</Div>
			<Button
				type="button"
				class="mt-3 rounded-xl border border-gray-200 px-3 text-[13px] dark:border-gray-700"
				disabled={history.weeklyAverage === null ||
					history.weeklyAverage <= 0 ||
					history.month.isPartial}
				onclick={() => {
					if (history.weeklyAverage !== null) goalDraft = Math.round(history.weeklyAverage);
				}}
			>
				Use 28-day average
			</Button>
			{#if error}<P role="alert" class="mt-2 text-[14px] text-red-700 dark:text-red-400">
					{error}
				</P>{/if}{#if message}<P
					role="status"
					class="mt-2 text-[14px] text-gray-600 dark:text-gray-400"
				>
					{message}
				</P>{/if}
		</Form>
		<P class="mt-3 text-[13px] text-gray-600 dark:text-gray-400">
			The plan supplies a target from scheduled workouts. An optional override applies to this week
			only; leave blank and save to restore the plan. Plan targets follow sessions due so far;
			overrides use an even seven-day pace.
		</P>
	</Div>
	<Details class="mt-5 border-t border-gray-200 pt-2 dark:border-gray-700">
		<Summary class="min-h-12 cursor-pointer py-3 text-[15px] font-medium">
			Weekly load data
		</Summary><Div class="max-w-full overflow-x-auto">
			<Table class="w-full text-left text-[13px]">
				<Thead>
					<Tr>
						<Th class="p-2">Week of</Th><Th class="p-2">Known TRIMP</Th><Th class="p-2">
							HR workouts
						</Th><Th class="p-2">Goal</Th>
					</Tr>
				</Thead><Tbody>
					{#each series as item (item.start)}<Tr
							class="border-t border-gray-200 dark:border-gray-700"
						>
							<Td class="p-2 whitespace-nowrap">{formatDate(item.start)}</Td><Td class="p-2">
								{load(item.total)}{item.isPartial ? ' (partial)' : ''}
							</Td><Td class="p-2">{item.measured}/{item.workouts}</Td><Td class="p-2">
								{load(item.goal)}
							</Td>
						</Tr>{/each}
				</Tbody>
			</Table>
		</Div>
	</Details>
	<EnduranceComparison {entries} {today} />
	<P class="mt-5 text-[13px] text-gray-600 dark:text-gray-400">
		Higher load means more training stress, not proven fitness or readiness. Includes logged
		workouts outside the plan and races; unlogged days are not confirmed rest. Goals never increase
		your plan automatically. <A
			href="https://www.firstbeat.com/en/science-and-physiology/training-load-and-trimp/"
			target="_blank"
			rel="noreferrer"
			class="underline"
		>
			How to interpret load
		</A>
	</P>
</Section>
