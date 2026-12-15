<script lang="ts">
	import { Div, Span, Svg, Path, Rect, Pattern, Defs } from 'sveltewind/components';
	import { addDays, formatDate, type Week, type Entry } from '#lib/training/training.js';
	let { week, entries, today }: { week: Week; entries: Record<string, Entry>; today: string } =
		$props();
	const days = $derived.by(() => {
		const runs = Object.values(entries).filter(
			(entry) =>
				entry.kind === 'run' && !entry.isNoteOnly && entry.status === 'done' && entry.date <= today
		);
		return Array.from({ length: 7 }, (_, i) => {
			const date = addDays(week.start, i);
			const sessions = week.sessions.filter((session) => session.date === date);
			const planned = sessions
				.filter((session) => session.kind === 'run')
				.reduce((sum, session) => sum + session.miles, 0);
			const actual = sessions.length
				? runs.filter((entry) => entry.date === date).reduce((sum, entry) => sum + entry.miles, 0)
				: 0;
			return { date, planned, actual };
		});
	});
	const peak = $derived(Math.max(1, ...days.flatMap((day) => [day.actual, day.planned])));
	const height = (miles: number) => (miles / peak) * 62;
	const patternId = $props.id();
</script>

<Div class="mt-3 flex items-center gap-4 text-[12px] font-medium text-gray-300">
	<Span class="inline-flex items-center gap-1.5">
		<Span class="size-2 rounded-sm bg-yellow-400"></Span>Logged miles
	</Span>
	<Span class="inline-flex items-center gap-1.5">
		<Span
			class="size-2 rounded-sm bg-[repeating-linear-gradient(-45deg,#dedfd7_0_1px,transparent_1px_3px)]"
		></Span>Planned
	</Span>
</Div>
<Div class="mt-1.5">
	<Svg viewBox="0 0 350 66" preserveAspectRatio="none" aria-hidden="true" class="h-16 w-full">
		<Defs>
			<Pattern id={patternId} width="5" height="5" patternUnits="userSpaceOnUse">
				<Path
					d="M-1 1 1 -1 M0 5 5 0 M4 6 6 4"
					stroke="currentColor"
					stroke-width="1.6"
					class="text-gray-300"
				/>
			</Pattern>
		</Defs>
		<Path
			d="M0 3H350 M0 33H350 M0 63H350"
			stroke="currentColor"
			stroke-dasharray="2 4"
			class="text-white/20"
		/>
		{#each days as day, i (day.date)}
			{@const x = 50 * i + 10}
			{#if day.planned > 0}
				<Rect
					{x}
					width="30"
					y={64 - height(day.planned)}
					height={height(day.planned)}
					rx="4"
					fill={`url(#${patternId})`}
				/>
			{/if}
			{#if day.actual > 0}
				<Rect
					{x}
					width="30"
					y={64 - height(day.actual)}
					height={height(day.actual)}
					rx="4"
					class="fill-yellow-400"
				/>{#if day.actual > day.planned && day.planned > 0}<Rect
						{x}
						width="30"
						y={64 - height(day.planned)}
						height="2"
						class="fill-gray-950"
					/>{/if}
			{:else if !day.planned}
				<Rect {x} width="30" y="62" height="2" rx="1" class="fill-white/30" />
			{/if}
		{/each}
	</Svg>
	<Div class="mt-1 grid grid-cols-7 text-center text-xs font-medium text-gray-300">
		{#each days as day (day.date)}
			<Span
				class={day.date === today ? 'font-bold text-yellow-400' : ''}
				aria-current={day.date === today ? 'date' : undefined}
				title={`${day.actual.toFixed(1)} mi logged / ${day.planned.toFixed(1)} mi planned`}
			>
				{formatDate(day.date, { weekday: 'short' })}
				<Span class="sr-only">
					{day.actual.toFixed(1)} mi logged / {day.planned.toFixed(1)} mi planned
				</Span>
			</Span>
		{/each}
	</Div>
</Div>
