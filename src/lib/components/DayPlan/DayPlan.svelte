<script lang="ts">
	import RoutineOutline from '#lib/components/RoutineOutline/RoutineOutline.svelte';
	import WorkoutArt from '#lib/components/WorkoutArt/WorkoutArt.svelte';
	import { exerciseDose } from '#lib/training/strength.js';
	import type { StrengthSettings } from '#lib/training/strength-settings.js';
	import { sessionWorkout, routineLabel } from '#lib/training/routines.js';
	import { recordedSession } from '#lib/training/added-workouts.js';
	import { browser as isBrowser } from '$app/env';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		A,
		Article,
		Button,
		Div,
		H2,
		H3,
		Input,
		Label,
		Li,
		Ol,
		P,
		Section,
		Span,
		Strong
	} from 'sveltewind/components';
	import { ChevronLeft, ChevronRight, Check, Plus, Footprints, Play } from 'sveltewind/icons';
	import { activitySummary, type HeartRateSettings } from '#lib/training/training-load.js';
	import {
		addDays,
		dateKey,
		formatDate,
		parseDate,
		type Entry,
		type Session,
		type Week
	} from '#lib/training/training.js';

	let {
		weeks,
		strengthPreferences,
		addedWorkouts = {},
		today,
		entries,
		heartRateSettings,
		onLog,
		onGuide,
		onAddWalk,
		onRemove,
		onAddWorkout
	}: {
		weeks: Week[];
		strengthPreferences: StrengthSettings;
		addedWorkouts?: Record<string, Session>;
		today: string;
		entries: Record<string, Entry>;
		heartRateSettings?: HeartRateSettings;
		onLog: (session: Session) => void;
		onGuide: (session: Session) => void;
		onAddWalk: (date: string) => void;
		onRemove: (id: string) => void;
		onAddWorkout: (date: string) => void;
	} = $props();
	const isValidDate = (value: string | null): value is string =>
		Boolean(
			value &&
			/^\d{4}-\d{2}-\d{2}$/.test(value) &&
			Number.isFinite(parseDate(value).getTime()) &&
			dateKey(parseDate(value)) === value
		);
	const requestedDate = $derived(isBrowser ? page.url.searchParams.get('date') : null);
	const selectedDate = $derived(isValidDate(requestedDate) ? requestedDate : today);
	const sessions = $derived([
		...weeks.flatMap((week) => week.sessions).filter((session) => session.date === selectedDate),
		...Object.values(addedWorkouts).filter((session) => session.date === selectedDate),
		...Object.entries(entries)
			.filter(
				([id, entry]) =>
					entry.date === selectedDate &&
					!entry.isNoteOnly &&
					id.includes('-activity-') &&
					!addedWorkouts[id] &&
					!weeks.some((week) => week.sessions.some((session) => session.id === id))
			)
			.map(([id, entry]) => recordedSession(id, entry))
	]);
	const selectedWeek = $derived(
		weeks.find((week) => week.sessions.some((session) => session.date === selectedDate))
	);
	const dayAfterTomorrow = $derived(addDays(today, 2));
	const dayHref = (date: string) => `${resolve('/day')}?date=${date}`;
</script>

