<script lang="ts">
	import { planRoutineId, type Routine } from '#lib/training/routines.js';
	import { resolve } from '$app/paths';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { A, Div, H1, Label, Option, P, Section } from 'sveltewind/components';
	import Select from '#lib/components/SelectField/SelectField.svelte';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import ExerciseTarget from '#lib/components/ExerciseTarget/ExerciseTarget.svelte';
	import { strengthWorkouts } from '#lib/training/strength.js';
	import {
		convertWeights,
		isStrengthSettings,
		workoutSettings,
		type StrengthSettings,
		type WorkoutId,
		type WorkoutSettings
	} from '#lib/training/strength-settings.js';
	let {
		settings,
		routines,
		onChange
	}: {
		settings?: StrengthSettings;
		routines: Routine[];
		onChange: (settings: StrengthSettings) => void;
	} = $props();
	let workoutId = $state<WorkoutId>('A');
	let error = $state('');
	const workout = $derived(strengthWorkouts.find((item) => item.id === workoutId)!);
	const saved = $derived(routines.find((r) => r.id === planRoutineId(workoutId)));
	const selected = $derived(workoutSettings(settings, workoutId));
	const save = (setting: WorkoutSettings) => {
		if (!isStrengthSettings({ [workoutId]: setting })) {
			error = 'Use 0–600 whole seconds for rest and a weight from 0 to 1,000 in the selected unit.';
			return;
		}
		error = '';
		onChange({ ...settings, [workoutId]: { ...setting, updatedAt: new Date().toISOString() } });
	};
	const rest = (field: 'restSetSeconds' | 'restExerciseSeconds', input: HTMLInputElement) => {
		if (!input.validity.valid || input.value === '') {
			error = 'Enter a whole number from 0 to 600 seconds.';
			return;
		}
		save({ ...selected, [field]: Number(input.value) });
	};
</script>

<Section
	aria-labelledby="strength-settings-title"
	class="mb-5 max-w-4xl rounded-[22px] border border-gray-200 bg-white p-6 max-[480px]:p-4 dark:border-gray-700 dark:bg-gray-900"
>
	<H1 class="text-[24px]" id="strength-settings-title">Strength workout settings</H1>
	<P
		class="mt-2 mb-6 text-[13px] leading-relaxed text-gray-600 max-[720px]:text-[15px] dark:text-gray-400"
	>
		Each routine saves its own rounds, weights, reps, durations and rest times automatically.
	</P>
	<Div class="grid grid-cols-2 gap-5 max-[480px]:grid-cols-1">
		<Label>
			Workout routine<Select bind:value={workoutId}>
				{#each strengthWorkouts as item (item.id)}<Option value={item.id}>
						{item.id} · {routines.find((r) => r.id === planRoutineId(item.id))?.name ?? item.name}
					</Option>{/each}
			</Select>
		</Label>
		{#if saved}<P class="self-center">
				You customized {saved.name}. <A href={resolve('/strength')} class="underline">
					Edit workout {workoutId} on Strength
				</A>
			</P>{:else}
			<Label>
				Weight unit<Select
					value={selected.weightUnit}
					onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
						save(convertWeights(selected, event.currentTarget.value as 'kg' | 'lb'))}
				>
					<Option value="kg">Kilograms (kg)</Option><Option value="lb">Pounds (lb)</Option>
				</Select>
			</Label>
			<Div>
				<NumberInput
					label="Rest between rounds / sets · seconds"
					type="number"
					min="0"
					max="600"
					step="1"
					required
					value={selected.restSetSeconds}
					onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
						rest('restSetSeconds', event.currentTarget)}
				/>
			</Div>
			<Div>
				<NumberInput
					label="Circuit rounds"
					type="number"
					min="1"
					max="10"
					step="1"
					placeholder="Use scheduled plan"
					value={selected.rounds}
					onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
						const input = event.currentTarget;
						if (!input.validity.valid) {
							error = 'Choose 1–10 circuit rounds, or leave blank to use the plan.';
							return;
						}
						const setting = { ...selected };
						if (input.value === '') delete setting.rounds;
						else setting.rounds = Number(input.value);
						save(setting);
					}}
				/>
			</Div>
			<Div>
				<NumberInput
					label="Rest between exercises · seconds"
					type="number"
					min="0"
					max="600"
					step="1"
					required
					value={selected.restExerciseSeconds}
					onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
						rest('restExerciseSeconds', event.currentTarget)}
				/>
			</Div>
		{/if}
	</Div>
	{#if !saved}<P
			class="mt-6 mb-3 text-[12px] text-gray-600 max-[720px]:text-[14px] dark:text-gray-400"
		>
			Set reps or seconds for each round. Targets start at the low end of the plan range. Use 0 for
			bodyweight or leave weight blank to decide later.
		</P>
		<Div class="divide-y divide-gray-200 dark:divide-gray-700">
			{#each workout.exercises as exercise (exercise.name)}<Div
					class="grid items-end gap-3 py-4 sm:grid-cols-2 sm:gap-6"
				>
					<WeightControl
						label={`${exercise.name} weight`}
						value={selected.weights[exercise.name]}
						unit={selected.weightUnit}
						onChange={(value: number | undefined) => {
							const weights = { ...selected.weights };
							if (value === undefined) delete weights[exercise.name];
							else weights[exercise.name] = value;
							save({ ...selected, weights });
						}}
					/>
					<ExerciseTarget
						name={exercise.name}
						dose={exercise.dose}
						value={selected.targets?.[exercise.name]}
						onChange={(target: number) =>
							save({ ...selected, targets: { ...selected.targets, [exercise.name]: target } })}
					/>
				</Div>{/each}
		</Div>{/if}
	{#if error}<P
			role="alert"
			class="mt-3 text-[13px] text-red-700 max-[720px]:text-[15px] dark:text-red-400"
		>
			{error}
		</P>{/if}
</Section>
