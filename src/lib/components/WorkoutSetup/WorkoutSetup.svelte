<script lang="ts">
	import { Button, Div, Form, H3, Input, Label, Li, Ol, P } from 'sveltewind/components';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import { strengthWorkouts } from '#lib/training/strength.js';
	import type { GuidedDraft } from '#lib/training/guided.js';
	let {
		draft,
		onChange,
		onBegin
	}: { draft: GuidedDraft; onChange: (draft: GuidedDraft) => void; onBegin: () => void } = $props();
	const workout = $derived(strengthWorkouts.find((item) => item.id === draft.session.workout));
	const changeRest = (field: 'restSeconds' | 'exerciseRestSeconds', input: HTMLInputElement) => {
		if (input.validity.valid && input.value !== '')
			onChange({ ...draft, [field]: Number(input.value) });
	};
</script>

<Form
	onsubmit={(event) => {
		event.preventDefault();
		onBegin();
	}}
>
	<H3 class="mb-3 text-[20px]">Prepare workout</H3>
	<P class="mb-5 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
		Review the circuit and adjust your sets, weights, and recovery before starting. Complete every
		exercise in a round, then repeat.
	</P>
	<Div class="mb-6 grid grid-cols-2 gap-4 max-[480px]:grid-cols-1">
		<Label>
			Sets / circuit rounds<Input
				type="number"
				min="1"
				max="10"
				step="1"
				required
				value={draft.session.sets ?? 2}
				onchange={(event) => {
					const input = event.currentTarget;
					if (input.validity.valid && input.value !== '') {
						const sets = Number(input.value);
						onChange({ ...draft, session: { ...draft.session, sets }, roundsOverride: sets });
					}
				}}
			/>
		</Label>
		<Label>
			Rest between exercises · seconds<Input
				type="number"
				min="0"
				max="600"
				step="1"
				required
				value={draft.exerciseRestSeconds ?? draft.restSeconds}
				onchange={(event) => changeRest('exerciseRestSeconds', event.currentTarget)}
			/>
		</Label>
		<Label>
			Rest between sets / rounds · seconds<Input
				type="number"
				min="0"
				max="600"
				step="1"
				required
				value={draft.restSeconds}
				onchange={(event) => changeRest('restSeconds', event.currentTarget)}
			/>
		</Label>
	</Div>
	<H3 class="mb-2 text-[18px]">Circuit exercises</H3>
	<Ol class="mb-5 divide-y divide-gray-200 dark:divide-gray-700">
		{#each workout?.exercises ?? [] as exercise (exercise.name)}<Li class="py-4">
				<H3 class="text-[16px]">{exercise.name}</H3><P
					class="mt-1 mb-3 text-[14px] text-gray-600 dark:text-gray-400"
				>
					{exercise.dose}
				</P>
				<WeightControl
					label={`${exercise.name} weight`}
					unit={draft.weightUnit ?? 'lb'}
					value={draft.weights?.[exercise.name]}
					onChange={(value: number | undefined) => {
						const weights = { ...draft.weights };
						if (value === undefined) delete weights[exercise.name];
						else weights[exercise.name] = value;
						onChange({ ...draft, weights, weightUnit: draft.weightUnit ?? 'lb' });
					}}
				/>
			</Li>{/each}
	</Ol>
	<Div
		class="sticky bottom-0 border-t border-gray-200 bg-white pt-4 pb-2 dark:border-gray-700 dark:bg-gray-900"
	>
		<Button
			type="submit"
			class="min-h-12 w-full rounded-md bg-yellow-400 px-5 text-[16px] font-medium text-gray-950"
		>
			Begin Workout
		</Button><P class="mt-2 text-[13px] text-gray-600 dark:text-gray-400">
			The total workout timer starts when you begin. Rest time is included.
		</P>
	</Div>
</Form>
