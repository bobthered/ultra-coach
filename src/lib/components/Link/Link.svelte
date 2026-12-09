<script lang="ts">
	import type { HTMLLinkAttributes } from 'svelte/elements';
	import { theme as globalTheme, type Theme } from 'sveltewind/theme';

	type Props = HTMLLinkAttributes & {
		class?: string;
		element?: HTMLLinkElement | null;
		isVisible?: boolean;
		theme?: Theme;
		variants?: string[];
	};

	let {
		class: className = '',
		element = $bindable(null),
		isVisible = $bindable(true),
		theme = globalTheme,
		variants = [],
		...restProps
	}: Props = $props();
	const classes = $derived(theme.resolve('link', variants, className));
</script>

{#if isVisible}
	<link {...restProps} bind:this={element} class={classes} />
{/if}
