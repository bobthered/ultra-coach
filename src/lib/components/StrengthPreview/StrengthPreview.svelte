<script lang="ts">
	import { Button, Div, H2, H3, Li, Ol, P, Span } from 'sveltewind/components';
	import { X } from 'sveltewind/icons';
	import { strengthWorkouts, type Session } from '#lib/training/training.js';
	let {
		session,
		rounds,
		onClose,
		onStart
	}: { session: Session; rounds: number; onClose: () => void; onStart: () => void } = $props();
	const workout = $derived(strengthWorkouts.find((item) => item.id === session.workout));
</script>

<Div
	class="sticky top-0 z-10 mb-5 flex items-start justify-between gap-4 bg-white pb-3 dark:bg-gray-900"
>
	<Div>
		<Span class="text-[14px] text-gray-600 dark:text-gray-400">{rounds} circuit rounds</Span><H2
			id="exercise-preview-title"
			class="mt-2 text-[22px]"
		>
			{session.title}
		</H2>
	</Div>
	<Button
		type="button"
		aria-label="Close exercise preview"
		class="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-gray-200 dark:border-gray-700"
		onclick={onClose}
	>
		<X size={20} />
	</Button>
</Div>
<P class="mb-5 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
	Complete each movement, including both sides where shown, then repeat the circuit.
</P>
<Ol class="divide-y divide-gray-200 dark:divide-gray-700">
	{#each workout?.exercises ?? [] as exercise (exercise.name)}<Li class="py-4">
			<H3 class="text-[17px]">{exercise.name}</H3><P
				class="mt-1 text-[15px] font-medium text-yellow-900 dark:text-yellow-300"
			>
				{exercise.dose}
			</P><P class="mt-2 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
				{exercise.cue}
			</P>
		</Li>{/each}
</Ol>
<Button
	type="button"
	class="mt-5 min-h-12 rounded-md bg-yellow-400 px-4 text-[16px] font-medium text-gray-950"
	onclick={onStart}
>
	Start guided workout
</Button>
