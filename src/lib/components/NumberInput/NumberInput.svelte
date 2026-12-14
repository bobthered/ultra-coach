<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { Button, Div, Input, Label } from 'sveltewind/components';
	import { Minus, Plus } from 'sveltewind/icons';
	let {
		label,
		value = $bindable<number | undefined>(),
		element = $bindable<HTMLInputElement | null>(null),
		type = 'number',
		isCompact = false,
		increment,
		...attributes
	}: Omit<HTMLInputAttributes, 'value' | 'type' | 'class'> & {
		label: string;
		class?: string;
		value?: number;
		type?: 'number';
		element?: HTMLInputElement | null;
		isCompact?: boolean;
		increment?: number;
	} = $props();
	const inputId = $props.id();
	const change = (direction: number) => {
		if (!element) return;
		const step = increment ?? (attributes.step === 'any' ? 1 : Number(attributes.step ?? 1));
		const minimum = attributes.min === undefined ? -Infinity : Number(attributes.min);
		const maximum = attributes.max === undefined ? Infinity : Number(attributes.max);
		const next =
			(Number.isFinite(element.valueAsNumber) ? element.valueAsNumber : 0) + direction * step;
		element.value = String(Math.min(maximum, Math.max(minimum, Math.round(next * 1e8) / 1e8)));
		element.dispatchEvent(new Event('input', { bubbles: true }));
		element.dispatchEvent(new Event('change', { bubbles: true }));
	};
</script>

<Div class="@container min-w-0" data-testid="number-input">
	<Label class="mb-1.5" for={attributes.id ?? inputId} id={`${inputId}-label`}>{label}</Label>
	<Div
		class={isCompact
			? 'grid min-w-0 grid-cols-2 gap-1'
			: 'grid min-w-0 grid-cols-[3rem_minmax(0,1fr)_3rem] gap-1 @max-[180px]:grid-cols-2'}
	>
		<Button
			type="button"
			aria-label="Decrease"
			aria-describedby={`${inputId}-label`}
			class={`inline-flex items-center justify-center rounded-xl bg-gray-100 text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700 ${isCompact ? 'row-start-2' : '@max-[180px]:row-start-2'}`}
			disabled={attributes.disabled ||
				attributes.readonly ||
				(value !== undefined && attributes.min !== undefined && value <= Number(attributes.min))}
			onclick={() => change(-1)}
		>
			<Minus size={16} aria-hidden="true" />
		</Button>
		<Input
			{...attributes}
			id={attributes.id ?? inputId}
			{type}
			bind:element
			value={value ?? ''}
			inputmode={attributes.inputmode ?? (Number(attributes.step ?? 1) % 1 ? 'decimal' : 'numeric')}
			class={`${attributes.class ?? ''} min-w-0 [appearance:textfield] px-1 text-center font-semibold tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${isCompact ? 'col-span-2 row-start-1' : '@max-[180px]:col-span-2 @max-[180px]:row-start-1'}`}
			oninput={(event) => {
				value = Number.isFinite(event.currentTarget.valueAsNumber)
					? event.currentTarget.valueAsNumber
					: undefined;
				attributes.oninput?.(event);
			}}
		/>
		<Button
			type="button"
			aria-label="Increase"
			aria-describedby={`${inputId}-label`}
			class={`inline-flex items-center justify-center rounded-xl bg-gray-100 text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700 ${isCompact ? 'row-start-2' : '@max-[180px]:row-start-2'}`}
			disabled={attributes.disabled ||
				attributes.readonly ||
				(value !== undefined && attributes.max !== undefined && value >= Number(attributes.max))}
			onclick={() => change(1)}
		>
			<Plus size={16} aria-hidden="true" />
		</Button>
	</Div>
</Div>
