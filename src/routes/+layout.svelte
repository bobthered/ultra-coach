<script lang="ts">
	import Link from '#lib/components/Link/Link.svelte';
	import Meta from '#lib/components/Meta/Meta.svelte';

	import './layout.css';
	import type { LayoutProps } from './$types';
	import { theme } from 'sveltewind/theme';
	import { classic } from 'sveltewind/themes';
	import { configureComponentTheme } from '#lib/componentTheme.js';
	import { onMount } from 'svelte';
	import { startPwa, pwa, applyPwaUpdate } from '#lib/pwa.svelte.js';

	theme.set.theme(structuredClone(classic));
	configureComponentTheme();

	let { children }: LayoutProps = $props();
	onMount(startPwa);
	$effect(() => {
		if (pwa.isUpdateReady && !pwa.isUpdateBlocked && !pwa.isApplying) applyPwaUpdate();
	});
</script>

<svelte:head>
	<Link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
	<Link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<Link rel="manifest" href="/manifest.webmanifest" />
	<Meta name="theme-color" content="#e8c532" />
	<Meta name="apple-mobile-web-app-capable" content="yes" />
	<Meta name="apple-mobile-web-app-status-bar-style" content="default" />
</svelte:head>

{@render children()}
