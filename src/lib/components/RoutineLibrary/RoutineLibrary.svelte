<script lang="ts">
	import RoutineOutline from '#lib/components/RoutineOutline/RoutineOutline.svelte';
	import {
		Button,
		Dialog,
		Div,
		Form,
		H2,
		H3,
		Input,
		Label,
		Option,
		P,
		Section
	} from 'sveltewind/components';
	import { Plus, Trash2, X, Play } from 'sveltewind/icons';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import SetEditor from '#lib/components/SetEditor/SetEditor.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import SelectField from '#lib/components/SelectField/SelectField.svelte';
	import {
		leaves,
		movement,
		isRoutine,
		routineLabel,
		isRoundEmom,
		routineLength,
		routineSession,
		type Routine
	} from '#lib/training/routines.js';

	import type { Session } from '#lib/training/training.js';
	let {
		routines,
		plans,
		today,
		onSave,
		onStart,
		sheet
	}: {
		routines: Routine[];
		plans: import('svelte').Snippet<[(routine: Routine) => void]>;
		today: string;
		onSave: (r: Routine[]) => void;
		onStart: (session: Session) => void;
		sheet: string;
	} = $props();
	let draft = $state<Routine>();
	let isOpen = $state(false);
	let error = $state('');
	const open = (routine?: Routine) => {
		draft = routine
			? $state.snapshot(routine)
			: {
					id: 'routine-' + crypto.randomUUID(),
					name: '',
					format: 'circuit',
					rounds: 3,
					restSeconds: 60,
					exerciseRestSeconds: 30,
					weightUnit: 'lb',
					movements: [movement()]
				};
		draft.emomMode ??= 'movement';
		error = '';
		isOpen = true;
	};
	const save = () => {
		if (!draft) return;
		draft.name = draft.name.trim();
		for (const m of leaves(draft.movements)) m.name = m.name.trim();
		if (!isRoutine(draft)) {
			error = 'Check the workout name and targets. Sets can nest up to 20 levels.';
			return;
		}
		onSave([$state.snapshot(draft), ...routines.filter((r) => r.id !== draft?.id)]);
		isOpen = false;
	};
	const secondary =
		'inline-flex min-w-12 items-center justify-center rounded-xl bg-gray-100 px-3 font-medium dark:bg-gray-800';
	const primary =
		'inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 font-semibold text-gray-950';
</script>

<Section class="mb-5 space-y-4 rounded-[22px] bg-white p-4 dark:bg-gray-900">
	<Div class="flex items-center justify-between gap-2">
		<H2>My workouts</H2>
		<Button type="button" class={primary} onclick={() => open()}>
			<Plus size={18} />New workout
		</Button>
	</Div>
	{#each routines.filter((r) => !r.id.startsWith('routine-plan-')) as routine (routine.id)}
		<Div class="space-y-2 border-t border-gray-200 pt-4 wrap-anywhere dark:border-gray-700">
			<P class="text-sm font-semibold text-yellow-900 dark:text-yellow-300">
				{routineLabel(routine)}
			</P>
			<H3 class="text-lg font-bold">{routine.name}</H3>
			<RoutineOutline {routine} />
			<Div class="flex flex-wrap gap-2">
				<Button class={primary} onclick={() => onStart(routineSession(routine, today))}>
					<Play size={16} />Start workout
				</Button>
				<Button class={secondary} onclick={() => open(routine)}>Edit</Button>
				<Button
					class={secondary + ' ml-auto'}
					aria-label={'Delete ' + routine.name}
					onclick={() => {
						if (
							window.confirm('Delete ' + routine.name + '? Scheduled workouts and logs will stay.')
						)
							onSave(routines.filter((r) => r.id !== routine.id));
					}}
				>
					<Trash2 size={18} />
				</Button>
			</Div>
		</Div>
	{:else}<P class="text-sm text-gray-600 dark:text-gray-400">
			Build a circuit or EMOM. Save it here to start today or schedule it from Add workout.
		</P>{/each}
</Section>
{@render plans(open)}
<Dialog bind:isVisible={isOpen} aria-labelledby="routine-editor" class={sheet}>
	{#if draft}
		<Form
			class="space-y-4"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<Div class="flex items-center justify-between">
				<H2 id="routine-editor">Workout builder</H2><Button
					type="button"
					aria-label="Close builder"
					class={secondary}
					onclick={() => (isOpen = false)}
				>
					<X size={18} />
				</Button>
			</Div>
			{#if draft.id.startsWith('routine-plan-')}<P
					class="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
				>
					This replaces workout {draft.id.slice(-1)} throughout your plan with the rounds and exercises
					below. Logs and workouts already in progress stay unchanged.
				</P>{/if}
			<Label>
				Workout name<Input
					required
					maxlength={60}
					pattern=".*\S.*"
					placeholder="Morning bells"
					bind:value={draft.name}
				/>
			</Label>
			<ChoiceTabs
				label="Format"
				bind:value={draft.format}
				options={[
					{ value: 'circuit', title: 'Circuit' },
					{ value: 'emom', title: 'EMOM' }
				]}
			/>
			{#if draft.format === 'emom'}
				<ChoiceTabs
					label="Each minute"
					bind:value={draft.emomMode}
					options={[
						{ value: 'movement', title: 'One movement' },
						{ value: 'round', title: 'Whole round' }
					]}
				/>
				<P
					class="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
				>
					{#if isRoundEmom(draft)}Finish all movements in one minute. Tap Complete round to rest
						until the next minute. Unconfirmed rounds count as skipped. Timed moves share the same
						clock.{:else}Start a movement every minute. Tap Complete after your reps or let the
						timer finish, then rest until the next minute. Each side gets its own minute.
						Unconfirmed reps count as skipped.{/if}
				</P>
			{/if}
			<NumberInput label="Rounds" min="1" max="60" required bind:value={draft.rounds} />
			{#if draft.format === 'circuit'}<Div class="grid grid-cols-2 gap-3">
					<NumberInput
						label="Exercise rest (sec)"
						min="0"
						max="600"
						required
						bind:value={draft.exerciseRestSeconds}
					/>
					<NumberInput
						label="Round rest (sec)"
						min="0"
						max="600"
						required
						bind:value={draft.restSeconds}
					/>
				</Div>{/if}
			<Label>
				Weight unit<SelectField bind:value={draft.weightUnit}>
					<Option value="lb">Pounds (lb)</Option><Option value="kg">Kilograms (kg)</Option>
				</SelectField>
			</Label>
			<P class="text-sm text-gray-600 dark:text-gray-400">
				Group adjacent moves or wrap any move or set in another set. {#if isRoundEmom(draft)}Set
					repeats are included in the minute. Separate rest timers are off.{:else}Set rest replaces
					the usual rest at that boundary. EMOM adds it after the minute. The workout ends without
					extra rest.{/if}
			</P>
			<SetEditor
				isSharedMinute={isRoundEmom(draft)}
				bind:movements={draft.movements}
				format={draft.format}
				unit={draft.weightUnit}
			/>
			<Div
				class="sticky bottom-0 flex items-center justify-between gap-2 bg-white py-3 dark:bg-gray-900"
			>
				{#if error}<P role="alert" class="text-sm">
						{error}
					</P>{:else if routineLength(draft) > 300}<P role="alert" class="text-sm">
						Reduce to 300 sets or fewer.
					</P>{:else}<P class="text-sm font-semibold">{routineLabel(draft)}</P>{/if}
				<Button type="submit" class={primary + ' shrink-0'} disabled={routineLength(draft) > 300}>
					Save workout
				</Button>
			</Div>
		</Form>
	{/if}
</Dialog>
