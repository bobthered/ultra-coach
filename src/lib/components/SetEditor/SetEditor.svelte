<script lang="ts">
	import { Button, Checkbox, Div, Input, Label, Option, Span } from 'sveltewind/components';
	import { Plus, ArrowUp, ArrowDown, Trash2 } from 'sveltewind/icons';
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import WeightControl from '#lib/components/WeightControl/WeightControl.svelte';
	import ChoiceTabs from '#lib/components/ChoiceTabs/ChoiceTabs.svelte';
	import SelectField from '#lib/components/SelectField/SelectField.svelte';
	import {
		catalog,
		leaves,
		movement,
		type RoutineItem,
		type Routine,
		type ExerciseSet
	} from '#lib/training/routines.js';
	import { targetLimit } from '#lib/training/strength.js';
	let {
		isSharedMinute,
		movements = $bindable(),
		format,
		unit
	}: {
		isSharedMinute: boolean;
		movements: RoutineItem[];
		format: Routine['format'];
		unit: Routine['weightUnit'];
	} = $props();
	const isFull = $derived(leaves(movements).length >= 20);
	const group = (items: RoutineItem[]): ExerciseSet => ({
		items,
		repeats: 2,
		restSeconds: format === 'emom' ? 0 : 60,
		afterSeconds: 0
	});
	const move = (items: RoutineItem[], index: number, offset: number) => {
		const [item] = items.splice(index, 1);
		items.splice(index + offset, 0, item);
	};
	const secondary =
		'inline-flex min-w-12 items-center justify-center rounded-xl bg-gray-100 px-3 font-medium dark:bg-gray-800';
</script>

{#snippet list(items: RoutineItem[], depth: number)}
	{#each items as m, i (m)}
		<Div
			class={'items' in m
				? depth < 4
					? 'space-y-3 border-l-4 border-yellow-400 pl-2'
					: 'space-y-3 border-t-2 border-yellow-400 pt-3'
				: 'space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700'}
		>
			<Div class="flex items-center gap-1">
				<Span class="mr-auto font-bold">{'items' in m ? 'Set' : 'Move'} {i + 1}</Span>
				<Button
					type="button"
					class={secondary + ' disabled:opacity-30'}
					aria-label={'Move ' + (i + 1) + ' up'}
					disabled={!i}
					onclick={() => move(items, i, -1)}
				>
					<ArrowUp size={16} />
				</Button>
				<Button
					type="button"
					class={secondary + ' disabled:opacity-30'}
					aria-label={'Move ' + (i + 1) + ' down'}
					disabled={i === items.length - 1}
					onclick={() => move(items, i, 1)}
				>
					<ArrowDown size={16} />
				</Button>
				<Button
					type="button"
					class={secondary + ' disabled:opacity-30'}
					aria-label={'Remove move ' + (i + 1)}
					disabled={items.length === 1}
					onclick={() => items.splice(i, 1)}
				>
					<Trash2 size={16} />
				</Button>
			</Div>
			<Div class="flex flex-wrap gap-x-3 text-sm font-semibold">
				{#if depth < 20}<Button
						type="button"
						class="underline"
						onclick={() => items.splice(i, 1, group([m]))}
					>
						Wrap in set
					</Button>{/if}
				{#if i + 1 < items.length}
					<Button
						type="button"
						class="underline"
						onclick={() => {
							if ('items' in m) {
								m.items.push(items.splice(i + 1, 1)[0]);
							} else {
								items.splice(i, 2, group([m, items[i + 1]]));
							}
						}}
					>
						{'items' in m ? 'Include next' : 'Group with next'}
					</Button>{/if}
				{#if 'items' in m}<Button
						type="button"
						class="underline"
						onclick={() => items.splice(i, 1, ...m.items)}
					>
						Ungroup
					</Button>{/if}
			</Div>
			{#if 'items' in m}
				<Div class="grid gap-2 sm:grid-cols-3">
					<NumberInput label="Repeats" min="1" max="60" required bind:value={m.repeats} />
					{#if !isSharedMinute}<NumberInput
							label="Between repeats (sec)"
							min="0"
							max="600"
							required
							bind:value={m.restSeconds}
						/>
						<NumberInput
							label="After set (sec)"
							min="0"
							max="600"
							required
							bind:value={m.afterSeconds}
						/>{/if}
				</Div>
				{@render list(m.items, depth + 1)}
			{:else}
				{@const preset = catalog.find((e) => e.name === m.name)}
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
					max={format === 'emom' && m.mode === 'time' ? 60 : targetLimit(m.mode)}
					required
					bind:value={m.target}
				/>
				<Checkbox bind:checked={m.isPerSide}>Repeat on each side</Checkbox>
				<WeightControl
					label="Weight"
					{unit}
					value={m.weight}
					onChange={(v: number | undefined) => (m.weight = v)}
				/>
			{/if}
		</Div>
	{/each}
	<Button
		type="button"
		disabled={isFull}
		class={secondary + ' w-full gap-2'}
		onclick={() => items.push(movement())}
	>
		<Plus size={18} />Add exercise
	</Button>

	{#if depth < 20}<Button
			type="button"
			disabled={isFull}
			class={secondary + ' w-full gap-2'}
			onclick={() => items.push(group([movement()]))}
		>
			<Plus size={18} />Add set
		</Button>{/if}
{/snippet}
{@render list(movements, 0)}
