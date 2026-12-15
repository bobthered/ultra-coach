<script lang="ts">
	import {
		A,
		Article,
		Button,
		Div,
		H2,
		H3,
		P,
		Section,
		Span,
		Strong,
		Progress,
		Svg,
		Circle
	} from 'sveltewind/components';
	import { ChevronRight, Check, Flag, Play, ArrowUpRight, BookOpen } from 'sveltewind/icons';
	import WorkoutArt from '#lib/components/WorkoutArt/WorkoutArt.svelte';
	import WeekMileage from '#lib/components/WeekMileage/WeekMileage.svelte';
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
		'min-w-0 rounded-[24px] bg-white p-4 shadow-[0_3px_18px_#23210c06] ring-1 ring-gray-900/5 dark:bg-gray-900 dark:ring-white/5 sm:p-5';
	const linkedCard = `${card} transition duration-200 hover:shadow-md active:scale-[0.99]`;
	const metricStyle = {
		miles: { label: 'Mileage', unit: 'mi' },
		gain: { label: 'Climbing', unit: 'ft' },
		strength: { label: 'Strength', unit: '' }
	};
	const nextWorkout = $derived(
		weeks
			.flatMap((week) => week.sessions)
			.find((session) => session.date > today && session.kind !== 'rest')
	);
</script>

