<script lang="ts">
	import { Button, Div, H2, P, Section, Textarea } from 'sveltewind/components';
	import { Copy } from 'sveltewind/icons';
	import { SvelteMap } from 'svelte/reactivity';
	import { tick } from 'svelte';
	import { readFitFile } from '#lib/state/fit-files.js';
	import { decodeFitActivity } from '#lib/training/fit-import.js';
	import {
		fitSnapshot,
		journalThrough,
		trainingPrompt,
		type FitSnapshot
	} from '#lib/training/training-prompt.js';
	import type { TrainingData, Week } from '#lib/training/training.js';
	let { data, weeks, today }: { data: TrainingData; weeks: Week[]; today: string } = $props();
	let isBusy = $state(false);
	let status = $state('');
	let output = $state('');
	let fallback = $state('');
	let field = $state<HTMLTextAreaElement | null>(null);
	let part = $state(0);
	const size = 16000;
	const count = $derived(Math.ceil(output.length / size));
	const prepare = async () => {
		const snapshot = data;
		const plan = weeks;
		const date = today;
		const sources = journalThrough(snapshot, date).flatMap(([, e]) =>
			e.importedActivity ? [e.importedActivity] : []
		);
		const files = new SvelteMap<string, FitSnapshot>();
		for (const [index, source] of sources.entries()) {
			status = 'Reading FIT activity ' + (index + 1) + ' of ' + sources.length + '…';
			try {
				const bytes = await readFitFile(source.checksum);
				if (bytes)
					files.set(source.checksum, fitSnapshot(await decodeFitActivity(bytes, source.fileName)));
			} catch {
				/* Keep the journal and HR summary when original files are unavailable. */
			}
		}
		return trainingPrompt(snapshot, plan, date, files);
	};
	const manual = async (text: string) => {
		fallback = text;
		status = 'Clipboard access unavailable. Copy the selected text below.';
		await tick();
		field?.focus();
		field?.select();
	};
	const copy = async () => {
		isBusy = true;
		fallback = '';
		output = '';
		part = 0;
		status = 'Preparing your training history…';
		const ready = prepare();
		try {
			// Begin the clipboard write inside the tap, before IndexedDB reads finish on iOS.
			let isCopied = false;
			try {
				if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
					const blob = ready.then((text) => new Blob([text], { type: 'text/plain' }));
					await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
				} else {
					const text = await ready;
					await navigator.clipboard.writeText(text);
				}
				isCopied = true;
			} catch {
				/* Offer selectable text if permission is denied. */
			}
			output = await ready;
			if (isCopied) status = 'Prompt copied. Paste it into a new ChatGPT chat.';
			else await manual(output);
		} catch {
			status = 'Could not prepare the prompt. Check your training data and try again.';
		} finally {
			isBusy = false;
		}
	};
	const copyPart = async () => {
		const index = part;
		const text =
			'Training analysis part ' +
			(index + 1) +
			' of ' +
			count +
			'. ' +
			(index + 1 === count
				? 'Join all parts in order and answer the original request.'
				: 'Wait until the final part to analyze.') +
			'\n' +
			output.slice(index * size, (index + 1) * size);
		fallback = '';
		try {
			await navigator.clipboard.writeText(text);
			status =
				'Copied part ' + (index + 1) + ' of ' + count + '. Paste it before copying the next part.';
		} catch {
			await manual(text);
		}
	};
</script>

<Section
	aria-label="ChatGPT training analysis"
	class="mb-4 flex flex-wrap items-center gap-4 rounded-[22px] bg-white p-5 ring-1 ring-gray-900/5 dark:bg-gray-900 dark:ring-white/5"
>
	<Div class="min-w-0 flex-1 basis-64">
		<H2 class="text-lg font-bold">Am I on pace?</H2>
		<P class="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
			Copy your full plan and journal through {today} for ChatGPT. Includes notes, heart rate and available
			FIT summaries. Nothing is sent automatically.
		</P>
	</Div>
	<Button
		type="button"
		class="inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 font-semibold text-gray-950 disabled:opacity-60 max-sm:w-full"
		disabled={isBusy}
		onclick={copy}
	>
		<Copy size={18} />Copy ChatGPT prompt
	</Button>
	{#if status}<P class="w-full text-sm font-medium" role="status">{status}</P>{/if}
	{#if count > 1}<Div class="w-full space-y-2">
			<P class="text-sm">
				If the full prompt is too long, paste these parts in order in the same chat.
			</P>
			<Div class="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					class="px-2 disabled:opacity-40"
					disabled={!part}
					onclick={() => {
						part--;
						fallback = '';
						status = '';
					}}
				>
					Previous
				</Button>
				<Button
					type="button"
					class="rounded-xl bg-gray-100 px-3 font-semibold dark:bg-gray-800"
					onclick={copyPart}
				>
					Copy part {part + 1} of {count}
				</Button>
				<Button
					type="button"
					class="px-2 disabled:opacity-40"
					disabled={part + 1 === count}
					onclick={() => {
						part++;
						fallback = '';
						status = '';
					}}
				>
					Next
				</Button>
			</Div>
		</Div>{/if}
	{#if fallback}<Textarea
			aria-label="Training analysis prompt"
			rows={6}
			readonly
			value={fallback}
			bind:element={field}
			class="w-full text-base"
			onfocus={() => field?.select()}
		/>{/if}
</Section>
