<script lang="ts" generics="T extends string">
	import { Button, Div, Tabs } from 'sveltewind/components';
	let {
		label,
		options,
		value = $bindable<T>(),
		onChange
	}: {
		label: string;
		options: { value: T; title: string }[];
		value?: T;
		onChange?: () => void;
	} = $props();
	const select = (next: T) => {
		value = next;
		onChange?.();
	};
</script>

<Div class="col-span-full min-w-0">
	<Div class="mb-2 text-[14px] font-medium">{label}</Div>
	<Tabs
		role="tablist"
		aria-label={label}
		class="flex w-full gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-gray-950"
	>
		{#each options as option, index (option.value)}
			<Button
				type="button"
				role="tab"
				aria-selected={value === option.value}
				tabindex={value === option.value ? 0 : -1}
				class={`min-w-0 flex-1 rounded-xl px-2 text-[15px] font-semibold ${value === option.value ? 'bg-white text-gray-950 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'}`}
				onclick={() => select(option.value)}
				onkeydown={(event) => {
					if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
					event.preventDefault();
					const next =
						event.key === 'Home'
							? 0
							: event.key === 'End'
								? options.length - 1
								: (index + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
					select(options[next].value);
					(
						event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[next] as HTMLElement
					)?.focus();
				}}
			>
				{option.title}
			</Button>
		{/each}
	</Tabs>
</Div>
