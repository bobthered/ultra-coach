<script lang="ts">
	import Link from '#lib/components/Link/Link.svelte';
	import Meta from '#lib/components/Meta/Meta.svelte';

	import '@fontsource/anton/latin-400.css';
	import '@fontsource-variable/dm-sans/wght.css';
	import './layout.css';
	import type { LayoutProps } from './$types';
	import { theme } from 'sveltewind/theme';
	import { classic } from 'sveltewind/themes';
	import { configureComponentTheme } from '#lib/theme/componentTheme.js';
	import { onMount } from 'svelte';
	import { startPwa, pwa, applyPwaUpdate } from '#lib/state/pwa.svelte.js';
	import { appDisplay, startAppDisplay } from '#lib/state/app-display.svelte.js';

	theme.set.theme(structuredClone(classic));
	configureComponentTheme();

	let { children }: LayoutProps = $props();
	onMount(startPwa);
	onMount(startAppDisplay);
	$effect(() => {
		if (pwa.isUpdateReady && !pwa.isUpdateBlocked && !pwa.isApplying) applyPwaUpdate();
	});
</script>

<svelte:head>
	<Meta
		name="viewport"
		content={`width=device-width, initial-scale=1, viewport-fit=cover${appDisplay.isStandalone ? ', minimum-scale=1, maximum-scale=1, user-scalable=no' : ''}`}
	/>
	<Link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
	<Link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<Link rel="manifest" href="/manifest.webmanifest" />
	<Meta name="theme-color" content="#e8c532" />
	<Meta name="apple-mobile-web-app-capable" content="yes" />
	<Meta name="apple-mobile-web-app-status-bar-style" content="default" />
</svelte:head>

{@render children()}
