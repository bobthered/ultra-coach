<script lang="ts">
	import {
		describeItems,
		planRoutineId,
		routineSession,
		routineLabel
	} from '#lib/training/routines.js';
	import { X } from 'sveltewind/icons';
	import ActivityImport from '#lib/components/ActivityImport/ActivityImport.svelte';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import { untrack } from 'svelte';
	import { Button, Div, Form, H2, Input, Label, Option, P } from 'sveltewind/components';
	import SelectField from '#lib/components/SelectField/SelectField.svelte';
	import {
		strengthWorkouts,
		type Session,
		type TrainingData,
		type Week
	} from '#lib/training/training.js';

	let {
		date,
		data,
		weeks,
		onImport,
		onAdd,
		onLog,
		onGuide,
		onClose
	}: {
		date: string;
		data: TrainingData;
		weeks: Week[];
		onImport: (data: TrainingData) => void;
		onAdd: (session: Session) => void;
		onLog: (session: Session, activity: 'run' | 'walk' | 'ruck') => void;
		onGuide: (session: Session) => void;
		onClose: () => void;
	} = $props();
	let workoutDate = $state(untrack(() => date));
	let workoutType = $state('strength');
	let workoutName = $state('');
	let routine = $state('A');
	let surface = $state<'outdoor' | 'treadmill'>('outdoor');
	let miles = $state(0);
	let gain = $state(0);
	let rounds = $state(2);
	let plannedMinutes = $state(0);
	const saved = $derived(
		workoutType === 'strength'
			? data.routines?.find((r) => r.id === routine || r.id === planRoutineId(routine))
			: undefined
	);
	const selectedRoutine = $derived(
		workoutType === 'strength' ? strengthWorkouts.find((item) => item.id === routine) : undefined
	);
	const createSession = (): Session =>
		saved
			? {
					...routineSession(saved, workoutDate),
					title: workoutName.trim() || saved.name,
					...(plannedMinutes > 0 && saved.format !== 'emom' ? { plannedMinutes } : {})
				}
			: {
					id: `${workoutDate}-activity-${Date.now()}`,
					date: workoutDate,
					title:
						workoutName.trim() ||
						selectedRoutine?.name ||
						({
							strength: 'Strength workout',
							run: 'Run',
							walk: 'Walk',
							ruck: 'Ruck',
							other: 'Workout'
						}[workoutType] ??
							'Workout'),
					kind: workoutType === 'strength' ? 'strength' : workoutType === 'other' ? 'other' : 'run',
					miles:
						workoutType === 'run' || workoutType === 'walk' || workoutType === 'ruck' ? miles : 0,
					gain:
						workoutType === 'run' || workoutType === 'walk' || workoutType === 'ruck' ? gain : 0,
					...(plannedMinutes > 0 ? { plannedMinutes } : {}),
					detail: 'Additional workout.',
					...(selectedRoutine
						? {
								workout: selectedRoutine.id,
								sets: rounds,
								strengthStyle:
									selectedRoutine.id === 'A' || selectedRoutine.id === 'B'
										? ('main' as const)
										: ('support' as const)
							}
						: {}),
					...(workoutType === 'run' || workoutType === 'walk' || workoutType === 'ruck'
						? { surface, activityMode: workoutType }
						: {})
				};
</script>

<Div class="mb-3 flex items-center justify-between gap-3">
	<H2 id="create-workout-title" class="text-[22px]">Add workout</H2><Button
		type="button"
		onclick={onClose}
		aria-label="Close workout creator"
		class="flex w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
	>
		<X size={18} />
	</Button>
</Div>
<ActivityImport {data} {weeks} {onImport} isAdditional />
<Form
	class="space-y-4 [.fit-import:has(>details[open])~&]:hidden"
	onsubmit={(event) => {
		event.preventDefault();
		if (event.submitter?.getAttribute('data-action') === 'add') {
			onAdd(createSession());
			return;
		}
		onLog(createSession(), workoutType === 'walk' || workoutType === 'ruck' ? workoutType : 'run');
	}}
>
	<Label>Workout date<Input type="date" bind:value={workoutDate} required /></Label>
	<Label>
		Workout type<SelectField bind:value={workoutType}>
			<Option value="strength">Strength</Option>
			<Option value="run">Run</Option>
			<Option value="walk">Walk</Option>
			<Option value="ruck">Ruck</Option>
			<Option value="other">Other workout</Option>
		</SelectField>
	</Label>
	{#if workoutType === 'strength'}
		<Label>
			Strength routine<SelectField bind:value={routine}>
				{#each (data.routines ?? []).filter((r) => !r.id.startsWith('routine-plan-')) as r (r.id)}<Option
						value={r.id}
					>
						{r.name}
					</Option>{/each}
				<Option value="custom">Custom strength workout</Option>
				{#each strengthWorkouts as workout (workout.id)}
					<Option value={workout.id}>
						{data.routines?.find((r) => r.id === planRoutineId(workout.id))?.name ?? workout.name}
					</Option>
				{/each}
			</SelectField>
		</Label>
		{#if saved}<P>
				{routineLabel(saved)} · {describeItems(saved.movements)}
			</P>{:else if selectedRoutine}<NumberInput
				label="Sets / circuit rounds"
				min="1"
				max="10"
				step="1"
				bind:value={rounds}
				required
			/><P class="text-[14px] text-gray-600 dark:text-gray-400">
				{selectedRoutine.exercises.map((exercise) => exercise.name).join(', ')}
			</P>{/if}
	{/if}
	{#if workoutType === 'run' || workoutType === 'walk' || workoutType === 'ruck'}
		<ChoiceTabs
			label="Surface"
			bind:value={surface}
			options={[
				{ value: 'outdoor', title: 'Outdoors' },
				{ value: 'treadmill', title: 'Treadmill' }
			]}
		/>
		<Div class="grid grid-cols-2 gap-4">
			<NumberInput
				label="Target distance - mi (optional)"
				min="0"
				max="200"
				step="0.1"
				bind:value={miles}
			/>
			<NumberInput
				label="Target elevation gain - ft (optional)"
				min="0"
				max="100000"
				step="1"
				bind:value={gain}
			/>
		</Div>
	{/if}
	{#if saved?.format !== 'emom'}<NumberInput
			label="Target duration - minutes (optional)"
			min="0"
			max="10000"
			step="1"
			bind:value={plannedMinutes}
		/>
	{/if}
	<Label>
		Workout name (optional)<Input
			bind:value={workoutName}
			maxlength={100}
			placeholder={saved?.name ?? selectedRoutine?.name ?? 'Name your workout'}
		/>
	</Label>
	<P class="text-[13px] text-gray-600 dark:text-gray-400">
		Save the workout to your day, log it now, or start a guided strength session. Targets stay
		separate from your recorded totals.
	</P>
	<Div class="flex flex-wrap gap-3">
		<Button
			type="submit"
			data-action="add"
			class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
		>
			Add to day
		</Button>
		<Button type="submit" class="rounded-xl bg-yellow-400 px-4 text-gray-950">
			Continue to log
		</Button>
		{#if selectedRoutine || saved}<Button
				type="submit"
				class="rounded-xl border border-gray-200 px-4 dark:border-gray-700"
				onclick={(event) => {
					const form = event.currentTarget.form;
					if (!form?.reportValidity()) return;
					event.preventDefault();
					onGuide(createSession());
				}}
			>
				Start guided workout
			</Button>{/if}
		<Button type="button" class="px-4" onclick={onClose}>Cancel</Button>
	</Div>
</Form>
