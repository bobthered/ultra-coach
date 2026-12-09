<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { theme as globalTheme, type Theme } from 'sveltewind/theme';

	type Props = HTMLAttributes<HTMLTitleElement> & {
		children?: Snippet;
		class?: string;
		element?: HTMLTitleElement | null;
		isVisible?: boolean;
		theme?: Theme;
		variants?: string[];
	};

	let {
		children,
		class: className = '',
		element = $bindable(null),
		isVisible = $bindable(true),
		theme = globalTheme,
		variants = [],
		...restProps
	}: Props = $props();
	const classes = $derived(theme.resolve('title', variants, className));
</script>

{#if isVisible}
	<title {...restProps} bind:this={element} class={classes}>
		{#if children}{@render children()}{/if}
	</title>
{/if}
