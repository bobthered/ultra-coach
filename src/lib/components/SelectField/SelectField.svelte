<script lang="ts" generics="T extends string | number">
	import type { Snippet } from 'svelte';
	import type { HTMLSelectAttributes } from 'svelte/elements';
	import { Div, Select } from 'sveltewind/components';
	import { ChevronDown } from 'sveltewind/icons';
	let {
		children,
		value = $bindable<T>(),
		...attributes
	}: Omit<HTMLSelectAttributes, 'value' | 'class'> & {
		class?: string;
		children?: Snippet;
		value?: T;
		variants?: string[];
	} = $props();
</script>

<Div class="relative w-full min-w-0">
	<Select {...attributes} bind:value>
		{#if children}{@render children()}{/if}
	</Select>
	<ChevronDown
		aria-hidden="true"
		size={16}
		class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-gray-500"
	/>
</Div>
