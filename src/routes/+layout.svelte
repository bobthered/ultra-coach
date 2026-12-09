<script lang="ts">
	import './layout.css';
	import type { LayoutProps } from './$types';
	import { theme } from 'sveltewind/theme';
	import { classic } from 'sveltewind/themes';

	theme.set.theme(structuredClone(classic));
	// Controls use the app's field-journal styles while retaining sveltewind behavior.
	theme.set.base('button', 'cursor-pointer disabled:cursor-default');

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#e8c532" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-status-bar-style" content="default" />
</svelte:head>

{@render children()}
