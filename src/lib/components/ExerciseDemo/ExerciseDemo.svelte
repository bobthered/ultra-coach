<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Div, Img, P } from 'sveltewind/components';
	import { asset } from '$app/paths';
	import { exerciseMedia } from './exercise-media.js';
	let {
		name,
		isMirrored = false,
		isCompact = false
	}: { name: string; isMirrored?: boolean; isCompact?: boolean } = $props();
	let isPlaying = $state(false);
	onMount(() => {
		isPlaying = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	});
	const media = $derived(Object.hasOwn(exerciseMedia, name) ? exerciseMedia[name] : undefined);
</script>

<Div class={isCompact ? 'flex h-full min-h-0 flex-col' : ''}>
	{#if media}<Img
			src={asset(isPlaying ? media.gif : media.poster)}
			alt={`Illustrated movement guide: ${name}`}
			width={320}
			height={240}
			class={`mx-auto w-full rounded-md bg-gray-50 object-contain ${isCompact ? 'min-h-0 flex-1' : 'aspect-[4/3] max-w-100'} ${isMirrored ? '-scale-x-100' : ''}`}
		/>
		<Div class="flex shrink-0 items-center justify-between gap-3">
			<P
				class={isCompact
					? 'text-[12px] text-gray-600 dark:text-gray-400'
					: 'text-[11px] text-gray-600 max-[720px]:text-[13px] dark:text-gray-400'}
			>
				Movement guide · follow the technique cues
			</P><Button
				type="button"
				class="shrink-0 px-2 text-[12px] underline max-[720px]:text-[14px]"
				onclick={() => {
					isPlaying = !isPlaying;
				}}
			>
				{isPlaying ? 'Pause demo' : 'Play demo'}
			</Button>
		</Div>
	{:else}<P class="flex h-full items-center justify-center text-xl font-semibold wrap-anywhere">
			{name}
		</P>{/if}
</Div>
