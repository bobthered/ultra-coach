<script lang="ts">
	import type { HTMLMetaAttributes } from 'svelte/elements';
	import { theme as globalTheme, type Theme } from 'sveltewind/theme';

	type Props = HTMLMetaAttributes & {
		class?: string;
		element?: HTMLMetaElement | null;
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
	const classes = $derived(theme.resolve('meta', variants, className));
</script>

{#if isVisible}
	<meta {...restProps} bind:this={element} class={classes} />
{/if}
