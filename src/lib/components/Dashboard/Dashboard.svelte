<script lang="ts">
	import { planProgress } from '#lib/training/progress.js';
	import TrainingLoad from '#lib/components/TrainingLoad/TrainingLoad.svelte';
	import {
		A,
		Article,
		Button,
		Div,
		H2,
		H3,
		P,
		Progress,
		Section,
		Span,
		Strong
	} from 'sveltewind/components';
	import { ArrowRight, Check } from 'sveltewind/icons';
	import ProgressChart from '#lib/components/ProgressChart/ProgressChart.svelte';
	import { resolve } from '$app/paths';
	import {
		activitySummary,
		type HeartRateSettings,
		type TrainingLoadGoals
	} from '#lib/training/training-load.js';
	import {
		addDays,
		daysBetween,
		formatDate,
		recordedTotals,
		type Entry,
		type Profile,
		type Session,
		type Week
	} from '#lib/training/training.js';
	let {
		profile,
		weeks,
		entries,
		heartRateSettings,
		trainingLoadGoals,
		onLoadGoalsChange,
		today,
		onLog,
		onGuide
	}: {
		profile: Profile;
		weeks: Week[];
		entries: Record<string, Entry>;
		heartRateSettings?: HeartRateSettings;
		trainingLoadGoals?: TrainingLoadGoals;
		onLoadGoalsChange: (goals: TrainingLoadGoals) => void;
		today: string;
		onLog: (session: Session) => void;
		onGuide: (session: Session) => void;
	} = $props();
	const currentWeek = $derived(
		weeks.find((week) => today >= week.start && today <= addDays(week.start, 6))
	);
	const todaySessions = $derived(
		weeks.flatMap((week) => week.sessions).filter((session) => session.date === today)
	);
	const completed = $derived(
		Object.values(entries).filter((entry) => entry.status === 'done' && !entry.isNoteOnly)
	);
	const weeklyEntries = $derived(
		currentWeek
			? completed.filter(
					(entry) => entry.date >= currentWeek.start && entry.date <= addDays(currentWeek.start, 6)
				)
			: []
	);
	const totals = $derived(recordedTotals(weeklyEntries));
	const lifts = $derived(weeklyEntries.filter((entry) => entry.kind === 'strength').length);
	const weeklyHr = $derived(
		currentWeek ? planProgress([currentWeek], entries, today, 'load', heartRateSettings)[0] : null
	);
	const plannedLifts = $derived(
		currentWeek?.sessions.filter((session) => session.kind === 'strength').length ?? 0
	);
	const recent = $derived(
		Object.entries(entries)
			.sort(([, a], [, b]) => b.date.localeCompare(a.date))
			.slice(0, 4)
	);
	const daysLeft = $derived(daysBetween(today, profile.raceDate));
	const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
</script>

