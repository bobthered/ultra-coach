<script lang="ts">
	import { Span, Img, Svg, Path, Circle } from 'sveltewind/components';
	import { Activity } from 'sveltewind/icons';
	import type { Session } from '#lib/training/training.js';
	let { kind, class: className = '' }: { kind: Session['kind']; class?: string } = $props();
</script>

<Span class={`relative flex shrink-0 items-center justify-center ${className}`} aria-hidden="true">
	{#if kind === 'rest'}
		<Svg class="w-full" viewBox="0 0 92 64" fill="currentColor">
			<Circle cx="47" cy="30" r="24" class="fill-yellow-400" />
			<Path d="M2 50 32 26l9 7-16 17zm27 0 28-27 33 27zM12 53h68l-8 4H20z" />
		</Svg>
	{:else if kind === 'other'}<Activity size={36} />
	{:else}
		<Img
			src={kind === 'strength' ? '/bell.webp' : '/trail-shoe.webp'}
			alt=""
			class={`absolute size-full object-contain drop-shadow-md ${kind === 'strength' ? 'rotate-9 dark:drop-shadow-[0_0_6px_#ffffff28]' : 'scale-110 -rotate-12'}`}
		/>
	{/if}
</Span>
