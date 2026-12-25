<script lang="ts">
	import { Div, Span, Strong, P } from 'sveltewind/components';
	import {
		isRoundEmom,
		movementDose,
		type Routine,
		type RoutineItem
	} from '#lib/training/routines.js';
	let { routine }: { routine: Routine } = $props();
</script>

{#snippet outline(items: RoutineItem[], depth: number)}
	{#each items as item, i (i)}
		{#if 'items' in item}
			<Div class={depth < 4 ? 'my-2 border-l-2 border-yellow-400 pl-3' : 'my-2'}>
				<P class="text-sm font-semibold text-yellow-900 dark:text-yellow-300">
					Set {i + 1} · Repeat {item.repeats}×
				</P>
				{#if !isRoundEmom(routine) && item.repeats > 1}<P
						class="text-sm text-gray-600 dark:text-gray-400"
					>
						{item.restSeconds}s between repeats
					</P>{/if}
				{@render outline(item.items, depth + 1)}
				{#if !isRoundEmom(routine) && item.afterSeconds && (i < items.length - 1 || (!depth && routine.rounds > 1))}<P
						class="text-sm text-gray-600 dark:text-gray-400"
					>
						{item.afterSeconds}s after set
					</P>{/if}
			</Div>
		{:else}
			<Div class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
				<Strong class="wrap-anywhere">{item.name}</Strong>
				<Span>
					{movementDose(item)}{item.weight === undefined
						? ''
						: ' · ' + item.weight + ' ' + routine.weightUnit}
				</Span>
			</Div>
		{/if}
	{/each}
{/snippet}
{@render outline(routine.movements, 0)}
