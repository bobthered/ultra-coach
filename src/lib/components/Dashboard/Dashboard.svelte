<script lang="ts">
	import { A, Article, Button, Div, H2, H3, P, Section, Span, Strong } from 'sveltewind/components';
	import { ArrowRight, Check } from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	import { planProgress, progressCategory } from '#lib/training/progress.js';
	import { categoryColors } from '#lib/components/ProgressChart/category-colors.js';
	import type { HeartRateSettings } from '#lib/training/training-load.js';
	import {
		addDays,
		daysBetween,
		formatDate,
		type Entry,
		type Profile,
		type Session,
		type Week
	} from '#lib/training/training.js';

	let {
		profile,
		addedWorkouts = {},
		weeks,
		entries,
		heartRateSettings,
		today,
		onLog,
		onGuide
	}: {
		profile: Profile;
		addedWorkouts?: Record<string, Session>;
		weeks: Week[];
		entries: Record<string, Entry>;
		heartRateSettings?: HeartRateSettings;
		today: string;
		onLog: (session: Session) => void;
		onGuide: (session: Session) => void;
	} = $props();

	const currentWeek = $derived(
		weeks.find((week) => today >= week.start && today <= addDays(week.start, 6))
	);
	const todaySessions = $derived(
		[...weeks.flatMap((week) => week.sessions), ...Object.values(addedWorkouts)].filter(
			(session) => session.date === today
		)
	);
	const progress = $derived(
		currentWeek
			? planProgress([currentWeek], entries, today, 'overall', heartRateSettings)[0]
			: null
	);
	const components = $derived(progress?.components ?? []);
	const load = $derived(components.find((item) => item.metric === 'load')?.progress);
	const category = $derived(progressCategory(progress?.percent ?? null));
	const recent = $derived(
		Object.entries(entries)
			.filter(([, entry]) => entry.date <= today)
			.sort(([, a], [, b]) => b.date.localeCompare(a.date))
			.slice(0, 1)
	);
	const daysLeft = $derived(daysBetween(today, profile.raceDate));
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
	const card =
		'min-w-0 rounded-xl border border-gray-200 bg-white p-4 md:p-5 dark:border-gray-700 dark:bg-gray-900';
	const linkedCard = `${card} group transition-colors hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-yellow-500 dark:hover:border-gray-500`;
</script>