<Div class="grid grid-cols-[minmax(0,1fr)_300px] gap-10 max-[1200px]:grid-cols-1">
	<Div>
		<Section aria-labelledby="dashboard-today" class="mb-10">
			<Div
				class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4 dark:border-gray-700"
			>
				<Div>
					<Span
						class="mb-1 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
					>
						{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
					</Span><H2 id="dashboard-today">Today’s training</H2>
				</Div>
				<A
					href={resolve('/day')}
					class="inline-flex min-h-12 items-center gap-2 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
				>
					Open Day <ArrowRight size={16} />
				</A>
			</Div>
			{#each todaySessions as session (session.id)}
				{@const entry = entries[session.id]}
				<Article class="border-b border-gray-200 py-5 first:pt-0 dark:border-gray-700">
					<Div class="flex flex-wrap items-start justify-between gap-4">
						<Div>
							<Span
								class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
							>
								{session.kind === 'strength'
									? 'Kettlebell strength'
									: session.kind === 'rest'
										? 'Recovery'
										: session.kind === 'race'
											? 'Race day'
											: session.surface === 'treadmill'
												? 'Treadmill'
												: 'Run / hike'}
							</Span><H3 class="text-[17px]">{session.title}</H3>
						</Div><Strong class="font-medium tabular-nums">
							{session.kind === 'strength'
								? `${session.sets ?? 2} circuit rounds`
								: session.kind === 'rest'
									? ''
									: `${session.miles} mi · ${number(session.gain)} ft`}
						</Strong>
					</Div>
					<P
						class="mt-3 max-w-160 text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
					>
						{session.kind === 'strength'
							? 'Open Day for the exercise list and movement cues.'
							: session.kind === 'rest'
								? session.detail
								: session.surface === 'treadmill'
									? 'Follow today’s effort and incline guidance. Record the miles and climbing you actually complete.'
									: 'Keep the prescribed effort; the Day view has the full session details.'}
					</P>
					{#if session.kind === 'strength'}<Button
							type="button"
							class="mt-4 rounded-md border border-gray-200 px-4 text-[13px] font-medium max-[720px]:text-[15px] dark:border-gray-700"
							onclick={() => onGuide(session)}
						>
							Start guided workout
						</Button>{/if}
					{#if session.kind !== 'rest'}<Div class="mt-4 flex flex-wrap items-center gap-4">
							<Button
								type="button"
								class="inline-flex items-center gap-2 rounded-md bg-yellow-400 px-4 py-2 text-[13px] font-medium text-gray-950 hover:bg-yellow-300 max-[720px]:text-[15px]"
								onclick={() => onLog(session)}
							>
								{#if entry?.status === 'done' && !entry.isNoteOnly}<Check size={16} />Edit workout{:else if entry?.status === 'skipped'}Edit
									skipped workout{:else}Log workout{/if}
							</Button>{#if entry?.status === 'done' && !entry.isNoteOnly}<Span
									class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
								>
									{session.kind === 'run' || session.kind === 'race'
										? `${number(entry.miles)} mi logged`
										: `${entry.minutes} min recorded`}
								</Span>{/if}
						</Div>{/if}
				</Article>
			{:else}<P class="py-4 text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400">
					No training is scheduled for today. <A class="underline" href={resolve('/day')}>
						Browse dates
					</A> or <A class="underline" href={resolve('/settings/training')}>
						update your race plan
					</A>.
				</P>{/each}
		</Section>
		<Section aria-labelledby="dashboard-week" class="mb-10">
			<Div class="mb-5 flex items-center justify-between gap-3">
				<H2 id="dashboard-week">This week at a glance</H2><A
					class="inline-flex min-h-12 items-center gap-2 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
					href={resolve('/week')}
				>
					View week <ArrowRight size={16} />
				</A>
			</Div>
			<Div
				class="dashboard-week grid grid-cols-2 gap-5 border-y border-gray-200 py-6 max-[480px]:grid-cols-1 min-[1000px]:grid-cols-4 dark:border-gray-700"
			>
				<Div>
					<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
						Distance recorded
					</Span><P class="mt-2 text-[27px] font-medium tabular-nums">
						{number(totals.miles)}
						<Span
							class="text-[13px] font-normal text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
						>
							/ {number(currentWeek?.miles ?? 0)} mi
						</Span>
					</P><Progress
						value={totals.miles}
						max={Math.max(1, currentWeek?.miles ?? 0)}
						aria-label="Weekly running progress"
					/>
				</Div>
				<Div>
					<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
						Climbing recorded
					</Span><P class="mt-2 text-[27px] font-medium tabular-nums">
						{number(totals.gain)}
						<Span
							class="text-[13px] font-normal text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
						>
							/ {number(currentWeek?.gain ?? 0)} ft
						</Span>
					</P>
				</Div>
				<Div>
					<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
						Strength recorded
					</Span><P class="mt-2 text-[27px] font-medium tabular-nums">
						{lifts}
						<Span
							class="text-[13px] font-normal text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
						>
							/ {plannedLifts} sessions
						</Span>
					</P>
				</Div><Div>
					<Span class="text-[13px] text-gray-600 dark:text-gray-400">Training load recorded</Span><P
						class="mt-2 text-[27px] font-medium tabular-nums"
					>
						{weeklyHr?.actual === null || weeklyHr?.actual === undefined
							? '-'
							: number(weeklyHr.actual)}<Span
							class="text-[13px] font-normal text-gray-600 dark:text-gray-400"
						>
							/ {number(currentWeek?.plannedLoad ?? 0)} TRIMP
						</Span>
					</P>{#if weeklyHr?.isPartial}<P class="text-[13px] text-gray-600 dark:text-gray-400">
							Partial HR data
						</P>{/if}
				</Div>
			</Div>
		</Section>
		<TrainingLoad
			{weeks}
			{entries}
			{today}
			settings={heartRateSettings}
			goals={trainingLoadGoals}
			onGoalsChange={onLoadGoalsChange}
		/>
		<ProgressChart {weeks} {entries} {today} settings={heartRateSettings} />
		<Section aria-labelledby="dashboard-recent">
			<Div class="mb-4 flex items-center justify-between gap-3">
				<H2 id="dashboard-recent">Recent training</H2><A
					class="inline-flex min-h-12 items-center gap-2 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
					href={resolve('/journal')}
				>
					Journal <ArrowRight size={16} />
				</A>
			</Div>{#each recent as [id, entry] (id)}<Article
					class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 py-4 dark:border-gray-700"
				>
					<Div>
						<P class="text-[13px] font-medium max-[720px]:text-[15px]">{entry.title}</P><Span
							class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
						>
							{formatDate(entry.date)} · {entry.isNoteOnly
								? 'Personal note'
								: entry.status === 'skipped'
									? 'Skipped'
									: `${entry.minutes} min`}
						</Span>
					</Div><Span class="text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400">
						{!entry.isNoteOnly &&
						entry.status === 'done' &&
						(entry.kind === 'run' || entry.kind === 'race')
							? `${number(entry.miles)} mi · ${number(entry.gain)} ft`
							: ''}
					</Span>{#if activitySummary(entry, heartRateSettings)}<P
							class="w-full text-[13px] text-gray-600 dark:text-gray-400"
						>
							{activitySummary(entry, heartRateSettings)}
						</P>{/if}
				</Article>{:else}<P
					class="text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
				>
					Your completed and skipped sessions will appear here after you log them.
				</P>{/each}
		</Section>
	</Div>
	<Section
		aria-labelledby="dashboard-goal"
		class="self-start border-t-[3px] border-yellow-400 bg-yellow-50 p-6 dark:bg-yellow-950"
	>
		<Span
			class="mb-2 block text-[12px] text-yellow-900 max-[720px]:text-[14px] dark:text-yellow-300"
		>
			Your race
		</Span><H2 id="dashboard-goal" class="text-[22px]">
			{profile.raceName || 'Goal race'}
		</H2><P class="mt-5 text-[36px] font-medium tabular-nums">
			{profile.raceMiles}
			<Span class="text-[15px] font-normal">mi</Span>
		</P><P class="mt-1 text-[13px] max-[720px]:text-[15px]">
			{number(profile.raceGain)} ft of climbing
		</P><P class="mt-5 text-[13px] max-[720px]:text-[15px]">
			{formatDate(profile.raceDate, { month: 'long', day: 'numeric', year: 'numeric' })}
		</P><P class="mt-1 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300">
			{daysLeft > 0 ? `${daysLeft} days to go` : daysLeft === 0 ? 'Race day' : 'Race date passed'}
		</P>{#if currentWeek}<P
				class="mt-6 border-t border-yellow-400 pt-5 text-[13px] leading-relaxed max-[720px]:text-[15px]"
			>
				<Strong>{currentWeek.phase}</Strong> · {currentWeek.focus}
			</P>{/if}<A
			class="mt-6 flex min-h-12 items-center justify-between gap-3 text-[13px] font-medium max-[720px]:text-[15px]"
			href={resolve('/build')}
		>
			See the full build <ArrowRight size={16} />
		</A><A
			class="flex min-h-12 items-center justify-between gap-3 text-[13px] max-[720px]:text-[15px]"
			href={resolve('/strength')}
		>
			Kettlebell workouts <ArrowRight size={16} />
		</A>
	</Section>
</Div>
