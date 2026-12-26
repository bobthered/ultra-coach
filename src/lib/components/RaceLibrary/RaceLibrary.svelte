<script lang="ts">
	import {
		A,
		Button,
		Div,
		H1,
		H2,
		H3,
		P,
		Section,
		Span,
		Details,
		Summary
	} from 'sveltewind/components';
	import { Plus, Flag, Copy } from 'sveltewind/icons';
	import { resolve } from '$app/paths';
	import { raceList, intersects } from '#lib/training/races.js';
	import { formatDate, recordedTotals, type TrainingData } from '#lib/training/training.js';
	let {
		data,
		today,
		onSelect
	}: { data: TrainingData; today: string; onSelect: (id: string) => void } = $props();
	const races = $derived(raceList(data));
	const date = (day: string) =>
		formatDate(day, { month: 'short', day: 'numeric', year: 'numeric' });
	const primary =
		'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 font-semibold text-gray-950';
	const secondary =
		'inline-flex min-h-12 items-center gap-2 rounded-full bg-gray-100 px-4 text-sm font-semibold dark:bg-gray-800';
</script>

<Section class="max-w-4xl space-y-5">
	<Div class="flex flex-wrap items-center justify-between gap-2">
		<H1 class="font-display text-4xl uppercase">My races</H1><A
			href={resolve('/settings/setup?new=1')}
			class={primary}
		>
			<Plus size={17} />Add race
		</A>
	</Div>
	<P class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
		Choose a race to view its plan and progress. The journal is shared. Overlapping plans use the
		same logged work, so follow one schedule at a time.
	</P>
	{#each ['Upcoming', 'Past races'] as group (group)}
		{@const list = races.filter((r) => r.profile.raceDate < today === (group === 'Past races'))}
		{#if list.length}
			<H2 class="text-lg font-bold">{group}</H2>
			<Div class="grid items-start gap-4 md:grid-cols-2">
				{#each group === 'Upcoming' ? list : list.toReversed() as race (race.id)}
					{@const profile = race.profile}
					{@const isCurrent = race.id === (data.raceId ?? 'original')}
					{@const logs = Object.entries(data.entries)
						.filter(
							([, e]) =>
								e.date >= profile.startDate && e.date <= profile.raceDate && e.date <= today
						)
						.sort(([, a], [, b]) => b.date.localeCompare(a.date))}
					{@const completed = logs
						.filter(([, e]) => e.status === 'done' && !e.isNoteOnly)
						.map(([, e]) => e)}
					{@const totals = recordedTotals(completed)}
					<Section
						class={'min-w-0 space-y-3 rounded-[24px] bg-white p-5 dark:bg-gray-900 ' +
							(isCurrent ? 'ring-2 ring-yellow-400' : '')}
					>
						<Div class="flex flex-wrap items-center gap-2 text-sm font-semibold">
							<Flag size={17} />{date(profile.raceDate)}
							{#if isCurrent}<Span
									class="rounded-full bg-yellow-400 px-2 py-1 text-xs text-gray-950"
								>
									Selected
								</Span>{/if}
						</Div>
						<H3 class="font-display text-2xl wrap-anywhere uppercase">
							{profile.raceName || 'Goal race'}
						</H3>
						<P>{profile.raceMiles} mi · {profile.raceGain.toLocaleString()} ft</P>
						<P class="text-sm text-gray-600 dark:text-gray-400">
							Training from {date(profile.startDate)}{races.some(
								(r) => r.id !== race.id && intersects(profile, r.profile)
							)
								? ' · Overlapping plan'
								: ''}
						</P>
						<Details class="border-y border-gray-200 py-2 dark:border-gray-700">
							<Summary class="cursor-pointer py-2 text-sm font-semibold">
								Training history · {completed.length}
								{completed.length === 1 ? 'workout' : 'workouts'}
							</Summary>
							<P class="mb-2 text-sm">
								{totals.miles.toFixed(1)} mi · {totals.gain.toLocaleString()} ft · {completed.filter(
									(e) => e.kind === 'strength'
								).length} strength sessions
							</P>
							{#each logs as [id, entry] (id)}
								<A
									href={resolve(`/journal?date=${entry.date}`)}
									class="block border-t border-gray-100 py-3 text-sm wrap-anywhere dark:border-gray-800"
								>
									{date(entry.date)} · {entry.title} · {entry.isNoteOnly
										? 'Note'
										: entry.status === 'skipped'
											? 'Skipped'
											: entry.minutes + ' min'}
								</A>
							{/each}
						</Details>
						<Div class="flex flex-wrap gap-2">
							{#if isCurrent}
								<A class={primary} href={resolve('/build')}>View plan</A>
								<A class={secondary} href={resolve('/settings/setup')}>Edit</A>
							{:else}<Button class={primary} onclick={() => onSelect(race.id)}>
									Select race
								</Button>{/if}
							<A class={secondary} href={resolve(`/settings/setup?template=${race.id}`)}>
								<Copy size={16} />Duplicate
							</A>
						</Div>
					</Section>
				{/each}
			</Div>
		{/if}
	{/each}
</Section>
