<script lang="ts">
	import { routineLabel, movementDose } from '#lib/training/routines.js';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { Button, Div, Form, H3, P, Span } from 'sveltewind/components';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import ExerciseTarget from '#lib/components/ExerciseTarget/ExerciseTarget.svelte';
	import { strengthWorkouts, exerciseDose } from '#lib/training/strength.js';
	import { changeGuideTarget, type GuidedDraft } from '#lib/training/guided.js';
	let {
		draft,
		onChange,
		onBegin
	}: { draft: GuidedDraft; onChange: (draft: GuidedDraft) => void; onBegin: () => void } = $props();
	let selected = $state(0);
	let isEditingExercise = $state(false);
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
	{#if draft.session.routine}
		{@const routine = draft.session.routine}
		<P class="font-semibold">{routineLabel(routine)}</P>
		<P class="text-sm">
			{routine.format === 'emom'
				? 'One minute per move or side. Complete reps before the minute ends or they count as skipped. Timed moves finish automatically.'
				: routine.exerciseRestSeconds +
					's between exercises · ' +
					routine.restSeconds +
					's between rounds'}
		</P>
		<Div class="min-h-0 flex-1 space-y-2 overflow-y-auto">
			{#each routine.movements as m, i (i)}
				<Div
					class="flex items-center justify-between gap-3 rounded-xl bg-gray-100 p-3 dark:bg-gray-800"
				>
					<Span class="font-semibold wrap-anywhere">{i + 1}. {m.name}</Span><Span
						class="shrink-0 text-sm"
					>
						{movementDose(m)}{m.weight === undefined
							? ''
							: ' · ' + m.weight + ' ' + routine.weightUnit}
					</Span>
				</Div>
			{/each}
		</Div>
	{:else if !isEditingExercise}
		<Div
			class="grid min-h-0 flex-1 content-center gap-3 min-[700px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] min-[700px]:items-center min-[700px]:gap-8 [@media(min-height:740px)_and_(max-width:699px)]:gap-7"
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
				<P class="text-[12px] text-gray-600 dark:text-gray-400">Rest times are in seconds.</P>
			</Div>
			<Div>
				<H3 class="mb-2">Edit weight, reps or time</H3>
				<Div
					class="grid grid-cols-2 gap-1 min-[700px]:grid-cols-3 [@media(min-height:740px)_and_(max-width:699px)]:grid-cols-1 [@media(min-height:740px)_and_(max-width:699px)]:gap-2"
					role="group"
					aria-label="Circuit exercises"
				>
					{#each workout?.exercises ?? [] as item, index (item.name)}
						<Button
							type="button"
							title={item.name}
							class="rounded-xl bg-gray-100 px-2 py-1 text-left text-[14px] leading-tight dark:bg-gray-800 [@media(min-height:740px)_and_(max-width:699px)]:flex [@media(min-height:740px)_and_(max-width:699px)]:items-center [@media(min-height:740px)_and_(max-width:699px)]:justify-between [@media(min-height:740px)_and_(max-width:699px)]:px-3 [@media(min-height:740px)_and_(max-width:699px)]:text-[15px]"
							onclick={() => {
								selected = index;
								isEditingExercise = true;
							}}
						>
							<Span class="block truncate font-semibold">{index + 1}. {item.name}</Span><Span
								class="text-[12px] text-gray-600 dark:text-gray-400"
							>
								{exerciseDose(item, draft.targets)}
							</Span>
						</Button>
					{/each}
				</Div>
			</Div>
		</Div>
	{:else if exercise}
		<Div class="grid min-h-0 flex-1 content-center items-end gap-4 min-[700px]:grid-cols-2">
			<WeightControl
				isCompact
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
			<ExerciseTarget
				name={exercise.name}
				dose={exercise.dose}
				value={draft.targets?.[exercise.name]}
				onChange={(value: number) => onChange(changeGuideTarget(draft, exercise.name, value))}
			/>
			<Button
				type="button"
				class="col-span-full rounded-xl border border-gray-200 px-4 dark:border-gray-700"
				onclick={() => (isEditingExercise = false)}
			>
				Back to plan
			</Button>
		</Div>
	{/if}
	<Button
		type="submit"
		class="shrink-0 rounded-2xl bg-yellow-400 px-5 text-[16px] font-semibold text-gray-950"
	>
		Begin Workout
	</Button>
	<P class="text-center text-[13px] text-gray-600 dark:text-gray-400">
		Timer starts when you begin. Rest time is included.
	</P>
</Form>
