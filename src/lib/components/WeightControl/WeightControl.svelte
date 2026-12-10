<script lang="ts">
	import { Button, Div, Input, Label, Span } from 'sveltewind/components';
	import { adjustWeight } from '#lib/training/strength-settings.js';
	let {
		label,
		value,
		unit,
		onChange,
		isCompact = false
	}: {
		isCompact?: boolean;
		label: string;
		value?: number;
		unit: 'kg' | 'lb';
		onChange: (value: number | undefined) => void;
	} = $props();
	const inputId = $props.id();
</script>

<Div data-testid="weight-control">
	<Label for={inputId} class={isCompact ? 'mb-1 flex-row items-center gap-1 text-[14px]' : 'mb-2'}>
		{label}
		<Span class="text-gray-600 dark:text-gray-400">
			{isCompact ? `(${unit})` : `${unit} per kettlebell`}
		</Span>
	</Label>
	<Div class="flex items-center gap-2">
		<Button
			type="button"
			aria-label="Decrease weight by 5 lb"
			class="min-h-12 shrink-0 rounded-md border border-gray-200 px-3 font-medium dark:border-gray-700"
			disabled={(value ?? 0) <= 0}
			onclick={() => onChange(adjustWeight(value, unit, -1))}
		>
			−5 lb
		</Button>
		<Input
			id={inputId}
			aria-label={label}
			type="number"
			inputmode="decimal"
			min="0"
			max="1000"
			step="any"
			placeholder="Not set"
			{value}
			onchange={(event) => {
				const input = event.currentTarget;
				// Typed values may use any valid load; the buttons always change it by five pounds.
				const number = Number(input.value);
				if (input.value === '') onChange(undefined);
				else if (Number.isFinite(number) && number >= 0 && number <= 1000) onChange(number);
			}}
		/>
		<Button
			type="button"
			aria-label="Increase weight by 5 lb"
			class="min-h-12 shrink-0 rounded-md bg-yellow-400 px-3 font-medium text-gray-950"
			disabled={(value ?? 0) >= 1000}
			onclick={() => onChange(adjustWeight(value, unit, 1))}
		>
			+5 lb
		</Button>
	</Div>
</Div>
