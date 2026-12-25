<script lang="ts">
	import RoutineOutline from '#lib/components/RoutineOutline/RoutineOutline.svelte';
	import { Button, Div, H2, H3, Li, Ol, P, Span } from 'sveltewind/components';
	import { X } from 'sveltewind/icons';
	import { exerciseDose, type ExerciseTargets } from '#lib/training/strength.js';
	import { isRoundEmom, sessionWorkout } from '#lib/training/routines.js';
	import { type Session } from '#lib/training/training.js';
	let {
		session,
		rounds,
		targets,
		onClose,
		onStart
	}: {
		session: Session;
		rounds: number;
		targets?: ExerciseTargets;
		onClose: () => void;
		onStart: () => void;
	} = $props();
	const workout = $derived(sessionWorkout(session));
</script>

<Div
	class="sticky top-0 z-10 mb-5 flex items-start justify-between gap-4 bg-white pb-3 dark:bg-gray-900"
>
	<Div>
		<Span class="text-[14px] text-gray-600 dark:text-gray-400">
			{rounds}
			{session.routine?.format === 'emom' ? 'EMOM' : 'circuit'} rounds
		</Span><H2 id="exercise-preview-title" class="mt-2 text-[22px]">
			{session.title}
		</H2>
	</Div>
	<Button
		type="button"
		aria-label="Close exercise preview"
		class="flex min-w-12 items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700"
		onclick={onClose}
	>
		<X size={20} />
	</Button>
</Div>
<P class="mb-5 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
	{#if isRoundEmom(session.routine)}Complete every movement within one minute. Rest for the
		remainder.{:else if session.routine?.format === 'emom'}Start each movement or side on the
		minute. Rest for the remainder.{:else}Complete each movement, including both sides where shown,
		then repeat the circuit.{/if}
</P>
{#if session.routine}<RoutineOutline routine={session.routine} />{:else}<Ol
		class="divide-y divide-gray-200 dark:divide-gray-700"
	>
		{#each workout?.exercises ?? [] as exercise, i (i)}<Li class="py-4">
				<H3 class="text-[17px]">{exercise.name}</H3><P
					class="mt-1 text-[15px] font-medium text-yellow-900 dark:text-yellow-300"
				>
					{exerciseDose(exercise, targets)}
				</P><P class="mt-2 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
					{exercise.cue}
				</P>
			</Li>{/each}
	</Ol>{/if}
<Button
	type="button"
	class="mt-5 rounded-xl bg-yellow-400 px-4 text-[16px] font-semibold text-gray-950"
	onclick={onStart}
>
	Start guided workout
</Button>
