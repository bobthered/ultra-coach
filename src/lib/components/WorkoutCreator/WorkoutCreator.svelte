<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Div, Form, H2, Input, Label, Option, P } from 'sveltewind/components';
	import SelectField from '#lib/components/SelectField/SelectField.svelte';
	import { strengthWorkouts, type Session } from '#lib/training/training.js';

	let {
		date,
		onLog,
		onGuide,
		onClose
	}: {
		date: string;
		onLog: (session: Session, activity: 'run' | 'walk' | 'ruck') => void;
		onGuide: (session: Session) => void;
		onClose: () => void;
	} = $props();
	let workoutDate = $state(untrack(() => date));
	let workoutType = $state('strength');
	let workoutName = $state('');
	let routine = $state('custom');
	const selectedRoutine = $derived(
		workoutType === 'strength' ? strengthWorkouts.find((item) => item.id === routine) : undefined
	);
	const createSession = (): Session => ({
		id: `${workoutDate}-activity-${Date.now()}`,
		date: workoutDate,
		title:
			workoutName.trim() ||
			selectedRoutine?.name ||
			({ strength: 'Strength workout', run: 'Run', walk: 'Walk', ruck: 'Ruck', other: 'Workout' }[
				workoutType
			] ??
				'Workout'),
		kind: workoutType === 'strength' ? 'strength' : workoutType === 'other' ? 'other' : 'run',
		miles: 0,
		gain: 0,
		detail: 'Additional workout.',
		...(selectedRoutine ? { workout: selectedRoutine.id, sets: 2 } : {}),
		...(workoutType === 'run' || workoutType === 'walk' || workoutType === 'ruck'
			? { surface: 'outdoor' as const }
			: {})
	});
</script>

<H2 id="create-workout-title" class="mb-3 text-[20px]">Add workout</H2>
<P class="mb-5 text-[14px] text-gray-600 dark:text-gray-400">
	Your plan is a suggestion. Log your own workout or choose a strength routine for any date.
</P>
<Form
	class="space-y-5"
	onsubmit={(event) => {
		event.preventDefault();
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
				<Option value="custom">Custom strength workout</Option>
				{#each strengthWorkouts as workout (workout.id)}
					<Option value={workout.id}>{workout.name}</Option>
				{/each}
			</SelectField>
		</Label>
		{#if selectedRoutine}<P class="text-[14px] text-gray-600 dark:text-gray-400">
				{selectedRoutine.exercises.map((exercise) => exercise.name).join(', ')}
			</P>{/if}
	{/if}
	<Label>
		Workout name (optional)<Input
			bind:value={workoutName}
			maxlength={100}
			placeholder={selectedRoutine?.name ?? 'Name your workout'}
		/>
	</Label>
	<P class="text-[13px] text-gray-600 dark:text-gray-400">
		Add duration, heart rate, and notes with your exercises, sets, reps, and weights on the next
		screen.
	</P>
	<Div class="flex flex-wrap gap-3">
		<Button type="submit" class="rounded-md bg-yellow-400 px-4 text-gray-950">
			Continue to log
		</Button>
		{#if selectedRoutine}<Button
				type="submit"
				class="rounded-md border border-gray-200 px-4 dark:border-gray-700"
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
