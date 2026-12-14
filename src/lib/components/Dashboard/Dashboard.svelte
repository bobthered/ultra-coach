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
		Progress
	} from 'sveltewind/components';
	import {
		ChevronRight,
		Check,
		Flag,
		Footprints,
		Mountain,
		Dumbbell,
		Play,
		Moon,
		HeartPulse,
		Target,
		BookOpen
	} from 'sveltewind/icons';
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
		'min-w-0 rounded-[22px] bg-white p-4 shadow-[0_2px_12px_#23210c06] ring-1 ring-gray-900/5 dark:bg-gray-900 dark:ring-white/5 sm:p-5';
	const linkedCard = `${card} transition duration-150 hover:shadow-md active:scale-[0.99]`;
	const metricStyle = {
		miles: {
			label: 'Mileage',
			unit: 'mi',
			icon: Footprints,
			color: 'text-amber-600 dark:text-yellow-400',
			bar: '[&::-webkit-progress-value]:bg-yellow-400 [&::-moz-progress-bar]:bg-yellow-400'
		},
		gain: {
			label: 'Climbing',
			unit: 'ft',
			icon: Mountain,
			color: 'text-teal-700 dark:text-teal-400',
			bar: '[&::-webkit-progress-value]:bg-teal-500 [&::-moz-progress-bar]:bg-teal-500'
		},
		strength: {
			label: 'Strength',
			unit: '',
			icon: Dumbbell,
			color: 'text-violet-600 dark:text-violet-400',
			bar: '[&::-webkit-progress-value]:bg-violet-500 [&::-moz-progress-bar]:bg-violet-500'
		}
	};
</script>

