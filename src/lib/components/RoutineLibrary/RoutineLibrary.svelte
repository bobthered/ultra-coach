<script lang="ts">
	import {
		Button,
		Checkbox,
		Dialog,
		Div,
		Form,
		H2,
		H3,
		Input,
		Label,
		Option,
		P,
		Section,
		Span
	} from 'sveltewind/components';
	import { Plus, ArrowUp, ArrowDown, Trash2, X, Play } from 'sveltewind/icons';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import SelectField from '#lib/components/SelectField/SelectField.svelte';
	import {
		catalog,
		isRoutine,
		movementDose,
		routineLabel,
		routineLength,
		routineSession,
		type Routine,
		type Movement
	} from '#lib/training/routines.js';
	import { exerciseFormat, targetLimit } from '#lib/training/strength.js';
	import type { Session } from '#lib/training/training.js';
	let {
		routines,
		today,
		onSave,
		onStart,
		sheet
	}: {
		routines: Routine[];
		today: string;
		onSave: (r: Routine[]) => void;
		onStart: (session: Session) => void;
		sheet: string;
	} = $props();
	const movement = (name = 'Goblet squat'): Movement => {
		const { mode, target, isPerSide } = exerciseFormat(
			catalog.find((e) => e.name === name)?.dose ?? '10 reps'
		);
		return { name, mode, target, isPerSide };
	};
	let draft = $state<Routine>();
	let isOpen = $state(false);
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
		isOpen = true;
	};
	const move = (index: number, offset: number) => {
		if (!draft) return;
		const [item] = draft.movements.splice(index, 1);
		draft.movements.splice(index + offset, 0, item);
	};
	const save = () => {
		if (!draft) return;
		draft.name = draft.name.trim();
		for (const m of draft.movements) m.name = m.name.trim();
		if (!isRoutine(draft)) return;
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
	{#each routines as routine (routine.id)}
		<Div class="space-y-2 border-t border-gray-200 pt-4 wrap-anywhere dark:border-gray-700">
			<P class="text-sm font-semibold text-yellow-900 dark:text-yellow-300">
				{routineLabel(routine)}
			</P>
			<H3 class="text-lg font-bold">{routine.name}</H3>
			<P class="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
				{routine.movements.map((m) => m.name + ' · ' + movementDose(m)).join('  /  ')}
			</P>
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
				<P
					class="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-950 dark:bg-yellow-950 dark:text-yellow-100"
				>
					Start a movement every minute. Tap Complete after your reps or let the timer finish, then
					rest until the next minute. Each side gets its own minute. Unconfirmed reps count as
					skipped.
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
			{#each draft.movements as m, i (m)}
				{@const preset = catalog.find((e) => e.name === m.name)}
				<Div class="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
					<Div class="flex items-center gap-1">
						<Span class="mr-auto font-bold">Move {i + 1}</Span>
						<Button
							type="button"
							class={secondary + ' disabled:opacity-30'}
							aria-label={'Move ' + (i + 1) + ' up'}
							disabled={!i}
							onclick={() => move(i, -1)}
						>
							<ArrowUp size={16} />
						</Button>
						<Button
							type="button"
							class={secondary + ' disabled:opacity-30'}
							aria-label={'Move ' + (i + 1) + ' down'}
							disabled={i === draft.movements.length - 1}
							onclick={() => move(i, 1)}
						>
							<ArrowDown size={16} />
						</Button>
						<Button
							type="button"
							class={secondary + ' disabled:opacity-30'}
							aria-label={'Remove move ' + (i + 1)}
							disabled={draft.movements.length === 1}
							onclick={() => draft?.movements.splice(i, 1)}
						>
							<Trash2 size={16} />
						</Button>
					</Div>
					<Label>
						Exercise<SelectField
							value={preset?.name ?? ''}
							onchange={(e: Event & { currentTarget: HTMLSelectElement }) =>
								Object.assign(m, movement(e.currentTarget.value))}
						>
							<Option value="">Custom movement</Option>
							{#each catalog as item (item.name)}<Option value={item.name}>
									{item.name}
								</Option>{/each}
						</SelectField>
					</Label>
					{#if !preset}<Label>
							Movement name<Input required maxlength={60} pattern=".*\S.*" bind:value={m.name} />
						</Label>{/if}
					<ChoiceTabs
						label="Target"
						bind:value={m.mode}
						options={[
							{ value: 'reps', title: 'Reps' },
							{ value: 'time', title: 'Timer' }
						]}
					/>
					<NumberInput
						label={m.mode === 'time' ? 'Seconds' : 'Repetitions'}
						min="1"
						max={draft.format === 'emom' && m.mode === 'time' ? 60 : targetLimit(m.mode)}
						required
						bind:value={m.target}
					/>
					<Checkbox bind:checked={m.isPerSide}>Repeat on each side</Checkbox>
					<WeightControl
						label="Weight"
						unit={draft.weightUnit}
						value={m.weight}
						onChange={(v: number | undefined) => (m.weight = v)}
					/>
				</Div>
			{/each}
			<Button
				type="button"
				disabled={draft.movements.length >= 20}
				class={secondary + ' w-full gap-2'}
				onclick={() => draft?.movements.push(movement())}
			>
				<Plus size={18} />Add exercise
			</Button>
			<Div
				class="sticky bottom-0 flex items-center justify-between gap-2 bg-white py-3 dark:bg-gray-900"
			>
				{#if routineLength(draft) > 300}<P role="alert" class="text-sm">
						Reduce to 300 sets or fewer.
					</P>{:else}<P class="text-sm font-semibold">{routineLabel(draft)}</P>{/if}
				<Button type="submit" class={primary + ' shrink-0'} disabled={routineLength(draft) > 300}>
					Save workout
				</Button>
			</Div>
		</Form>
	{/if}
</Dialog>