{#snippet dial(value: number | null | undefined, target: number)}
	<Svg
		viewBox="0 0 56 56"
		class="size-10 -rotate-90 max-[365px]:hidden sm:size-11"
		fill="none"
		aria-hidden="true"
		stroke-width="6"
	>
		<Circle cx="28" cy="28" r="24" stroke="currentColor" opacity=".18" />
		{#if value && target > 0}
			<Circle
				cx="28"
				cy="28"
				r="24"
				pathLength="100"
				stroke-dasharray={`${Math.min(100, (value / target) * 100)} 100`}
				stroke-linecap="round"
				stroke="currentColor"
			/>
		{/if}
	</Svg>
{/snippet}

<Div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12" data-testid="dashboard-bento">
	<Section
		class="relative isolate col-span-2 flex flex-col overflow-hidden rounded-[26px] bg-gray-950 text-white lg:col-span-12"
	>
		<A
			href={resolve('/build')}
			aria-label="View race plan"
			class="group relative flex min-h-53 flex-1 flex-col items-start justify-between gap-5 p-5 focus-visible:-outline-offset-4 focus-visible:outline-yellow-400 sm:min-h-57 sm:gap-3 sm:px-7 sm:py-5"
		>
			<Div
				aria-hidden="true"
				class="absolute inset-0 -z-10 bg-[url('/summit.webp')] bg-cover bg-[position:48%_54%] motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.025] sm:bg-[position:50%_54%]"
			></Div>
			<Div
				aria-hidden="true"
				class="absolute inset-0 -z-10 bg-linear-to-r from-black/75 via-black/45 to-transparent to-75%"
			></Div>
			<Div class="w-[68%] text-shadow-black/70 text-shadow-md sm:w-[59%]">
				<Span
					class="flex items-center gap-1.5 text-xs font-bold tracking-[0.1em] text-yellow-400 uppercase sm:text-sm"
				>
					<Flag size={15} fill="currentColor" />{formatDate(profile.raceDate, {
						month: 'short',
						day: 'numeric',
						year: 'numeric'
					})}
				</Span>
				<H2
					class="mt-2 line-clamp-2 font-display text-[clamp(1.6rem,7.4vw,3.1rem)] leading-[1.12] font-normal tracking-normal wrap-anywhere uppercase"
				>
					{profile.raceName || 'Goal race'}
				</H2>
				<P class="eyebrow mt-1 text-[14px] font-medium sm:text-base">
					{number(profile.raceMiles)} miles · {number(profile.raceGain)} ft
				</P>
			</Div>
			<P
				class="flex items-end gap-2 font-display text-[clamp(3.5rem,15vw,4rem)] leading-none tracking-tight text-yellow-400 uppercase"
			>
				{#if daysLeft > 0}{daysLeft}<Span
						class="mb-1 text-[15px] leading-none tracking-wide text-white sm:text-[19px]"
					>
						{daysLeft === 1 ? 'day' : 'days'} to go
					</Span>{:else}<Span class="text-4xl">
						{daysLeft === 0 ? 'Race day' : 'Race passed'}
					</Span>{/if}
			</P>
			<Span
				class="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-black/75 text-white transition-transform group-hover:rotate-12 sm:top-6 sm:right-6"
			>
				<ArrowUpRight size={20} />
			</Span>
		</A>
		{#if !profile.isConfirmed}
			<A
				href={resolve('/settings/training')}
				class="provisional flex min-h-12 items-center justify-between gap-2 bg-yellow-400 px-5 text-sm font-semibold text-gray-950 transition-colors hover:bg-yellow-300 focus-visible:-outline-offset-4 xl:absolute xl:right-6 xl:bottom-6 xl:rounded-full"
			>
				<Span class="xl:border-r xl:border-black/30 xl:pr-3 xl:font-medium">
					Sample plan
				</Span><Strong class="inline-flex items-center gap-1 font-bold">
					Set my baseline <ChevronRight size={16} />
				</Strong>
			</A>
		{/if}
	</Section>

	<Section
		aria-labelledby="dashboard-today"
		class={`${card} col-span-2 flex flex-col lg:col-span-7`}
	>
		<Div class="flex items-center justify-between gap-2">
			<H2
				id="dashboard-today"
				class="flex items-center gap-2 text-[19px] font-bold tracking-tight sm:text-[22px]"
			>
				<Span class="h-5 w-1.5 -skew-x-12 bg-yellow-400"></Span>Today’s training
			</H2>
			<A
				href={resolve('/day')}
				aria-label="Open Day"
				class="-my-2 inline-flex min-h-12 shrink-0 items-center gap-1 text-[13px] font-semibold text-gray-600 dark:text-gray-400"
			>
				{formatDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}<ChevronRight
					size={16}
					aria-hidden="true"
				/>
			</A>
		</Div>
		{#each todaySessions as session (session.id)}
			{@const entry = entries[session.id]}
			{@const isRecorded = entry?.status === 'done' && !entry.isNoteOnly}
			{@const isStrength = session.kind === 'strength'}
			<Article
				class="flex flex-1 flex-wrap items-center gap-x-2 gap-y-2.5 border-b border-gray-200/80 py-2.5 last:border-0 last:pb-0 sm:py-3 dark:border-gray-700"
			>
				<Div class="flex min-w-0 flex-1 basis-44 items-center gap-3 sm:gap-4">
					<WorkoutArt kind={session.kind} class="h-14 w-15 sm:h-19 sm:w-22" />
					<Div class="min-w-0">
						<H3
							class="text-[17px] leading-tight font-bold tracking-[-0.02em] wrap-anywhere sm:text-lg"
						>
							{session.title}
						</H3>
						<P class="mt-1 text-sm font-medium text-gray-600 dark:text-gray-400">
							{#if isRecorded}<Check
									class="mr-1 inline text-emerald-600 dark:text-emerald-400"
									size={16}
									aria-hidden="true"
								/><Span class="mr-1 max-sm:sr-only">Recorded ·</Span>{entry.minutes} min{#if !isStrength && session.kind !== 'other'}{` · ${number(entry.miles)} mi`}{/if}
							{:else if entry?.status === 'skipped'}Skipped
							{:else if isStrength}{session.sets ?? 2} circuit rounds
							{:else if session.kind === 'rest'}Recovery day
							{:else if session.kind === 'other'}Additional workout
							{:else}{number(session.miles)} mi · {number(session.gain)} ft{/if}
						</P>
					</Div>
				</Div>
				{#if session.kind !== 'rest'}
					<Div class="flex flex-wrap items-center gap-2 max-sm:grow">
						{#if isStrength && session.workout}<Button
								class="flex grow items-center justify-center gap-1.5 rounded-full bg-yellow-400 px-3 text-sm font-bold text-gray-950 hover:bg-yellow-300"
								type="button"
								aria-label="Start guided workout"
								onclick={() => onGuide(session)}
							>
								<Play size={15} fill="currentColor" aria-hidden="true" />Start guide
							</Button>{/if}
						<Button
							class={`grow rounded-full px-3 text-sm font-bold ${isStrength || entry ? 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700' : 'bg-yellow-400 text-gray-950 hover:bg-yellow-300'}`}
							type="button"
							onclick={() => onLog(session)}
						>
							{isRecorded
								? 'Edit workout'
								: entry?.status === 'skipped'
									? 'Edit skipped workout'
									: 'Log workout'}
						</Button>
					</Div>
				{/if}
			</Article>
		{:else}<P class="py-4 text-gray-600 dark:text-gray-400">
				No workouts scheduled today. Open Day to choose another date.
			</P>{/each}
		{#if nextWorkout && todaySessions.every((session) => session.kind === 'rest')}
			<A
				href={`${resolve('/day')}?date=${nextWorkout.date}`}
				class="flex min-h-12 items-center justify-between gap-2 pt-3"
			>
				<Div>
					<P class="text-xs font-bold tracking-widest text-gray-600 uppercase dark:text-gray-400">
						Next · {formatDate(nextWorkout.date, {
							weekday: 'short',
							month: 'short',
							day: 'numeric'
						})}
					</P><Strong class="wrap-anywhere">{nextWorkout.title}</Strong>
				</Div><ChevronRight size={18} />
			</A>
		{/if}
	</Section>

	<A
		href={resolve('/week')}
		aria-label="View week"
		aria-describedby={currentWeek ? 'dashboard-week-summary' : undefined}
		class="dashboard-week col-span-2 flex min-w-0 flex-col justify-between rounded-[24px] bg-gray-950 p-4 text-white transition duration-200 hover:shadow-md active:scale-[0.99] sm:px-5 lg:col-span-5 dark:bg-gray-900 dark:ring-1 dark:ring-white/5"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-[19px] font-bold tracking-tight sm:text-[22px]">This week</H2><Span
				class="inline-flex items-center gap-1 text-[13px] font-medium text-gray-300"
			>
				{currentWeek
					? `Week ${currentWeek.index + 1} · ${currentWeek.phase}`
					: 'Outside plan dates'}<ChevronRight size={16} aria-hidden="true" />
			</Span>
		</Div>
		{#if currentWeek}
			<Div id="dashboard-week-summary">
				<WeekMileage week={currentWeek} {entries} {today} />
				<Div class="mt-2.5 grid grid-cols-[1fr_1.32fr_0.9fr] border-t border-white/15 pt-2.5">
					{#each components as item (item.metric)}
						{#if item.metric !== 'load'}
							{@const metric = metricStyle[item.metric]}
							<Div
								class="min-w-0 border-r border-white/15 px-2 first:pl-0 last:border-0 last:pr-0 sm:px-3"
							>
								<P class="text-xs font-medium text-gray-300">{metric.label}</P>
								<P class="mt-1 text-[13px] font-medium text-gray-300">
									<Strong class="text-[17px] leading-none font-bold text-white">
										{number(item.progress.actual ?? 0)}
									</Strong> / {number(item.progress.fullPlanned)}
									{metric.unit}
								</P>
								<Progress
									aria-label={metric.label}
									class="sr-only"
									value={item.progress.actual ?? 0}
									max={Math.max(1, item.progress.fullPlanned)}
								/>
							</Div>
						{/if}
					{/each}
				</Div>
			</Div>
		{/if}
	</A>

	<A
		href={resolve('/build#progress-title')}
		aria-label="View progress charts"
		class="group flex min-w-0 flex-col rounded-[24px] bg-yellow-400 p-4 text-gray-950 transition hover:bg-yellow-300 active:scale-[0.99] sm:px-5 lg:order-4 lg:col-span-3"
		data-testid="dashboard-progress"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-base font-bold">Overall</H2><ArrowUpRight size={18} />
		</Div>
		<Div class="my-1.5 flex flex-wrap items-center justify-between gap-1">
			<Strong class="font-display text-4xl font-normal tracking-tight sm:text-[40px]">
				{progress?.percent == null ? '—' : `${number(Math.floor(progress.percent * 10) / 10)}%`}
			</Strong>
			{@render dial(progress?.percent, 100)}
		</Div>
		<P class="text-[13px] font-medium">
			{progress?.isPartial
				? 'Incomplete HR data'
				: progress?.percent == null
					? 'No target due'
					: 'Of plan to date'}
		</P>
		{#if category}<Span
				class={`mt-1 max-w-full self-start rounded-lg border px-1.5 py-0.5 text-xs font-semibold wrap-anywhere ${categoryColors[category.id].badge}`}
			>
				{category.label.replace('/', ' / ')}
			</Span>{/if}
	</A>
	<A
		href={resolve('/build#training-load-title')}
		aria-label="View training load history"
		class={`${linkedCard} flex flex-col sm:py-4 lg:order-5 lg:col-span-3`}
		data-testid="dashboard-load"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-base font-bold">HR load</H2><ArrowUpRight size={18} />
		</Div>
		<Div class="my-1.5 flex flex-wrap items-center justify-between gap-1">
			<Strong class="font-display text-4xl font-normal tracking-tight sm:text-[40px]">
				{load?.actual == null ? '—' : number(load.actual)}
			</Strong>
			<Span class="text-gray-900 dark:text-yellow-400">
				{@render dial(load?.actual, load?.fullPlanned ?? 0)}
			</Span>
		</Div>
		<P class="text-[13px] font-medium text-gray-600 dark:text-gray-400">
			{load ? `/ ${number(load.fullPlanned)} TRIMP this week` : 'No active plan week'}
		</P>
		{#if load?.isPartial}<P class="mt-2 text-[13px] text-gray-600 dark:text-gray-400">
				Partial HR data
			</P>{/if}
	</A>
	<A
		href={resolve('/journal')}
		aria-label="View training journal"
		class={`${linkedCard} col-span-2 max-sm:py-3 lg:order-3 lg:col-span-6`}
	>
		<Div class="flex items-center justify-between gap-3">
			<H2 class="text-base font-bold">Latest activity</H2><ArrowUpRight size={18} />
		</Div>
		{#each recent as [id, entry] (id)}
			<Div class="mt-3 flex items-center gap-4">
				<WorkoutArt kind={entry.kind} class="h-12 w-15 sm:h-16 sm:w-20" /><Div class="min-w-0">
					<P class="text-lg font-bold wrap-anywhere">{entry.title}</P>
					<P class="text-sm text-gray-600 dark:text-gray-400">
						{formatDate(entry.date)} · {entry.isNoteOnly
							? 'Note'
							: entry.status === 'skipped'
								? 'Skipped'
								: `${entry.minutes} min recorded`}
					</P>
				</Div>
			</Div>
		{:else}<Div class="mt-3 flex items-center gap-4">
				<BookOpen class="text-gray-500" size={32} strokeWidth={1.5} /><Div>
					<Strong>Start your journal</Strong><P class="text-sm text-gray-600 dark:text-gray-400">
						Log a workout or import a COROS activity.
					</P>
				</Div>
			</Div>{/each}
	</A>
</Div>