<Div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12" data-testid="dashboard-bento">
	<A
		href={resolve('/build')}
		aria-label="View race plan"
		class="group relative col-span-2 flex min-h-39 flex-col justify-center overflow-hidden rounded-[22px] bg-gray-950 text-white transition active:scale-[0.99] lg:order-2 lg:col-span-5"
	>
		<Div
			aria-hidden="true"
			class="absolute inset-0 bg-[url('/ridge.svg')] bg-[length:100%_100%] bg-right bg-no-repeat group-hover:scale-105 motion-safe:transition-transform motion-safe:duration-500 sm:max-lg:bg-[length:70%_100%]"
		></Div>
		<Div class="relative w-2/3 p-4 pr-0 sm:p-6 sm:pr-0">
			<Span class="flex items-center gap-1.5 text-[13px] font-semibold text-yellow-300">
				<Flag size={14} aria-hidden="true" />{formatDate(profile.raceDate, {
					month: 'short',
					day: 'numeric',
					year: 'numeric'
				})}
			</Span>
			<H2 class="mt-1 text-[19px] font-semibold wrap-anywhere sm:text-[23px]">
				{profile.raceName || 'Goal race'}
			</H2>
			<P class="eyebrow mt-1 text-[13px] text-white/90 sm:text-[15px]">
				{number(profile.raceMiles)} miles · {number(profile.raceGain)} ft
			</P>
			<P class="mt-3 flex items-baseline gap-2 text-[14px] font-medium lg:mt-6">
				{#if daysLeft > 0}<Strong
						class="text-[36px] leading-none font-bold tracking-tight tabular-nums sm:text-[46px]"
					>
						{daysLeft}
					</Strong>{daysLeft === 1 ? 'day' : 'days'} to go{:else}{daysLeft === 0
						? 'Race day'
						: 'Race passed'}{/if}
			</P>
		</Div>
	</A>
	<Section aria-labelledby="dashboard-today" class={`${card} col-span-2 lg:order-1 lg:col-span-7`}>
		<Div class="mb-1 flex items-center justify-between gap-2">
			<H2 id="dashboard-today">Today’s training</H2>
			<A
				href={resolve('/day')}
				aria-label="Open Day"
				class="-my-2 inline-flex min-h-12 shrink-0 items-center gap-1 text-[14px] font-medium text-gray-600 dark:text-gray-400"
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
			{@const Icon = isRecorded
				? Check
				: isStrength
					? Dumbbell
					: session.kind === 'rest'
						? Moon
						: Footprints}
			<Article
				class="flex flex-wrap items-center gap-x-2 gap-y-3 border-b border-gray-100 py-3 last:border-0 last:pb-0 dark:border-gray-800"
			>
				<Div class="flex min-w-0 flex-1 basis-46 items-center gap-3">
					<Span
						class={`inline-flex size-10 shrink-0 items-center justify-center rounded-full ${isRecorded ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : isStrength ? 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300' : 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300'}`}
					>
						<Icon size={21} aria-hidden="true" />
					</Span>
					<Div class="min-w-0">
						<H3 class="text-[16px] leading-tight wrap-anywhere">
							{session.title}
						</H3>
						<P class="mt-1 text-[14px] text-gray-600 dark:text-gray-400">
							{#if isRecorded}Recorded · {entry.minutes} min{#if !isStrength && session.kind !== 'other'}
									{` · ${number(entry.miles)} mi`}{/if}
							{:else if entry?.status === 'skipped'}Skipped
							{:else if isStrength}{session.sets ?? 2} circuit rounds
							{:else if session.kind === 'rest'}Recovery day
							{:else if session.kind === 'other'}Additional workout
							{:else}{number(session.miles)} mi · {number(session.gain)} ft{/if}
						</P>
					</Div>
				</Div>
				{#if session.kind !== 'rest'}
					<Div class="flex flex-wrap items-center gap-2 max-[420px]:grow">
						{#if isStrength && session.workout}<Button
								class="flex grow items-center justify-center gap-1.5 rounded-2xl bg-yellow-400 px-3 text-[14px] font-semibold text-gray-950 hover:bg-yellow-300"
								type="button"
								aria-label="Start guided workout"
								onclick={() => onGuide(session)}
							>
								<Play size={15} fill="currentColor" aria-hidden="true" />Start guide
							</Button>{/if}
						<Button
							class={`grow rounded-2xl px-3 text-[14px] font-semibold ${isStrength || entry ? 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700' : 'bg-yellow-400 text-gray-950 hover:bg-yellow-300'}`}
							type="button"
							onclick={() => onLog(session)}
						>
							{isRecorded
								? 'Edit workout'
								: entry?.status === 'skipped'
									? 'Edit skipped workout'
									: 'Log workout'}
						</Button>
					</Div>{/if}
			</Article>
		{:else}<P class="pt-4 text-gray-600 dark:text-gray-400">
				No workouts scheduled today. Open Day to choose another date.
			</P>{/each}
	</Section>
	<A
		href={resolve('/week')}
		aria-label="View week"
		class={`${linkedCard} dashboard-week col-span-2 lg:order-3 lg:col-span-6`}
	>
		<Div class="flex items-center justify-between gap-2">
			<H2>This week</H2><Span
				class="inline-flex items-center gap-1 text-[13px] text-gray-600 dark:text-gray-400"
			>
				{currentWeek
					? `Week ${currentWeek.index + 1} · ${currentWeek.phase}`
					: 'Outside plan dates'}<ChevronRight size={16} aria-hidden="true" />
			</Span>
		</Div>
		<Div class="mt-4 space-y-3">
			{#each components as item (item.metric)}
				{#if item.metric !== 'load'}
					{@const metric = metricStyle[item.metric]}
					<Div class="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
						<Span class="flex items-center gap-2 font-medium">
							<metric.icon size={17} class={metric.color} aria-hidden="true" />{metric.label}
						</Span>
						<Progress
							aria-label={metric.label}
							class={`mt-0 h-1.5 ${metric.bar}`}
							value={item.progress.actual ?? 0}
							max={Math.max(1, item.progress.fullPlanned)}
						/>
						<Span class="text-gray-600 tabular-nums dark:text-gray-400">
							<Strong class="text-[16px] text-gray-950 dark:text-white">
								{number(item.progress.actual ?? 0)}
							</Strong> / {number(item.progress.fullPlanned)}
							{metric.unit}
						</Span>
					</Div>
				{/if}
			{/each}
		</Div>
	</A>
	<A
		href={resolve('/build#progress-title')}
		aria-label="View progress charts"
		class={`${linkedCard} flex flex-col lg:order-4 lg:col-span-3`}
		data-testid="dashboard-progress"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-[16px] font-medium">
				<Target class="mr-1.5 inline text-teal-600 dark:text-teal-400" size={18} />Overall
			</H2><ChevronRight size={16} aria-hidden="true" />
		</Div>
		<Strong class="mt-4 text-[32px] leading-none font-bold tracking-tight tabular-nums">
			{progress?.percent === null || progress?.percent === undefined
				? '—'
				: `${number(Math.floor(progress.percent * 10) / 10)}%`}
		</Strong>
		<P class="mt-2 text-sm text-gray-600 dark:text-gray-400">
			{progress?.isPartial
				? 'Incomplete HR data'
				: progress?.percent === null || progress?.percent === undefined
					? 'No target due'
					: 'Of plan to date'}
		</P>
		{#if category}<Span
				class={`mt-3 max-w-full self-start rounded-xl border px-2 py-1 text-[13px] wrap-anywhere ${categoryColors[category.id].badge}`}
			>
				{category.label.replace('/', ' / ')}
			</Span>{/if}
	</A>

	<A
		href={resolve('/build#training-load-title')}
		aria-label="View training load history"
		class={`${linkedCard} flex flex-col lg:order-4 lg:col-span-3`}
		data-testid="dashboard-load"
	>
		<Div class="flex items-center justify-between gap-2">
			<H2 class="text-[16px] font-medium">
				<HeartPulse class="mr-1.5 inline text-rose-500" size={18} />HR load
			</H2><ChevronRight size={16} aria-hidden="true" />
		</Div>
		<Strong class="mt-4 text-[32px] leading-none font-bold tracking-tight tabular-nums">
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
		class={`${linkedCard} col-span-2 lg:order-5 lg:col-span-12`}
	>
		<Div class="flex items-center justify-between gap-3">
			<H2 class="text-[16px] font-medium">
				<BookOpen class="mr-2 inline" size={18} />Latest activity
			</H2><ChevronRight size={16} aria-hidden="true" />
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
				Log a workout or import a COROS activity in Journal.
			</P>{/each}
	</A>
</Div>