<Div class="grid grid-cols-2 gap-4 lg:grid-cols-12" data-testid="dashboard-bento">
	<Section aria-labelledby="dashboard-today" class={`${card} col-span-2 lg:col-span-8`}>
		<Div class="mb-4 flex items-start justify-between gap-3">
			<Div>
				<H2 id="dashboard-today" class="text-[18px] font-medium">Today’s training</H2>
				<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
					{formatDate(today, { weekday: 'long', month: 'short', day: 'numeric' })}
				</P>
			</Div>
			<A
				href={resolve('/day')}
				class="inline-flex min-h-12 shrink-0 items-center gap-2 text-[14px] font-medium text-yellow-900 dark:text-yellow-300"
			>
				Open Day <ArrowRight size={16} aria-hidden="true" />
			</A>
		</Div>
		{#each todaySessions as session (session.id)}
			{@const entry = entries[session.id]}
			<Article
				class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-gray-200 py-3 last:pb-0 dark:border-gray-700"
			>
				<Div class="min-w-0 flex-1 basis-40">
					<H3 class="text-[16px] font-medium">{session.title}</H3>
					<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
						{session.kind === 'strength'
							? `${session.sets ?? 2} circuit rounds`
							: session.kind === 'rest'
								? 'Recovery day'
								: `${number(session.miles)} mi / ${number(session.gain)} ft`}
						{#if entry?.status === 'done' && !entry.isNoteOnly}<Span
								class="ml-2 inline-flex items-center gap-1"
							>
								<Check size={14} aria-hidden="true" />Recorded
							</Span>{:else if entry?.status === 'skipped'}
							/ Skipped{/if}
					</P>
				</Div>
				{#if session.kind !== 'rest'}<Div class="flex flex-wrap gap-2">
						{#if session.kind === 'strength'}<Button
								type="button"
								class="rounded-md border border-gray-200 px-3 text-[14px] font-medium dark:border-gray-700"
								onclick={() => onGuide(session)}
							>
								Start guided workout
							</Button>{/if}
						<Button
							type="button"
							class="rounded-md bg-yellow-400 px-3 text-[14px] font-medium text-gray-950 hover:bg-yellow-300"
							onclick={() => onLog(session)}
						>
							{entry?.status === 'done' && !entry.isNoteOnly
								? 'Edit workout'
								: entry?.status === 'skipped'
									? 'Edit skipped workout'
									: 'Log workout'}
						</Button>
					</Div>{/if}
			</Article>
		{:else}<P class="py-3 text-[15px] text-gray-600 dark:text-gray-400">
				No training scheduled today. Browse dates in Day.
			</P>{/each}
	</Section>

	<A
		href={resolve('/build')}
		aria-label="View race plan"
		class="col-span-2 flex min-w-0 items-center justify-between gap-4 rounded-xl border border-yellow-300 bg-yellow-50 p-4 transition-colors hover:border-yellow-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-yellow-500 md:p-5 lg:col-span-4 lg:flex-col lg:items-start dark:border-yellow-800 dark:bg-yellow-950 dark:hover:border-yellow-500"
	>
		<Div class="min-w-0">
			<Span class="text-[14px] text-yellow-900 dark:text-yellow-300">Your race</Span>
			<H2 class="mt-1 text-[20px] font-medium wrap-anywhere">{profile.raceName || 'Goal race'}</H2>
			<P class="mt-2 text-[14px]">{number(profile.raceMiles)} mi / {number(profile.raceGain)} ft</P>
			<P class="mt-1 text-[14px] text-yellow-900 dark:text-yellow-300">
				{formatDate(profile.raceDate, { month: 'short', day: 'numeric', year: 'numeric' })}
			</P>
		</Div>
		<Div class="shrink-0 lg:mt-4">
			<Strong class="block text-[40px] leading-none font-medium tabular-nums">
				{Math.max(0, daysLeft)}
			</Strong>
			<P class="mt-2 text-[14px] text-yellow-900 dark:text-yellow-300">
				{daysLeft > 0 ? 'days to go' : daysLeft === 0 ? 'Race day' : 'Race passed'}
			</P>
		</Div>
	</A>

	<A
		href={resolve('/week')}
		aria-label="View week"
		class={`${linkedCard} dashboard-week col-span-2 lg:col-span-6`}
	>
		<Div class="flex items-center justify-between gap-3">
			<H2 class="text-[18px] font-medium">This week</H2><ArrowRight size={18} aria-hidden="true" />
		</Div>
		<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
			{currentWeek
				? `Week ${currentWeek.index + 1} / ${currentWeek.phase}`
				: 'Outside your plan dates'}
		</P>
		<Div class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
			{#each components.filter((item) => item.metric === 'miles' || item.metric === 'gain') as item (item.metric)}<Div>
					<Span class="text-[14px] text-gray-600 dark:text-gray-400">
						{item.metric === 'miles' ? 'Mileage' : 'Climbing'}
					</Span>
					<P class="mt-1 text-[28px] font-medium tabular-nums">
						{number(item.progress.actual ?? 0)}<Span
							class="ml-1 text-[14px] font-normal text-gray-600 dark:text-gray-400"
						>
							/ {number(item.progress.fullPlanned)}
							{item.metric === 'miles' ? 'mi' : 'ft'}
						</Span>
					</P>
				</Div>{/each}
		</Div>
		<P class="mt-4 border-t border-gray-200 pt-3 text-[14px] dark:border-gray-700">
			Strength <Strong class="font-medium tabular-nums">
				{number(components.find((item) => item.metric === 'strength')?.progress.actual ?? 0)} / {components.find(
					(item) => item.metric === 'strength'
				)?.progress.fullPlanned ?? 0}
			</Strong> sessions recorded
		</P>
	</A>

	<A
		href={resolve('/build#progress-title')}
		aria-label="View progress charts"
		class={`${linkedCard} flex flex-col lg:col-span-3`}
		data-testid="dashboard-progress"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-[16px] font-medium">Overall</H2><ArrowRight size={16} aria-hidden="true" />
		</Div>
		<Strong class="mt-4 text-[32px] leading-none font-medium tabular-nums">
			{progress?.percent === null || progress?.percent === undefined
				? '—'
				: `${number(Math.floor(progress.percent * 10) / 10)}%`}
		</Strong>
		<P class="mt-2 text-[14px] text-gray-600 dark:text-gray-400">
			{progress?.isPartial
				? 'Incomplete HR data'
				: progress?.percent === null || progress?.percent === undefined
					? 'No target due'
					: 'Of targets due today'}
		</P>
		{#if category}<Span
				class={`mt-4 max-w-full self-start rounded-md border px-2 py-1 text-[13px] wrap-anywhere ${categoryColors[category.id].badge}`}
			>
				{category.label.replace('/', ' / ')}
			</Span>{/if}
	</A>

	<A
		href={resolve('/build#training-load-title')}
		aria-label="View training load history"
		class={`${linkedCard} flex flex-col lg:col-span-3`}
		data-testid="dashboard-load"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-[16px] font-medium">HR load</H2><ArrowRight size={16} aria-hidden="true" />
		</Div>
		<Strong class="mt-4 text-[32px] leading-none font-medium tabular-nums">
			{load?.actual === null || load?.actual === undefined ? '—' : number(load.actual)}
		</Strong>
		<P class="mt-2 text-[14px] text-gray-600 dark:text-gray-400">
			{load ? `/ ${number(load.fullPlanned)} TRIMP this week` : 'No active plan week'}
		</P>
		<P class="mt-4 text-[13px] text-gray-600 dark:text-gray-400">
			{load?.isPartial ? 'Partial HR data' : 'View load history'}
		</P>
	</A>

	<A
		href={resolve('/journal')}
		aria-label="View training journal"
		class={`${linkedCard} col-span-2 lg:col-span-12`}
	>
		<Div class="flex items-center justify-between gap-3">
			<H2 class="text-[16px] font-medium">Latest activity</H2><ArrowRight
				size={16}
				aria-hidden="true"
			/>
		</Div>
		{#each recent as [id, entry] (id)}<Div
				class="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
			>
				<P class="min-w-0 text-[16px] font-medium wrap-anywhere">{entry.title}</P>
				<P class="text-[14px] text-gray-600 dark:text-gray-400">
					{formatDate(entry.date)} / {entry.isNoteOnly
						? 'Note'
						: entry.status === 'skipped'
							? 'Skipped'
							: `${entry.minutes} min recorded`}
				</P>
			</Div>{:else}<P class="mt-3 text-[14px] text-gray-600 dark:text-gray-400">
				Your recorded workouts will appear in the journal.
			</P>{/each}
	</A>
</Div>
