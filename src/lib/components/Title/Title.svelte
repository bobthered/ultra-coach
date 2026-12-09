<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { theme as globalTheme, type Theme } from 'sveltewind/theme';

	type Props = HTMLAttributes<HTMLTitleElement> & {
		value: string;
		class?: string;
		element?: HTMLTitleElement | null;
		isVisible?: boolean;
		theme?: Theme;
		variants?: string[];
	};

	let {
		value,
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
	<title {...restProps} bind:this={element} class={classes}>{value}</title>
{/if}
