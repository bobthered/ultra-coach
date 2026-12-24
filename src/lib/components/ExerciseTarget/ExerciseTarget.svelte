<script lang="ts">
	import NumberInput from '#lib/components/NumberInput/NumberInput.svelte';
	import { exerciseFormat, targetLimit } from '#lib/training/strength.js';

	let {
		name,
		dose,
		value,
		onChange
	}: {
		name: string;
		dose: string;
		value?: number;
		onChange: (value: number) => void;
	} = $props();

	const format = $derived(exerciseFormat(dose));
	const isTimed = $derived(format.mode === 'time');
	const label = $derived(
		`${isTimed ? 'Duration · seconds' : 'Reps'}${format.isPerSide ? ' per side' : ''}`
	);
</script>

<NumberInput
	{label}
	aria-label={`${name} ${label.toLowerCase()}`}
	min="1"
	max={targetLimit(format.mode)}
	step="1"
	increment={isTimed ? 5 : 1}
	required
	value={value ?? format.target}
	onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
		const input = event.currentTarget;
		if (input.validity.valid) onChange(input.valueAsNumber);
		else input.value = String(value ?? format.target);
	}}
/>
