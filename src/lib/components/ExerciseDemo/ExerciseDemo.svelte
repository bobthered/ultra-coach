<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Div, Img, P } from 'sveltewind/components';
	import { asset } from '$app/paths';
	import { exerciseMedia } from './exercise-media.js';
	let { name, isMirrored = false }: { name: string; isMirrored?: boolean } = $props();
	let isPlaying = $state(false);
	onMount(() => {
		isPlaying = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	});
	const media = $derived(exerciseMedia[name]);
</script>

<Div>
	{#if media}<Img
			src={asset(isPlaying ? media.gif : media.poster)}
			alt={`Illustrated movement guide: ${name}`}
			width={320}
			height={240}
			class={`mx-auto aspect-[4/3] w-full max-w-100 rounded-md bg-gray-50 object-contain ${isMirrored ? '-scale-x-100' : ''}`}
		/>{:else}<P>No movement illustration is available for this exercise.</P>{/if}
	<Div class="mt-2 flex items-center justify-between gap-3">
		<P class="text-[11px] text-gray-600 max-[720px]:text-[13px] dark:text-gray-400">
			Movement guide · follow the technique cues
		</P><Button
			type="button"
			class="min-h-11 shrink-0 px-2 text-[12px] underline max-[720px]:text-[14px]"
			onclick={() => {
				isPlaying = !isPlaying;
			}}
		>
			{isPlaying ? 'Pause demo' : 'Play demo'}
		</Button>
	</Div>
</Div>
