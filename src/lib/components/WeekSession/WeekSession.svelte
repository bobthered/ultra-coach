<script lang="ts">
	import { Button, Details, Div, H3, P, Span, Strong, Summary } from 'sveltewind/components';
	import { Check } from 'sveltewind/icons';
	import { strengthWorkouts, type Entry, type Session } from '#lib/training/training.js';
	let {
		session,
		entry,
		rounds,
		onLog,
		onGuide,
		onPreview
	}: {
		session: Session;
		entry?: Entry;
		rounds: number;
		onLog: (session: Session) => void;
		onGuide: (session: Session) => void;
		onPreview: (session: Session) => void;
	} = $props();

	const shortDescription = $derived(
		session.kind === 'strength'
			? (session.routine?.name ??
					strengthWorkouts.find((workout) => workout.id === session.workout)?.name ??
					'Kettlebell circuit')
			: session.kind === 'race'
				? 'Use your rehearsed pacing, gear, and fueling.'
				: session.kind === 'rest'
					? 'Recovery and comfortable mobility.'
					: session.title.includes('Uphill')
						? 'Warm up, then controlled uphill efforts.'
						: session.title.includes('Long')
							? 'Easy run–hike; practice fueling.'
							: session.title.includes('recovery') || session.title.includes('shakeout')
								? 'Short, easy effort. Finish fresh.'
								: 'Comfortable aerobic effort; hike steep grades.'
	);
</script>

<Div
	class={`session ${session.kind === 'rest' ? 'rest-session' : ''} flex flex-wrap justify-between gap-2 [&_+_.session]:mt-6 [&_+_.session]:border-t [&_+_.session]:border-dashed [&_+_.session]:border-gray-200 [&_+_.session]:pt-5 dark:[&_+_.session]:border-gray-700`}
>
	<Div class="session-main min-w-0 flex-1 basis-full min-[721px]:basis-52">
		<Div class="session-title flex items-center gap-2">
			<Span
				class={`session-mark ${session.kind} h-1.5 w-1.5 shrink-0 ${session.kind === 'strength' ? 'rounded-[1px] bg-yellow-900 dark:bg-yellow-300' : session.kind === 'rest' ? 'rounded-full border border-gray-600 dark:border-gray-400' : session.kind === 'race' ? 'rounded-full bg-yellow-400' : 'rounded-full bg-gray-500 dark:bg-gray-400'}`}
			/>
			<H3
				class={`text-[16px] leading-snug ${session.kind === 'rest' ? 'font-normal' : 'font-semibold'}`}
			>
				{session.title}
			</H3>
		</Div>
		<Div
			class="session-metrics mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] tabular-nums"
		>
			{#if session.kind === 'run' || session.kind === 'race'}<Strong>
					{session.miles} mi
				</Strong><Span>{session.gain.toLocaleString('en-US')} ft gain</Span><Span>
					{session.kind === 'race'
						? 'Race effort'
						: session.title.includes('Uphill')
							? 'Uphill intervals'
							: 'Easy aerobic'}
				</Span>
			{:else if session.kind === 'strength'}<Strong>
					{rounds}
					{session.routine?.format === 'emom' ? 'EMOM' : 'circuit'} rounds
				</Strong><Span>
					{session.strengthStyle === 'support' ? 'Light support' : '2–3 reps in reserve'}
				</Span>{/if}{#if session.plannedLoad !== undefined && session.plannedLoad > 0}<Span>
					{session.plannedLoad.toLocaleString('en-US')} TRIMP target
				</Span>{/if}
		</Div>
		<Details
			class="session-details mt-1 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400"
		>
			<Summary
				class="min-h-12 cursor-pointer py-2 marker:text-yellow-900 dark:marker:text-yellow-300"
			>
				<Span>{shortDescription}</Span><Span class="ml-2 text-[14px] font-semibold">Details</Span>
			</Summary>
			<P class="session-full-details mt-2 border-l-2 border-yellow-400 pl-3">{session.detail}</P>
		</Details>
	</Div>
	<Div
		class="session-action flex w-full flex-wrap items-center gap-2 min-[721px]:w-auto min-[721px]:max-w-52 min-[721px]:justify-end max-[720px]:[&_button]:grow max-[720px]:[&_button]:justify-center"
	>
		{#if session.kind === 'strength' && (session.workout || session.routine)}<Button
				type="button"
				class="rounded-xl bg-gray-100 px-3 text-[14px] font-medium dark:border-gray-700 dark:bg-gray-800"
				onclick={() => onPreview(session)}
			>
				View exercises
			</Button><Button
				type="button"
				class="rounded-xl bg-yellow-400 px-3 text-[15px] font-semibold text-gray-950"
				onclick={() => onGuide(session)}
			>
				Start guide
			</Button>{/if}
		{#if session.kind !== 'rest'}<Button
				type="button"
				class={`log-button inline-flex items-center gap-2 rounded-xl border px-3 text-[15px] ${entry?.status === 'done' ? 'is-done border-yellow-900 bg-yellow-50 dark:border-yellow-300 dark:bg-yellow-950' : 'border-transparent bg-gray-100 font-semibold dark:bg-gray-800'}`}
				onclick={() => onLog(session)}
			>
				{#if entry?.isNoteOnly}Edit notes{:else if entry?.status === 'done'}<Check
						size={16}
					/>Logged{:else if entry?.status === 'skipped'}Skipped · edit{:else}Log workout{/if}
			</Button>{/if}
	</Div>
</Div>
