<script lang="ts">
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
	import { ChevronLeft, ChevronRight, Check } from 'sveltewind/icons';
	import { activitySummary, type HeartRateSettings } from '#lib/training/training-load.js';
	import {
		addDays,
		dateKey,
		formatDate,
		parseDate,
		strengthWorkouts,
		type Entry,
		type Session,
		type Week
	} from '#lib/training/training.js';

	let {
		weeks,
		today,
		entries,
		heartRateSettings,
		onLog,
		onGuide,
		onAddWalk,
		onAddWorkout
	}: {
		weeks: Week[];
		today: string;
		entries: Record<string, Entry>;
		heartRateSettings?: HeartRateSettings;
		onLog: (session: Session) => void;
		onGuide: (session: Session) => void;
		onAddWalk: (date: string) => void;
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
		...Object.entries(entries)
			.filter(
				([id, entry]) =>
					entry.date === selectedDate &&
					!entry.isNoteOnly &&
					id.includes('-activity-') &&
					!weeks.some((week) => week.sessions.some((session) => session.id === id))
			)
			.map(([id, entry]): Session => ({
				id,
				date: entry.date,
				title: entry.title,
				kind: entry.kind,
				miles: entry.miles,
				gain: entry.gain,
				detail: entry.importedActivity
					? 'Additional recorded FIT activity.'
					: 'Additional workout.',
				surface: entry.surface
			}))
	]);
	const selectedWeek = $derived(
		weeks.find((week) => week.sessions.some((session) => session.date === selectedDate))
	);
	const dayAfterTomorrow = $derived(addDays(today, 2));
	const dayHref = (date: string) => `${resolve('/day')}?date=${date}`;
</script>

<Section aria-labelledby="day-date-title" class="mb-10">
	<Div
		class="mb-6 flex flex-wrap items-end justify-between gap-5 border-b border-gray-200 pb-6 dark:border-gray-700"
	>
		<Div>
			<Span class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
				{selectedDate === today ? 'Today' : 'Selected day'}{selectedWeek
					? ` · ${selectedWeek.phase}`
					: ''}
			</Span>
			<H2 id="day-date-title" class="text-[22px]">
				{formatDate(selectedDate, {
					weekday: 'long',
					month: 'long',
					day: 'numeric',
					year: 'numeric'
				})}
			</H2>
		</Div>
		<Div class="grid w-full max-w-80 min-w-0 grid-cols-[48px_minmax(0,1fr)_48px] items-end gap-2">
			<A
				class="inline-flex min-h-12 min-w-12 items-center justify-center rounded-md border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
				href={dayHref(addDays(selectedDate, -1))}
				aria-label="Previous day"
			>
				<ChevronLeft size={18} />
			</A>
			<Label>
				Training date<Input
					type="date"
					value={selectedDate}
					onchange={(event) => {
						const date = event.currentTarget.value;
						if (isValidDate(date)) void goto(resolve(`/day?date=${date}`));
					}}
				/>
			</Label>
			<A
				class="inline-flex min-h-12 min-w-12 items-center justify-center rounded-md border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
				href={dayHref(addDays(selectedDate, 1))}
				aria-label="Next day"
			>
				<ChevronRight size={18} />
			</A>
		</Div>
	</Div>
	<Div class="mb-6 flex flex-wrap gap-2" aria-label="Quick dates">
		{#each [{ label: 'Today', date: today }, { label: 'Tomorrow', date: addDays(today, 1) }, { label: formatDate( dayAfterTomorrow, { weekday: 'long' } ), date: dayAfterTomorrow }] as shortcut (shortcut.label)}
			<A
				class={`inline-flex min-h-12 items-center rounded-md border px-4 text-[13px] max-[720px]:text-[15px] ${selectedDate === shortcut.date ? 'border-yellow-400 bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300' : 'border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400'}`}
				href={shortcut.label === 'Today' ? resolve('/day') : dayHref(shortcut.date)}
				aria-current={selectedDate === shortcut.date ? 'date' : undefined}
			>
				{shortcut.label}
			</A>
		{/each}
	</Div>
	<Button
		type="button"
		class="mr-3 mb-6 rounded-md bg-yellow-400 px-4 text-[14px] text-gray-950"
		onclick={() => onAddWorkout(selectedDate)}
	>
		Add workout
	</Button>
	<Button
		type="button"
		class="mb-6 rounded-md border border-gray-200 px-4 text-[14px] dark:border-gray-700"
		onclick={() => onAddWalk(selectedDate)}
	>
		Log walk / ruck
	</Button>
	{#if requestedDate && !isValidDate(requestedDate)}<P
			role="status"
			class="mb-6 text-[13px] text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
		>
			That date is invalid. Showing today instead.
		</P>{/if}
	<Div class="space-y-5" data-testid="day-workouts">
		{#each sessions as session (session.id)}
			{@const entry = entries[session.id]}
			{@const workout = strengthWorkouts.find((item) => item.id === session.workout)}
			<Article
				class="rounded-lg border border-gray-200 bg-white p-6 max-[480px]:p-5 dark:border-gray-700 dark:bg-gray-900"
			>
				<Div class="mb-4 flex flex-wrap items-start justify-between gap-4">
					<Div>
						<Span
							class="mb-2 block text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
						>
							{entry?.activityMode === 'ruck'
								? 'Ruck'
								: entry?.activityMode === 'walk'
									? 'Walk'
									: session.kind === 'strength'
										? !session.workout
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
						<H3 class="text-[18px]">{session.title}</H3>
					</Div>
					{#if session.kind === 'run' || session.kind === 'race'}<Strong
							class="text-[18px] font-medium tabular-nums"
						>
							{session.miles} mi · {session.gain.toLocaleString('en-US')} ft
						</Strong>{/if}
				</Div>
				<P
					class="mb-4 text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
				>
					{session.detail}
				</P>
				{#if workout}
					<Ol class="mb-5 space-y-4 border-t border-gray-200 pt-5 dark:border-gray-700">
						{#each workout.exercises as exercise, index (exercise.name)}
							<Li class="grid grid-cols-[24px_1fr] gap-3">
								<Span class="text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400">
									{index + 1}.
								</Span>
								<Div>
									<Strong class="text-[14px] max-[720px]:text-[16px]">{exercise.name}</Strong><P
										class="mt-1 text-[13px] text-yellow-900 max-[720px]:text-[15px] dark:text-yellow-300"
									>
										{exercise.dose} · {session.sets ?? selectedWeek?.strengthSets ?? 2} sets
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
				{#if session.kind === 'strength' && session.workout}<Button
						type="button"
						class="mr-3 mb-3 rounded-md bg-yellow-400 px-4 text-[13px] font-medium text-gray-950 max-[720px]:text-[15px]"
						onclick={() => onGuide(session)}
					>
						Start guided workout
					</Button>{/if}
				{#if session.kind !== 'rest'}<Button
						type="button"
						class="inline-flex items-center gap-2 rounded-md bg-yellow-400 px-4 py-2 text-[13px] font-medium text-gray-950 hover:bg-yellow-300 max-[720px]:text-[15px]"
						onclick={() => onLog(session)}
					>
						{#if entry?.status === 'done' && !entry.isNoteOnly}<Check size={16} />Edit workout{:else if entry?.status === 'skipped'}Edit
							skipped workout{:else}Log workout{/if}
					</Button>{/if}
			</Article>
		{:else}
			<Div
				class="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-900"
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