<Section aria-labelledby="day-date-title" class="mb-10">
	<Div class="mb-3 flex flex-wrap items-center justify-between gap-3">
		<Div>
			<Span class="mb-1 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
				{selectedDate === today ? 'Today' : 'Selected day'}{selectedWeek
					? ` · ${selectedWeek.phase}`
					: ''}
			</Span>
			<H2 id="day-date-title" class="text-[20px]">
				{formatDate(selectedDate, {
					weekday: 'long',
					month: 'long',
					day: 'numeric',
					year: 'numeric'
				})}
			</H2>
		</Div>
		<Div
			class="grid w-full min-w-0 grid-cols-[48px_minmax(0,1fr)_48px] items-end gap-2 sm:max-w-80"
		>
			<A
				class="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
				href={dayHref(addDays(selectedDate, -1))}
				aria-label="Previous day"
			>
				<ChevronLeft size={18} />
			</A>
			<Label>
				<Span class="sr-only">Training date</Span><Input
					class="bg-white font-medium dark:bg-gray-900"
					type="date"
					value={selectedDate}
					onchange={(event) => {
						const date = event.currentTarget.value;
						if (isValidDate(date)) void goto(resolve(`/day?date=${date}`));
					}}
				/>
			</Label>
			<A
				class="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
				href={dayHref(addDays(selectedDate, 1))}
				aria-label="Next day"
			>
				<ChevronRight size={18} />
			</A>
		</Div>
	</Div>
	<Div
		class="mb-2 grid grid-cols-3 gap-1 rounded-2xl bg-gray-200/60 p-1 dark:bg-gray-800"
		aria-label="Quick dates"
	>
		{#each [{ label: 'Today', date: today }, { label: 'Tomorrow', date: addDays(today, 1) }, { label: formatDate( dayAfterTomorrow, { weekday: 'long' } ), date: dayAfterTomorrow }] as shortcut (shortcut.label)}
			<A
				class={`inline-flex min-h-12 items-center justify-center rounded-xl text-sm font-semibold transition-colors max-[350px]:text-[13px] ${selectedDate === shortcut.date ? 'bg-yellow-400 text-gray-950 shadow-sm' : 'text-gray-600 dark:text-gray-400'}`}
				href={shortcut.label === 'Today' ? resolve('/day') : dayHref(shortcut.date)}
				aria-current={selectedDate === shortcut.date ? 'date' : undefined}
			>
				{shortcut.label}
			</A>
		{/each}
	</Div>
	<Button
		type="button"
		class="mr-4 mb-3 inline-flex items-center gap-1.5 text-sm font-semibold"
		onclick={() => onAddWorkout(selectedDate)}
	>
		<Plus size={17} />Add workout
	</Button>
	<Button
		type="button"
		class="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold"
		onclick={() => onAddWalk(selectedDate)}
	>
		<Footprints size={17} />Log walk / ruck
	</Button>
	{#if requestedDate && !isValidDate(requestedDate)}<P
			role="status"
			class="mb-6 text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
		>
			That date is invalid. Showing today instead.
		</P>{/if}
	<Div
		class="grid items-start gap-4 xl:grid-cols-2 [&_article:only-child]:col-span-full"
		data-testid="day-workouts"
	>
		{#each sessions as session (session.id)}
			{@const entry = entries[session.id]}
			{@const workout = sessionWorkout(session)}
			<Article
				class="min-w-0 rounded-[22px] bg-white p-5 wrap-anywhere ring-1 ring-gray-900/5 dark:bg-gray-900 dark:ring-white/5"
			>
				<Div class="mb-4 flex items-center justify-between gap-2">
					<Div class="min-w-0 flex-1">
						<Span class="mb-1 block text-[13px] font-semibold text-gray-600 dark:text-gray-400">
							{entry?.activityMode === 'ruck'
								? 'Ruck'
								: entry?.activityMode === 'walk'
									? 'Walk'
									: session.kind === 'strength'
										? session.routine
											? routineLabel(session.routine)
											: !session.workout
												? 'Recorded strength activity'
												: `${session.sets ?? selectedWeek?.strengthSets ?? 2} circuit rounds · ${session.strengthStyle === 'support' ? 'light support' : 'weighted strength'}`
										: session.kind === 'other'
											? 'Additional workout'
											: session.kind === 'rest'
												? 'Recovery'
												: session.kind === 'race'
													? 'Race day'
													: session.surface === 'treadmill'
														? 'Treadmill run'
														: 'Outdoor run'}
						</Span>
						<H3 class="text-xl leading-tight font-bold tracking-tight">{session.title}</H3>
						{#if session.kind === 'run' || session.kind === 'race'}<Strong
								class="mt-2 block font-display text-2xl font-normal tracking-normal"
							>
								{session.miles} mi · {session.gain.toLocaleString('en-US')} ft
							</Strong>{/if}
					</Div><WorkoutArt kind={session.kind} class="h-20 w-[31%] max-w-36 sm:h-24" />
				</Div>
				{#if entry}<P
						class="mb-3 text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
					>
						{entry.isNoteOnly
							? 'Personal note saved'
							: entry.status === 'skipped'
								? 'Skipped'
								: `Recorded: ${entry.minutes} min${session.kind === 'run' || session.kind === 'race' ? ` · ${entry.miles} mi · ${entry.gain} ft` : ''}`}
					</P>{/if}
				{#if entry && activitySummary(entry, heartRateSettings)}<P
						class="mb-3 text-[13px] text-gray-600 dark:text-gray-400"
					>
						{activitySummary(entry, heartRateSettings)}
					</P>{/if}
				<Div class="flex flex-wrap gap-2">
					{#if session.kind === 'strength' && workout}<Button
							type="button"
							class="flex grow items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 text-[13px] font-semibold text-gray-950 max-[720px]:text-[15px]"
							onclick={() => onGuide(session)}
						>
							<Play size={16} fill="currentColor" />Start guided workout
						</Button>{/if}
					{#if session.kind !== 'rest'}<Button
							type="button"
							class={`inline-flex grow items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold ${workout || entry ? 'bg-gray-100 dark:bg-gray-800' : 'bg-yellow-400 text-gray-950 hover:bg-yellow-300'}`}
							onclick={() => onLog(session)}
						>
							{#if entry?.status === 'done' && !entry.isNoteOnly}<Check size={16} />Edit workout{:else if entry?.status === 'skipped'}Edit
								skipped workout{:else}Log workout{/if}
						</Button>{/if}
					{#if addedWorkouts[session.id] && !entry}<Button
							type="button"
							class="px-3 text-sm font-medium text-gray-600 underline dark:text-gray-400"
							onclick={() => {
								if (
									window.confirm(
										'Remove ' +
											session.title +
											' from this day? Saved routines and guide progress will stay.'
									)
								)
									onRemove(session.id);
							}}
						>
							Remove from day
						</Button>{/if}
				</Div><P
					class="mt-3 text-[14px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
				>
					{session.detail}
				</P>
				{#if session.routine}<RoutineOutline routine={session.routine} />{:else if workout}
					<Ol class="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
						{#each workout.exercises as exercise, index (index)}
							<Li class="grid grid-cols-[24px_1fr] gap-2 py-3">
								<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
									{index + 1}.
								</Span>
								<Div>
									<Strong class="text-[14px] max-[720px]:text-[16px]">{exercise.name}</Strong><P
										class="mt-1 text-[14px] font-medium text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
									>
										{exerciseDose(
											exercise,
											session.workout ? strengthPreferences[session.workout]?.targets : undefined
										)} · {session.sets ?? selectedWeek?.strengthSets ?? 2} sets
									</P><P
										class="mt-1 text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
									>
										{exercise.cue}
									</P>
								</Div>
							</Li>
						{/each}
					</Ol>
				{/if}
			</Article>
		{:else}
			<Div
				class="rounded-[22px] border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-900"
			>
				<H3 class="mb-3 text-[18px]">No workouts scheduled for this date</H3><P
					class="text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
				>
					Your plan runs from {formatDate(weeks[0]?.sessions[0]?.date ?? today)} through {formatDate(
						weeks.at(-1)?.sessions.at(-1)?.date ?? today
					)}. You can add a workout on this date, choose another date, or <A
						class="underline"
						href={resolve('/settings/training')}
					>
						adjust your plan settings
					</A>.
				</P>
			</Div>
		{/each}
	</Div>
</Section>
