<script lang="ts">
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { Button, Div, Form, H3, P, Span } from 'sveltewind/components';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import { strengthWorkouts } from '#lib/training/strength.js';
	import type { GuidedDraft } from '#lib/training/guided.js';
	let {
		draft,
		onChange,
		onBegin
	}: { draft: GuidedDraft; onChange: (draft: GuidedDraft) => void; onBegin: () => void } = $props();
	let selected = $state(0);
	let isWeights = $state(false);
	const workout = $derived(strengthWorkouts.find((item) => item.id === draft.session.workout));
	const exercise = $derived(workout?.exercises[selected]);
	const changeRest = (field: 'restSeconds' | 'exerciseRestSeconds', input: HTMLInputElement) => {
		if (input.validity.valid && input.value !== '')
			onChange({ ...draft, [field]: Number(input.value) });
	};
</script>

<Form
	class="flex h-full min-h-0 flex-col gap-3"
	onsubmit={(event) => {
		event.preventDefault();
		onBegin();
	}}
>
	<H3 class="text-[20px]">Prepare workout</H3>
	{#if !isWeights}
		<Div
			class="grid min-h-0 flex-1 content-center gap-3 min-[700px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] min-[700px]:items-center min-[700px]:gap-8"
		>
			<Div>
				<Div class="grid grid-cols-3 gap-2">
					<Div class="text-[13px]">
						<NumberInput
							label="Rounds"
							isCompact
							aria-label="Sets / circuit rounds"
							type="number"
							min="1"
							max="10"
							step="1"
							required
							value={draft.session.sets ?? 2}
							onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
								const input = event.currentTarget;
								if (input.validity.valid && input.value !== '') {
									const sets = Number(input.value);
									onChange({ ...draft, session: { ...draft.session, sets }, roundsOverride: sets });
								}
							}}
						/>
					</Div>
					<Div class="text-[13px]">
						<NumberInput
							label="Exercise rest"
							isCompact
							aria-label="Rest between exercises · seconds"
							type="number"
							min="0"
							max="600"
							step="1"
							required
							value={draft.exerciseRestSeconds ?? draft.restSeconds}
							onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
								changeRest('exerciseRestSeconds', event.currentTarget)}
						/>
					</Div>
					<Div class="text-[13px]">
						<NumberInput
							label="Round rest"
							isCompact
							aria-label="Rest between sets / rounds · seconds"
							type="number"
							min="0"
							max="600"
							step="1"
							required
							value={draft.restSeconds}
							onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
								changeRest('restSeconds', event.currentTarget)}
						/>
					</Div>
				</Div>
				<P class="text-[12px] text-gray-600 dark:text-gray-400">
					Rest in seconds. Complete every movement, then repeat.
				</P>
			</Div>
			<Div>
				<H3 class="mb-2">Circuit exercises · select to adjust weight</H3>
				<Div
					class="grid grid-cols-2 gap-1 min-[700px]:grid-cols-3"
					role="group"
					aria-label="Circuit exercises"
				>
					{#each workout?.exercises ?? [] as item, index (item.name)}
						<Button
							type="button"
							title={item.name}
							class="rounded-md border border-gray-200 px-2 py-1 text-left text-[14px] leading-tight dark:border-gray-700"
							onclick={() => {
								selected = index;
								isWeights = true;
							}}
						>
							<Span class="block truncate font-medium">{index + 1}. {item.name}</Span><Span
								class="text-[12px] text-gray-600 dark:text-gray-400"
							>
								{item.dose}
							</Span>
						</Button>
					{/each}
				</Div>
			</Div>
		</Div>
	{:else if exercise}
		<Div class="flex min-h-0 flex-1 flex-col justify-center gap-4">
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
			<Button
				type="button"
				class="rounded-md border border-gray-200 px-4 dark:border-gray-700"
				onclick={() => (isWeights = false)}
			>
				Back to plan
			</Button>
		</Div>
	{/if}
	<Button
		type="submit"
		class="shrink-0 rounded-md bg-yellow-400 px-5 text-[16px] font-medium text-gray-950"
	>
		Begin Workout
	</Button>
	<P class="text-center text-[12px] text-gray-600 dark:text-gray-400">
		Timer starts when you begin. Rest time is included.
	</P>
</Form>
